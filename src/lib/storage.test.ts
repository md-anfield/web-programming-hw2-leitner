import { describe, expect, it } from 'vitest';
import type { Deck, Flashcard } from '../types';
import { createExportPayload, parseImportPayload } from './storage';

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
