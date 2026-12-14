export type BoxNumber = 1 | 2 | 3 | 4 | 5;
export type ReviewUnit = 'days' | 'minutes';
export type PageKey = 'dashboard' | 'decks' | 'cards' | 'study' | 'quiz' | 'settings';
export type CardStatusFilter = 'all' | 'due' | 'not-due';

export interface Deck {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
}

export interface Flashcard {
  id: string;
  deckId: string;
  question: string;
  answer: string;
  box: BoxNumber;
  nextReviewAt: number;
  createdAt: number;
  updatedAt: number;
  clozeGroupId?: string;
  clozeKey?: string;
  clozeSource?: string;
}

export interface Settings {
  reviewUnit: ReviewUnit;
  timerSeconds: 15;
}

export interface StudySession {
  id: string;
  deckId: string;
  cardIds: string[];
  currentIndex: number;
  startedAt: number;
  correctCount: number;
  wrongCount: number;
  timedOutCount: number;
  changedCardCount: number;
  timed: boolean;
}

export interface StudyResult {
  id: string;
  deckId: string;
  deckName: string;
  startedAt: number;
  endedAt: number;
  correctCount: number;
  wrongCount: number;
  timedOutCount: number;
  changedCardCount: number;
  totalCards: number;
  timed: boolean;
}

export interface AppData {
  version: 1;
  decks: Deck[];
  cards: Flashcard[];
  settings: Settings;
  activeSession: StudySession | null;
  lastResult: StudyResult | null;
}

export interface AppDataLoadResult {
  data: AppData;
  warning: string | null;
  corruptRaw?: string;
}

export interface ClozeToken {
  answer: string;
  key: string;
  question: string;
}

export interface ImportPayload {
  format: 'leitner-box-export';
  version: 1;
  exportedAt: string;
  decks: Deck[];
  cards: Flashcard[];
}
