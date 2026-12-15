import type {
  AppData,
  AppDataLoadResult,
  Deck,
  Flashcard,
  ImportPayload,
  Settings,
  StudyResult,
  StudySession,
} from '../types';
import { isValidBox } from './leitner';
import { parseClozeText } from './cloze';

export const STORAGE_KEY = 'leitner-box-data-v1';
export const CORRUPT_BACKUP_KEY = 'leitner-box-corrupt-backup';

export function createDefaultData(): AppData {
  return {
    version: 1,
    decks: [],
    cards: [],
    settings: { reviewUnit: 'days', timerSeconds: 15 },
    activeSession: null,
    lastResult: null,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= 8.64e15;
}

function isCount(value: unknown): value is number {
  return isFiniteNumber(value) && Number.isInteger(value) && value >= 0;
}

function isDeck(value: unknown): value is Deck {
  if (!isRecord(value)) return false;
  return (
    isString(value.id) && value.id.length > 0 &&
    isString(value.name) && value.name.trim().length > 0 &&
    isFiniteNumber(value.createdAt) && isFiniteNumber(value.updatedAt)
  );
}

function isCard(value: unknown): value is Flashcard {
  if (!isRecord(value)) return false;
  const clozeFieldsValid =
    (value.clozeGroupId === undefined && value.clozeKey === undefined && value.clozeSource === undefined) ||
    (isString(value.clozeGroupId) && value.clozeGroupId.trim().length > 0 &&
      isString(value.clozeKey) && value.clozeKey.trim().length > 0 &&
      isString(value.clozeSource) && value.clozeSource.trim().length > 0);
  return (
    isString(value.id) && value.id.length > 0 &&
    isString(value.deckId) && value.deckId.length > 0 &&
    isString(value.question) && value.question.trim().length > 0 &&
    isString(value.answer) && value.answer.trim().length > 0 &&
    isValidBox(value.box) && isFiniteNumber(value.nextReviewAt) &&
    isFiniteNumber(value.createdAt) && isFiniteNumber(value.updatedAt) &&
    clozeFieldsValid
  );
}

function isSettings(value: unknown): value is Settings {
  if (!isRecord(value)) return false;
  return (value.reviewUnit === 'days' || value.reviewUnit === 'minutes') && value.timerSeconds === 15;
}

function isStudySession(value: unknown): value is StudySession {
  if (!isRecord(value)) return false;
  return (
    isString(value.id) && isString(value.deckId) &&
    Array.isArray(value.cardIds) && value.cardIds.every(isString) &&
    isFiniteNumber(value.currentIndex) && Number.isInteger(value.currentIndex) && value.currentIndex >= 0 &&
    isFiniteNumber(value.startedAt) &&
    isFiniteNumber(value.correctCount) && Number.isInteger(value.correctCount) && value.correctCount >= 0 &&
    isFiniteNumber(value.wrongCount) && Number.isInteger(value.wrongCount) && value.wrongCount >= 0 &&
    isFiniteNumber(value.timedOutCount) && Number.isInteger(value.timedOutCount) && value.timedOutCount >= 0 &&
    isFiniteNumber(value.changedCardCount) && Number.isInteger(value.changedCardCount) && value.changedCardCount >= 0 &&
    typeof value.timed === 'boolean'
  );
}

function isStudyResult(value: unknown): value is StudyResult {
  if (!isRecord(value)) return false;
  return (
    isString(value.id) && isString(value.deckId) && isString(value.deckName) &&
    isFiniteNumber(value.startedAt) && isFiniteNumber(value.endedAt) &&
    isCount(value.correctCount) && isCount(value.wrongCount) &&
    isCount(value.timedOutCount) && isCount(value.changedCardCount) &&
    isCount(value.totalCards) && typeof value.timed === 'boolean' &&
    value.correctCount + value.wrongCount <= value.totalCards &&
    value.timedOutCount <= value.wrongCount &&
    value.changedCardCount <= value.correctCount + value.wrongCount &&
    (value.timed || value.timedOutCount === 0) && value.endedAt >= value.startedAt
  );
}


function hasValidClozeGroups(cards: Flashcard[]): boolean {
  const groups = new Map<string, { deckId: string; source: string; keys: Set<string>; tokens: Map<string, { question: string; answer: string }> }>();
  for (const card of cards) {
    if (!card.clozeGroupId) continue;
    if (!card.clozeSource || !card.clozeKey) return false;
    let group = groups.get(card.clozeGroupId);
    if (!group) {
      const parsed = parseClozeText(card.clozeSource);
      if (parsed.error) return false;
      group = { deckId: card.deckId, source: card.clozeSource, keys: new Set<string>(), tokens: new Map(parsed.tokens.map((token) => [token.key, token])) };
      groups.set(card.clozeGroupId, group);
    }
    if (group.deckId !== card.deckId || group.source !== card.clozeSource || group.keys.has(card.clozeKey)) return false;
    const token = group.tokens.get(card.clozeKey);
    if (!token || token.question !== card.question || token.answer !== card.answer) return false;
    group.keys.add(card.clozeKey);
  }
  return [...groups.values()].every((group) => group.keys.size === group.tokens.size);
}

export function isAppData(value: unknown): value is AppData {
  if (!isRecord(value) || value.version !== 1) return false;
  if (!Array.isArray(value.decks) || !value.decks.every(isDeck)) return false;
  if (!Array.isArray(value.cards) || !value.cards.every(isCard)) return false;
  if (!isSettings(value.settings)) return false;
  if (!(value.activeSession === null || isStudySession(value.activeSession))) return false;
  if (!(value.lastResult === null || isStudyResult(value.lastResult))) return false;

  const decks = value.decks;
  const cards = value.cards;
  const deckIds = new Set(decks.map((deck) => deck.id));
  const cardIds = new Set(cards.map((card) => card.id));
  if (deckIds.size !== decks.length || cardIds.size !== cards.length) return false;
  const deckNames = decks.map((deck) => deck.name.trim().toLocaleLowerCase('fa-IR'));
  if (new Set(deckNames).size !== deckNames.length) return false;
  if (!cards.every((card) => deckIds.has(card.deckId)) || !hasValidClozeGroups(cards)) return false;
  if (value.activeSession) {
    const session = value.activeSession;
    if (!deckIds.has(session.deckId) || session.currentIndex > session.cardIds.length) return false;
    if (new Set(session.cardIds).size !== session.cardIds.length) return false;
    const answeredIds = session.cardIds.slice(0, session.currentIndex);
    const pendingIds = session.cardIds.slice(session.currentIndex);
    if (!pendingIds.every((id) => cardIds.has(id) && cards.some((card) => card.id === id && card.deckId === session.deckId))) return false;
    if (!answeredIds.every((id) => !cardIds.has(id) || cards.some((card) => card.id === id && card.deckId === session.deckId))) return false;
    if (session.currentIndex !== session.correctCount + session.wrongCount) return false;
    if (session.timedOutCount > session.wrongCount || session.changedCardCount > session.currentIndex || (!session.timed && session.timedOutCount !== 0)) return false;
  }
  return true;
}

export function loadAppData(storage?: Storage): AppDataLoadResult {
  const fallback = createDefaultData();
  let raw: string | null = null;
  try {
    const target = storage ?? window.localStorage;
    raw = target.getItem(STORAGE_KEY);
    if (!raw) return { data: fallback, warning: null };
    const parsed: unknown = JSON.parse(raw);
    if (isAppData(parsed)) return { data: parsed, warning: null };
    return {
      data: fallback,
      warning: 'اطلاعات ذخیره‌شده قابل استفاده نبود؛ برنامه با داده خالی باز شد. نسخه خراب برای بررسی نگه داشته می‌شود.',
      corruptRaw: raw,
    };
  } catch {
    return {
      data: fallback,
      warning: 'خواندن اطلاعات مرورگر ممکن نشد؛ برنامه با داده خالی باز شد.',
      ...(raw !== null ? { corruptRaw: raw } : {}),
    };
  }
}

export function saveAppData(data: AppData, storage?: Storage): boolean {
  try {
    const target = storage ?? window.localStorage;
    target.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function createExportPayload(decks: Deck[], cards: Flashcard[]): ImportPayload {
  return {
    format: 'leitner-box-export',
    version: 1,
    exportedAt: new Date().toISOString(),
    decks,
    cards,
  };
}

export function parseImportPayload(raw: string): { payload: ImportPayload | null; error: string | null } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { payload: null, error: 'فایل انتخاب‌شده JSON معتبر نیست.' };
  }

  if (!isRecord(parsed) || parsed.format !== 'leitner-box-export' || parsed.version !== 1) {
    return { payload: null, error: 'ساختار فایل با خروجی این برنامه سازگار نیست.' };
  }
  if (!Array.isArray(parsed.decks) || !parsed.decks.every(isDeck)) {
    return { payload: null, error: 'اطلاعات مجموعه‌ها ناقص یا نامعتبر است.' };
  }
  if (!Array.isArray(parsed.cards) || !parsed.cards.every(isCard)) {
    return { payload: null, error: 'اطلاعات فلش‌کارت‌ها ناقص یا نامعتبر است.' };
  }

  const decks = parsed.decks;
  const cards = parsed.cards;
  const deckIds = new Set(decks.map((deck) => deck.id));
  const cardIds = new Set(cards.map((card) => card.id));
  const normalizedNames = decks.map((deck) => deck.name.trim().toLocaleLowerCase('fa-IR'));

  if (deckIds.size !== decks.length || cardIds.size !== cards.length) {
    return { payload: null, error: 'شناسه تکراری در فایل وجود دارد.' };
  }
  if (new Set(normalizedNames).size !== normalizedNames.length) {
    return { payload: null, error: 'نام مجموعه‌ها در فایل نباید تکراری باشد.' };
  }
  if (!cards.every((card) => deckIds.has(card.deckId))) {
    return { payload: null, error: 'حداقل یک کارت به مجموعه‌ای وصل است که در فایل وجود ندارد.' };
  }
  if (!hasValidClozeGroups(cards)) return { payload: null, error: 'اطلاعات گروه کارت‌های جای خالی ناسازگار است.' };
  if (!isString(parsed.exportedAt) || !Number.isFinite(Date.parse(parsed.exportedAt))) {
    return { payload: null, error: 'زمان خروجی فایل معتبر نیست.' };
  }

  return {
    payload: {
      format: 'leitner-box-export',
      version: 1,
      exportedAt: parsed.exportedAt,
      decks,
      cards,
    },
    error: null,
  };
}
