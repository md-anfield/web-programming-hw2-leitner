import { describe, expect, it } from 'vitest';
import { createClozeCards, parseClozeText, syncClozeCards } from './cloze';

describe('Cloze cards', () => {
  it('creates one card for every bracketed answer', () => {
    const parsed = parseClozeText('پایتخت [[ایران]] [[تهران]] است.');
    expect(parsed.error).toBeNull();
    expect(parsed.tokens).toHaveLength(2);
    expect(parsed.tokens[0]?.answer).toBe('ایران');
    expect(parsed.tokens[0]?.question).toContain('＿');
  });

  it('rejects missing and malformed blanks', () => {
    expect(parseClozeText('متن بدون جای خالی').error).not.toBeNull();
    expect(parseClozeText('پایتخت [[تهران است').error).not.toBeNull();
    expect(parseClozeText('پایتخت [[]] است').error).not.toBeNull();
    expect(parseClozeText('[[[تهران]]]').error).not.toBeNull();
  });

  it('starts every newly created cloze card in box one', () => {
    const cards = createClozeCards('پایتخت [[ایران]] است و [[تهران]] است.', 'deck-1', 123);
    expect(cards).toHaveLength(2);
    expect(cards.every((card) => card.box === 1 && card.nextReviewAt === 123)).toBe(true);
    expect(cards[0]?.clozeGroupId).toBe(cards[1]?.clozeGroupId);
  });

  it('preserves review state for matching blanks when source text changes', () => {
    const original = createClozeCards('پایتخت [[تهران]] است.', 'deck-1', 100);
    const advanced = original.map((card) => ({ ...card, box: 4 as const, nextReviewAt: 900 }));
    const synced = syncClozeCards(advanced, 'پایتخت ایران [[تهران]] است و رود [[کارون]] است.', 'deck-1', 200);
    expect(synced).toHaveLength(2);
    expect(synced.find((card) => card.answer === 'تهران')?.box).toBe(4);
    expect(synced.find((card) => card.answer === 'تهران')?.nextReviewAt).toBe(900);
    expect(synced.find((card) => card.answer === 'کارون')?.box).toBe(1);
  });
});
