import type { Flashcard, StudySession } from '../types';

// Preserve completed positions; remove only pending IDs that no longer exist.
export function reconcileSession(session: StudySession | null, cards: Flashcard[]): StudySession | null {
  if (!session) return null;
  const validIds = new Set(cards.filter((card) => card.deckId === session.deckId).map((card) => card.id));
  const cardIds = session.cardIds.filter((id, index) => index < session.currentIndex || validIds.has(id));
  return cardIds.length === session.cardIds.length ? session : { ...session, cardIds };
}
