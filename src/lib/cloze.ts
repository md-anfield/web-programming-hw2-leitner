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

export function syncClozeCards(
  existingCards: Flashcard[],
  source: string,
  deckId: string,
  now = Date.now(),
): Flashcard[] {
  const parsed = parseClozeText(source);
  if (parsed.error) throw new Error(parsed.error);
  const groupId = existingCards[0]?.clozeGroupId ?? createId('cloze');
  const existingByKey = new Map(existingCards.map((card) => [card.clozeKey ?? '', card]));

  return parsed.tokens.map((token) => {
    const existing = existingByKey.get(token.key);
    if (existing) {
      return {
        ...existing,
        deckId,
        question: token.question,
        answer: token.answer,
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
