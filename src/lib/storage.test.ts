import { describe, expect, it } from 'vitest';
import type { Deck, Flashcard } from '../types';
import { createDefaultData, createExportPayload, isAppData, parseImportPayload } from './storage';
import { createClozeCards } from './cloze';

const deck: Deck = { id: 'deck-1', name: 'شبکه', createdAt: 1, updatedAt: 1 };
const card: Flashcard = {
  id: 'card-1', deckId: 'deck-1', question: 'سؤال', answer: 'پاسخ', box: 1,
  nextReviewAt: 1, createdAt: 1, updatedAt: 1,
};

describe('JSON import validation', () => {
  it('accepts a valid export payload', () => {
    const payload = createExportPayload([deck], [card]);
    const result = parseImportPayload(JSON.stringify(payload));
    expect(result.error).toBeNull();
    expect(result.payload?.cards).toHaveLength(1);
  });

  it('rejects malformed JSON', () => {
    expect(parseImportPayload('{bad json').payload).toBeNull();
  });

  it('rejects cards that reference a missing deck', () => {
    const payload = createExportPayload([deck], [{ ...card, deckId: 'missing' }]);
    const result = parseImportPayload(JSON.stringify(payload));
    expect(result.payload).toBeNull();
    expect(result.error).toContain('وصل');
  });

  it('rejects duplicate collection names', () => {
    const secondDeck = { ...deck, id: 'deck-2', name: ' شبکه ' };
    const payload = createExportPayload([deck, secondDeck], [card]);
    expect(parseImportPayload(JSON.stringify(payload)).payload).toBeNull();
  });
});


describe('additional data integrity cases', () => {
  it('rejects a card without its box', () => {
    const invalid = { ...card, box: undefined };
    const payload = { ...createExportPayload([deck], []), cards: [invalid] };
    expect(parseImportPayload(JSON.stringify(payload)).payload).toBeNull();
  });
  it('accepts a complete cloze group and rejects forged or missing tokens', () => {
    const cards = createClozeCards('[[React]] و [[DOM]]', deck.id, 100);
    expect(parseImportPayload(JSON.stringify(createExportPayload([deck], cards))).error).toBeNull();
    expect(parseImportPayload(JSON.stringify(createExportPayload([deck], cards.slice(0, 1)))).payload).toBeNull();
    expect(parseImportPayload(JSON.stringify(createExportPayload([deck], cards.map(c => ({ ...c, clozeKey: 'fake' }))))).payload).toBeNull();
  });
  it('rejects corrupt result counts', () => {
    const result = { id: 'r', deckId: deck.id, deckName: deck.name, startedAt: 1, endedAt: 2, correctCount: -1, wrongCount: 0, timedOutCount: 0, changedCardCount: 0, totalCards: 1, timed: false };
    expect(isAppData({ ...createDefaultData(), lastResult: result })).toBe(false);
  });
});
