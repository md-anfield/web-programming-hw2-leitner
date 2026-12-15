import { describe, expect, it } from 'vitest';
import { createClozeCards, parseClozeText, syncClozeCards } from './cloze';
import { createExportPayload, parseImportPayload } from './storage';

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

describe('Repeated cloze answers', () => {
  function reviewedDuplicates() {
    return createClozeCards('A [[same]] ; B [[same]]', 'deck-1', 100).map((card, index) => ({
      ...card,
      box: index === 0 ? 2 as const : 4 as const,
      nextReviewAt: index === 0 ? 500 : 900,
    }));
  }

  it('preserves the second card when the first identical blank is removed', () => {
    const original = reviewedDuplicates();
    const synced = syncClozeCards(original, 'A same ; B [[same]]', 'deck-1', 200);
    expect(synced).toHaveLength(1);
    expect(synced[0]?.id).toBe(original[1]?.id);
    expect(synced[0]?.box).toBe(4);
    expect(synced[0]?.nextReviewAt).toBe(900);
    expect(synced[0]?.clozeKey).toBe('same#1');
  });

  it('preserves the first card when the second identical blank is removed', () => {
    const original = reviewedDuplicates();
    const synced = syncClozeCards(original, 'A [[same]] ; B same', 'deck-1', 200);
    expect(synced).toHaveLength(1);
    expect(synced[0]?.id).toBe(original[0]?.id);
    expect(synced[0]?.box).toBe(2);
    expect(synced[0]?.nextReviewAt).toBe(500);
  });

  it('creates a new card when an identical blank is added before a reviewed blank', () => {
    const original = reviewedDuplicates().slice(1);
    // Use the canonical key and source for the initially single blank.
    const initial = syncClozeCards(original, 'A same ; B [[same]]', 'deck-1', 150);
    const synced = syncClozeCards(initial, 'A [[same]] ; B [[same]]', 'deck-1', 200);
    expect(synced).toHaveLength(2);
    expect(synced[0]?.id).not.toBe(initial[0]?.id);
    expect(synced[0]?.box).toBe(1);
    expect(synced[0]?.nextReviewAt).toBe(200);
    expect(synced[1]?.id).toBe(initial[0]?.id);
    expect(synced[1]?.box).toBe(4);
    expect(synced[1]?.nextReviewAt).toBe(900);
  });

  it('uses the surrounding text when the question also changes', () => {
    const original = reviewedDuplicates();
    const synced = syncClozeCards(original, 'Intro: A same ; B [[same]] !', 'deck-1', 200);
    expect(synced[0]?.id).toBe(original[1]?.id);
    expect(synced[0]?.box).toBe(4);
    expect(synced[0]?.nextReviewAt).toBe(900);
  });

  it('keeps canonical keys so edited duplicate groups can be exported and imported', () => {
    const synced = syncClozeCards(reviewedDuplicates(), 'A same ; B [[same]]', 'deck-1', 200);
    const deck = { id: 'deck-1', name: 'Test', createdAt: 1, updatedAt: 1 };
    const imported = parseImportPayload(JSON.stringify(createExportPayload([deck], synced)));
    expect(imported.error).toBeNull();
    expect(imported.payload?.cards).toEqual(synced);
  });
});
