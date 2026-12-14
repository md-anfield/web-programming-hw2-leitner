import { describe, expect, it } from 'vitest';
import type { Flashcard } from '../types';
import { addReviewInterval } from './date';
import { applyCardAnswer, getDueCards, getNextBox } from './leitner';

const sampleCard: Flashcard = {
  id: 'card-1', deckId: 'deck-1', question: 'Q', answer: 'A', box: 1,
  nextReviewAt: 0, createdAt: 0, updatedAt: 0,
};

describe('Leitner box rules', () => {
  it('moves a correct answer to the next box', () => {
    expect(getNextBox(1, true)).toBe(2);
    expect(getNextBox(4, true)).toBe(5);
  });

  it('keeps a correctly answered fifth-box card in box five', () => {
    expect(getNextBox(5, true)).toBe(5);
  });

  it('returns an incorrectly answered card to box one', () => {
    expect(getNextBox(4, false)).toBe(1);
    expect(getNextBox(1, false)).toBe(1);
  });

  it('uses the required day and minute intervals', () => {
    const minute = 60_000;
    const day = 24 * 60 * minute;
    expect(addReviewInterval(0, 1, 'days')).toBe(day);
    expect(addReviewInterval(0, 5, 'days')).toBe(16 * day);
    expect(addReviewInterval(0, 3, 'minutes')).toBe(4 * minute);
  });

  it('updates the box and next review time after an answer', () => {
    const updated = applyCardAnswer(sampleCard, true, 1000, 'minutes');
    expect(updated.box).toBe(2);
    expect(updated.nextReviewAt).toBe(1000 + 2 * 60_000);
  });

  it('returns due cards in oldest-review-first order', () => {
    const cards = [
      { ...sampleCard, id: 'later', nextReviewAt: 20 },
      { ...sampleCard, id: 'earlier', nextReviewAt: 10 },
      { ...sampleCard, id: 'future', nextReviewAt: 200 },
    ];
    expect(getDueCards(cards, 'deck-1', 100).map((card) => card.id)).toEqual(['earlier', 'later']);
  });
});
