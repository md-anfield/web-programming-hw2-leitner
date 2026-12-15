import type { ClozeToken, Flashcard } from '../types';
import { createId } from './id';

const CLOZE_PATTERN = /\[\[([^\[\]]+)\]\]/g;

export function parseClozeText(source: string): { tokens: ClozeToken[]; error: string | null } {
  const trimmed = source.trim();
  if (!trimmed) return { tokens: [], error: 'متن کارت خالی است.' };

  const matches = [...trimmed.matchAll(CLOZE_PATTERN)];
  if (matches.length === 0) {
    return { tokens: [], error: 'حداقل یک جای خالی با قالب [[پاسخ]] وارد کن.' };
  }

  const withoutValidTokens = trimmed.replace(CLOZE_PATTERN, '');
  if (withoutValidTokens.includes('[[') || withoutValidTokens.includes(']]') || /\[\[\[|\]\]\]/.test(trimmed)) {
    return { tokens: [], error: 'ساختار جای خالی درست نیست؛ هر جای خالی باید به شکل [[پاسخ]] باشد.' };
  }

  const occurrences = new Map<string, number>();
  const tokens: ClozeToken[] = matches.map((match) => {
    const answer = (match[1] ?? '').trim();
    const normalized = answer.toLocaleLowerCase('fa-IR');
    const occurrence = (occurrences.get(normalized) ?? 0) + 1;
    occurrences.set(normalized, occurrence);
    const key = `${normalized}#${occurrence}`;
    const start = match.index ?? 0;
    const fullMatch = match[0];
    const question = `${trimmed.slice(0, start)}${'＿'.repeat(Math.max(4, Math.min(answer.length, 12)))}${trimmed.slice(start + fullMatch.length)}`
      .replace(CLOZE_PATTERN, '$1');
    return { answer, key, question };
  });

  if (tokens.some((token) => !token.answer)) {
    return { tokens: [], error: 'جای خالی نباید خالی باشد.' };
  }

  return { tokens, error: null };
}

export function createClozeCards(source: string, deckId: string, now = Date.now()): Flashcard[] {
  const parsed = parseClozeText(source);
  if (parsed.error) throw new Error(parsed.error);
  const groupId = createId('cloze');
  return parsed.tokens.map((token) => ({
    id: createId('card'),
    deckId,
    question: token.question,
    answer: token.answer,
    box: 1,
    nextReviewAt: now,
    createdAt: now,
    updatedAt: now,
    clozeGroupId: groupId,
    clozeKey: token.key,
    clozeSource: source.trim(),
  }));
}

interface BlankContext {
  left: string;
  right: string;
}

// Compare context with all other blanks revealed, so adding or removing
// brackets around another answer does not change this blank's identity.
function getBlankContexts(source: string): Map<string, BlankContext> {
  const text = source.trim();
  const tokens = parseClozeText(text).tokens;
  const contexts = new Map<string, BlankContext>();
  [...text.matchAll(CLOZE_PATTERN)].forEach((match, index) => {
    const token = tokens[index];
    if (!token) return;
    const start = match.index ?? 0;
    const end = start + match[0].length;
    contexts.set(token.key, {
      left: text.slice(0, start).replace(CLOZE_PATTERN, '$1'),
      right: text.slice(end).replace(CLOZE_PATTERN, '$1'),
    });
  });
  return contexts;
}

function commonPrefixLength(left: string, right: string): number {
  let length = 0;
  const limit = Math.min(left.length, right.length);
  while (length < limit && left[length] === right[length]) length += 1;
  return length;
}

function contextScore(oldContext: BlankContext | undefined, newContext: BlankContext | undefined): number {
  if (!oldContext || !newContext) return 0;
  const leftScore = commonPrefixLength(
    oldContext.left.slice(-128).split('').reverse().join(''),
    newContext.left.slice(-128).split('').reverse().join(''),
  );
  const rightScore = commonPrefixLength(oldContext.right.slice(0, 128), newContext.right.slice(0, 128));
  return leftScore + rightScore;
}

function matchExistingCards(existingCards: Flashcard[], source: string, tokens: ClozeToken[]): Map<string, Flashcard> {
  const matches = new Map<string, Flashcard>();
  const usedIds = new Set<string>();
  const oldContexts = getBlankContexts(existingCards[0]?.clozeSource ?? '');
  const newContexts = getBlankContexts(source);
  const sameAnswer = (card: Flashcard, token: ClozeToken) =>
    card.answer.toLocaleLowerCase('fa-IR') === token.answer.toLocaleLowerCase('fa-IR');

  const remember = (token: ClozeToken, card: Flashcard) => {
    matches.set(token.key, card);
    usedIds.add(card.id);
  };

  // Match exact questions before considering occurrence numbers. In particular,
  // deleting the first of two identical answers must not steal its state.
  for (const token of tokens) {
    const exact = existingCards.find((card) => !usedIds.has(card.id) && sameAnswer(card, token) && card.question === token.question);
    if (exact) remember(token, exact);
  }

  // For edited surrounding text, consider the remaining pairs of equal answers
  // in order of contextual similarity. Occurrence is only a tie-breaker.
  const candidates = tokens.filter((token) => !matches.has(token.key)).flatMap((token) =>
    existingCards.filter((card) => !usedIds.has(card.id) && sameAnswer(card, token)).map((card) => ({
      token,
      card,
      score: contextScore(oldContexts.get(card.clozeKey ?? ''), newContexts.get(token.key)),
      sameKey: card.clozeKey === token.key ? 1 : 0,
    })),
  );
  candidates.sort((a, b) => b.score - a.score || b.sameKey - a.sameKey);
  for (const { token, card } of candidates) {
    if (!matches.has(token.key) && !usedIds.has(card.id)) remember(token, card);
  }
  return matches;
}

export function syncClozeCards(
  existingCards: Flashcard[],
  source: string,
  deckId: string,
  now = Date.now(),
): Flashcard[] {
  const parsed = parseClozeText(source);
  if (parsed.error) throw new Error(parsed.error);
  const groupId = existingCards[0]?.clozeGroupId ?? createId('cloze');
  const matchedCards = matchExistingCards(existingCards, source, parsed.tokens);

  return parsed.tokens.map((token) => {
    const existing = matchedCards.get(token.key);
    if (existing) {
      return {
        ...existing,
        deckId,
        question: token.question,
        answer: token.answer,
        clozeKey: token.key,
        clozeSource: source.trim(),
        updatedAt: now,
      };
    }
    return {
      id: createId('card'),
      deckId,
      question: token.question,
      answer: token.answer,
      box: 1,
      nextReviewAt: now,
      createdAt: now,
      updatedAt: now,
      clozeGroupId: groupId,
      clozeKey: token.key,
      clozeSource: source.trim(),
    };
  });
}
