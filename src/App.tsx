import { useCallback, useEffect, useState } from 'react';
import type { AppData, ImportPayload, PageKey, StudyResult, StudySession } from './types';
import { AppLayout } from './components/AppLayout';
import { Toast } from './components/Toast';
import { DashboardPage } from './features/DashboardPage';
import { DecksPage } from './features/DecksPage';
import { CardsPage } from './features/CardsPage';
import { StudyPage } from './features/StudyPage';
import { QuizPage } from './features/QuizPage';
import { SettingsPage } from './features/SettingsPage';
import { useAppData } from './lib/useAppData';
import { getDueCards } from './lib/leitner';
import { createId } from './lib/id';

interface ToastState {
  message: string;
  tone: 'success' | 'error' | 'info';
}

export default function App() {
  const { data, updateData, replaceData, storageWarning, setStorageWarning } = useAppData();
  const [page, setPage] = useState<PageKey>(data.activeSession ? 'study' : 'dashboard');
  const [selectedDeckId, setSelectedDeckId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [, setNow] = useState(Date.now());
  const now = Date.now();

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timeoutId = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timeoutId);
  }, [toast]);

  const notify = useCallback((message: string, tone: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, tone });
  }, []);

  const finishSession = useCallback((session: StudySession) => {
    const endedAt = Date.now();
    const deckName = data.decks.find((deck) => deck.id === session.deckId)?.name ?? 'مجموعه حذف‌شده';
    const result: StudyResult = {
      id: session.id,
      deckId: session.deckId,
      deckName,
      startedAt: session.startedAt,
      endedAt,
      correctCount: session.correctCount,
      wrongCount: session.wrongCount,
      timedOutCount: session.timedOutCount,
      changedCardCount: session.changedCardCount,
      totalCards: session.cardIds.length,
      timed: session.timed,
    };
    updateData((current) => ({
      ...current,
      activeSession: current.activeSession?.id === session.id ? null : current.activeSession,
      lastResult: result,
    }));
    notify('جلسه مطالعه به پایان رسید.', 'success');
  }, [data.decks, notify, updateData]);

  const startSession = useCallback((deckId: string, timed: boolean) => {
    const dueCards = getDueCards(data.cards, deckId, Date.now());
    const currentSession = data.activeSession;
    if (!dueCards.length && currentSession?.deckId !== deckId) {
      notify('در این مجموعه کارتی برای مرور نرسیده است.', 'info');
      return;
    }
    if (currentSession) {
      if (currentSession.deckId === deckId) {
        setPage('study');
        return;
      }
      const confirmed = window.confirm('یک جلسه نیمه‌تمام دیگر وجود دارد. با پایان دادن به آن، جلسه جدید شروع شود؟');
      if (!confirmed) return;
      finishSession(currentSession);
    }

    if (dueCards.length === 0) {
      notify('در این مجموعه کارتی برای مرور نرسیده است.', 'info');
      return;
    }

    const session: StudySession = {
      id: createId('session'),
      deckId,
      cardIds: dueCards.map((card) => card.id),
      currentIndex: 0,
      startedAt: Date.now(),
      correctCount: 0,
      wrongCount: 0,
      timedOutCount: 0,
      changedCardCount: 0,
      timed,
    };
    updateData((current) => ({ ...current, activeSession: session, lastResult: null }));
    setSelectedDeckId(deckId);
    setPage('study');
    notify(timed ? 'جلسه زمان‌دار شروع شد؛ برای هر کارت ۱۵ ثانیه فرصت داری.' : 'جلسه مطالعه شروع شد.', 'success');
  }, [data.activeSession, data.cards, finishSession, notify, updateData]);

  const importPayload = (payload: ImportPayload) => {
    const nextData: AppData = {
      ...data,
      decks: payload.decks,
      cards: payload.cards,
      activeSession: null,
      lastResult: null,
    };
    replaceData(nextData);
    setSelectedDeckId(payload.decks[0]?.id ?? null);
    setStorageWarning(null);
  };

  const navigate = (nextPage: PageKey) => setPage(nextPage);

  return (
    <AppLayout
      page={page}
      onNavigate={navigate}
      activeSession={Boolean(data.activeSession)}
      deckCount={data.decks.length}
      cardCount={data.cards.length}
    >
      {page === 'dashboard' ? <DashboardPage data={data} now={now} onNavigate={navigate} onStartSession={startSession} /> : null}
      {page === 'decks' ? <DecksPage data={data} updateData={updateData} selectedDeckId={selectedDeckId} onSelectDeck={setSelectedDeckId} onStartSession={startSession} onStartQuiz={(deckId) => { setSelectedDeckId(deckId); setPage('quiz'); }} now={now} notify={notify} /> : null}
      {page === 'cards' ? <CardsPage data={data} now={now} /> : null}
      <div hidden={page !== 'study'}><StudyPage data={data} updateData={updateData} onFinish={finishSession} notify={notify} onGoToDecks={() => setPage('decks')} selectedDeckId={selectedDeckId} now={now} /></div>
      {page === 'quiz' ? <QuizPage data={data} selectedDeckId={selectedDeckId} onSelectDeck={setSelectedDeckId} /> : null}
      {page === 'settings' ? <SettingsPage data={data} updateData={updateData} onImport={importPayload} storageWarning={storageWarning} notify={notify} /> : null}
      {storageWarning && page !== 'settings' ? <div className="storage-warning-banner">{storageWarning}<button type="button" onClick={() => setStorageWarning(null)}>×</button></div> : null}
      {toast ? <Toast message={toast.message} tone={toast.tone} onClose={() => setToast(null)} /> : null}
    </AppLayout>
  );
}
