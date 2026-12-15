import type { AppData, BoxNumber, Flashcard, ReviewUnit } from '../types';
import { addReviewInterval } from './date';

export interface CardTransition {
  box: BoxNumber;
  nextReviewAt: number;
  changed: boolean;
}

export function getNextBox(currentBox: BoxNumber, correct: boolean): BoxNumber {
  if (!correct) return 1;
  const next: Record<BoxNumber, BoxNumber> = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 5 };
  return next[currentBox];
}

export function calculateCardTransition(
  card: Pick<Flashcard, 'box'>,
  correct: boolean,
  answeredAt: number,
  unit: ReviewUnit,
): CardTransition {
  const nextBox = getNextBox(card.box, correct);
  return {
    box: nextBox,
    nextReviewAt: addReviewInterval(answeredAt, nextBox, unit),
    changed: nextBox !== card.box,
  };
}

export function applyCardAnswer(
  card: Flashcard,
  correct: boolean,
  answeredAt: number,
  unit: ReviewUnit,
): Flashcard {
  const transition = calculateCardTransition(card, correct, answeredAt, unit);
  return {
    ...card,
    box: transition.box,
    nextReviewAt: transition.nextReviewAt,
    updatedAt: answeredAt,
  };
}

export function getDueCards(cards: Flashcard[], deckId: string, now: number): Flashcard[] {
  return cards
    .filter((card) => card.deckId === deckId && card.nextReviewAt <= now)
    .sort((left, right) => left.nextReviewAt - right.nextReviewAt || left.createdAt - right.createdAt);
}

export function getDueCount(cards: Flashcard[], deckId: string, now: number): number {
  return cards.filter((card) => card.deckId === deckId && card.nextReviewAt <= now).length;
}

export function getBoxCounts(cards: Flashcard[], deckId?: string): Record<BoxNumber, number> {
  const counts: Record<BoxNumber, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const card of cards) {
    if (deckId && card.deckId !== deckId) continue;
    counts[card.box] += 1;
  }
  return counts;
}

export function isValidBox(value: unknown): value is BoxNumber {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5;
}

export function replaceCardInData(data: AppData, updatedCard: Flashcard): AppData {
  return {
    ...data,
    cards: data.cards.map((card) => (card.id === updatedCard.id ? updatedCard : card)),
  };
}
