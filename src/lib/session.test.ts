import { describe, expect, it } from 'vitest';
import type { Flashcard, StudySession } from '../types';
import { reconcileSession } from './session';
import { isAppData, createDefaultData, loadAppData, parseImportPayload, createExportPayload } from './storage';
import { calculateCardTransition } from './leitner';

const session: StudySession = { id: 's', deckId: 'd', cardIds: ['a','b','c'], currentIndex: 1, startedAt: 0, correctCount: 1, wrongCount: 0, timedOutCount: 0, changedCardCount: 1, timed: false };
const card: Flashcard = { id: 'c', deckId: 'd', question: 'Q', answer: 'A', box: 1, nextReviewAt: 0, createdAt: 0, updatedAt: 0 };
const deck = { id: 'd', name: 'Deck', createdAt: 0, updatedAt: 0 };

describe('review integrity', () => {
  it('preserves completed IDs and removes deleted pending IDs', () => {
    expect(reconcileSession(session, [card])?.cardIds).toEqual(['a','c']);
    expect(reconcileSession(session, [card])?.currentIndex).toBe(1);
  });
  it('rejects invalid session counters and nonexistent pending cards', () => {
    const data = { ...createDefaultData(), decks: [deck], cards: [card], activeSession: session };
    expect(isAppData(data)).toBe(false);
    expect(isAppData({ ...data, activeSession: reconcileSession(session, [card]) })).toBe(true);
    expect(isAppData({ ...data, activeSession: { ...session, cardIds: ['a','c'], correctCount: 2 } })).toBe(false);
  });
  it('rejects partial cloze metadata on import', () => {
    const data = createExportPayload([deck], [{ ...card, clozeGroupId: 'group' }]);
    expect(parseImportPayload(JSON.stringify(data)).payload).toBeNull();
  });
  it('recovers gracefully when reading malformed browser data', () => {
    const storage: Storage = { length: 1, clear() {}, key() { return null; }, getItem() { return '{bad'; }, removeItem() {}, setItem() {} };
    const result = loadAppData(storage);
    expect(result.data).toEqual(createDefaultData());
    expect(result.warning).not.toBeNull();
    expect(result.corruptRaw).toBe('{bad');
  });
  it('checks all ten transition cases in both time units', () => {
    const rows = [[1,2,2],[2,3,4],[3,4,8],[4,5,16],[5,5,16]] as const;
    for (const [box, next, interval] of rows) {
      for (const unit of ['days','minutes'] as const) {
        const multiplier = unit === 'days' ? 86_400_000 : 60_000;
        expect(calculateCardTransition({box}, true, 100, unit)).toEqual({box: next, nextReviewAt: 100 + interval*multiplier, changed: box !== next});
        expect(calculateCardTransition({box}, false, 100, unit)).toEqual({box: 1, nextReviewAt: 100 + multiplier, changed: box !== 1});
      }
    }
  });
});
