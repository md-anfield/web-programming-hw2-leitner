import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AppData, Flashcard, StudySession } from '../types';
import { applyCardAnswer } from '../lib/leitner';
import { formatDuration, formatRelativeReview } from '../lib/date';

interface StudyPageProps {
  data: AppData;
  updateData: (updater: (current: AppData) => AppData) => void;
  onFinish: (session: StudySession) => void;
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void;
  onGoToDecks: () => void;
  selectedDeckId: string | null;
  now: number;
}

interface ResponseAction {
  cardBefore: Flashcard;
  cardAfter: Flashcard;
  sessionBefore: StudySession;
  sessionAfter: StudySession;
}

export function StudyPage({ data, updateData, onFinish, now, notify, onGoToDecks, selectedDeckId }: StudyPageProps) {
  const session = data.activeSession;
  const deck = session ? data.decks.find((item) => item.id === session.deckId) : null;
  const currentCard = useMemo(() => {
    if (!session) return null;
    const id = session.cardIds[session.currentIndex];
    return data.cards.find((card) => card.id === id) ?? null;
  }, [data.cards, session]);

  const [showAnswer, setShowAnswer] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(15);
  const [undoStack, setUndoStack] = useState<ResponseAction[]>([]);
  const [redoStack, setRedoStack] = useState<ResponseAction[]>([]);
  const responseLocked = useRef(false);
  const timeoutLocked = useRef(false);
  const deadlineRef = useRef<number | null>(null);
  const deadlineKeyRef = useRef<string | null>(null);
  const finishedSessionId = useRef<string | null>(null);

  useEffect(() => {
    setShowAnswer(false);
    responseLocked.current = false;
    timeoutLocked.current = false;
  }, [session?.id, session?.currentIndex]);

  useEffect(() => { setUndoStack([]); setRedoStack([]); }, [session?.id]);

  useEffect(() => {
    if (session && session.currentIndex >= session.cardIds.length && finishedSessionId.current !== session.id) {
      finishedSessionId.current = session.id;
      setUndoStack([]);
      setRedoStack([]);
      onFinish(session);
    }
  }, [onFinish, session?.cardIds.length, session?.currentIndex, session?.id]);

  const answerCurrent = useCallback((correct: boolean, timedOut = false) => {
    if (!session || !currentCard || responseLocked.current) return;
    responseLocked.current = true;
    const answeredAt = Date.now();
    if (session.timed && deadlineRef.current !== null && answeredAt >= deadlineRef.current) {
      correct = false;
      timedOut = true;
    }
    const cardAfter = applyCardAnswer(currentCard, correct, answeredAt, data.settings.reviewUnit);
    const sessionAfter: StudySession = {
      ...session,
      currentIndex: session.currentIndex + 1,
      correctCount: session.correctCount + (correct ? 1 : 0),
      wrongCount: session.wrongCount + (correct ? 0 : 1),
      timedOutCount: session.timedOutCount + (timedOut ? 1 : 0),
      changedCardCount: session.changedCardCount + (cardAfter.box !== currentCard.box ? 1 : 0),
    };

    updateData((current) => {
      if (current.activeSession?.id !== session.id || current.activeSession.currentIndex !== session.currentIndex) return current;
      return { ...current, cards: current.cards.map((card) => card.id === cardAfter.id ? cardAfter : card), activeSession: sessionAfter };
    });

    if (!session.timed && !timedOut) {
      setUndoStack((items) => [...items, { cardBefore: currentCard, cardAfter, sessionBefore: session, sessionAfter }]);
      setRedoStack([]);
    }
    setShowAnswer(false);
    if (timedOut) notify('زمان این کارت تمام شد؛ پاسخ نادرست ثبت شد.', 'info');

  }, [currentCard, data.settings.reviewUnit, notify, session, updateData]);

  useEffect(() => {
    if (!session?.timed || !currentCard) { deadlineRef.current = null; deadlineKeyRef.current = null; return undefined; }
    const key = `${session.id}:${session.currentIndex}:${currentCard.id}`;
    const deadline = deadlineKeyRef.current === key && deadlineRef.current !== null
      ? deadlineRef.current : Date.now() + data.settings.timerSeconds * 1000;
    deadlineKeyRef.current = key;
    deadlineRef.current = deadline;
    setRemainingSeconds(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    const intervalId = window.setInterval(() => {
      const secondsLeft = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemainingSeconds(secondsLeft);
      if (secondsLeft <= 0 && !timeoutLocked.current) {
        timeoutLocked.current = true;
        answerCurrent(false, true);
      }
    }, 100);
    const onVisible = () => {
      if (Date.now() >= deadline && !timeoutLocked.current) { timeoutLocked.current = true; answerCurrent(false, true); }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => { window.clearInterval(intervalId); document.removeEventListener('visibilitychange', onVisible); };
  }, [answerCurrent, currentCard, data.settings.timerSeconds, session?.currentIndex, session?.id, session?.timed]);

  const undo = () => {
    const action = undoStack[undoStack.length - 1];
    if (!action || !session || session.timed) return;
    setUndoStack((items) => items.slice(0, -1));
    setRedoStack((items) => [...items, action]);
    updateData((current) => ({
      ...current,
      cards: current.cards.map((card) => card.id === action.cardBefore.id ? action.cardBefore : card),
      activeSession: action.sessionBefore,
    }));
    setShowAnswer(false);
    responseLocked.current = false;
    notify('آخرین پاسخ به حالت قبل برگشت.', 'success');
  };

  const redo = () => {
    const action = redoStack[redoStack.length - 1];
    if (!action || !session || session.timed) return;
    setRedoStack((items) => items.slice(0, -1));
    setUndoStack((items) => [...items, action]);
    updateData((current) => ({
      ...current,
      cards: current.cards.map((card) => card.id === action.cardAfter.id ? action.cardAfter : card),
      activeSession: action.sessionAfter,
    }));
    setShowAnswer(false);
    responseLocked.current = false;
    notify('پاسخ قبلی دوباره اعمال شد.', 'success');
  };

  const finishEarly = () => {
    if (!session) return;
    const confirmed = window.confirm('جلسه همین‌جا تمام شود؟ کارت‌هایی که هنوز جواب نداده‌ای تغییری نمی‌کنند.');
    if (!confirmed) return;
    setUndoStack([]);
    setRedoStack([]);
    onFinish(session);
  };

  if (!session) {
    if (data.lastResult) {
      const result = data.lastResult;
      const totalAnswered = result.correctCount + result.wrongCount;
      const successRate = totalAnswered ? Math.round((result.correctCount / totalAnswered) * 100) : 0;
      return <div className="page-stack"><section className="result-panel"><div className="result-badge">✓</div><span className="eyebrow">گزارش آخرین جلسه</span><h1>آفرین، جلسه تمام شد!</h1><p>نتیجه مرور مجموعه «{result.deckName}»</p><div className="result-stats"><div><strong>{result.correctCount.toLocaleString('fa-IR')}</strong><span>پاسخ درست</span></div><div><strong>{result.wrongCount.toLocaleString('fa-IR')}</strong><span>پاسخ نادرست</span></div><div><strong>{successRate.toLocaleString('fa-IR')}٪</strong><span>درصد موفقیت</span></div><div><strong>{result.changedCardCount.toLocaleString('fa-IR')}</strong><span>کارت با جعبه جدید</span></div></div><div className="result-footer"><span>مدت جلسه: {formatDuration(result.endedAt - result.startedAt)}</span><span>کل کارت‌ها: {result.totalCards.toLocaleString('fa-IR')}</span>{result.timed ? <span>پاسخ‌های منقضی‌شده: {result.timedOutCount.toLocaleString('fa-IR')}</span> : null}</div><button className="button button-primary" type="button" onClick={onGoToDecks}>بازگشت به مجموعه‌ها</button></section></div>;
    }
    const upcomingCard = data.cards
      .filter((card) => (!selectedDeckId || card.deckId === selectedDeckId) && card.nextReviewAt > now)
      .sort((left, right) => left.nextReviewAt - right.nextReviewAt)[0];
    const upcomingDeck = upcomingCard ? data.decks.find((item) => item.id === upcomingCard.deckId) : null;
    return <div className="page-stack"><div className="empty-panel study-empty"><div className="empty-illustration">◷</div><h2>هنوز جلسه‌ای شروع نشده</h2><p>از صفحه مجموعه‌ها یک جلسه عادی یا زمان‌دار شروع کن. فقط کارت‌هایی که زمان مرورشان رسیده وارد جلسه می‌شوند.</p>{upcomingCard ? <div className="upcoming-review-note"><strong>مرور بعدی</strong><span>{formatRelativeReview(upcomingCard.nextReviewAt, now)}{upcomingDeck ? ` · ${upcomingDeck.name}` : ''}</span></div> : null}<button className="button button-primary" type="button" onClick={onGoToDecks}>انتخاب مجموعه</button></div></div>;
  }

  if (!currentCard || !deck) {
    return <div className="page-stack"><div className="empty-panel"><h2>جلسه قابل ادامه نیست</h2><p>کارت یا مجموعه موردنظر پیدا نشد.</p><button className="button button-primary" type="button" onClick={() => onFinish(session)}>پایان جلسه</button></div></div>;
  }

  const answeredCount = session.correctCount + session.wrongCount;
  const progress = session.cardIds.length ? (session.currentIndex / session.cardIds.length) * 100 : 0;
  const isLastCard = session.currentIndex === session.cardIds.length - 1;

  return (
    <div className="page-stack study-page">
      <div className="study-topline"><div><span className="eyebrow">جلسه مطالعه {session.timed ? 'زمان‌دار' : 'عادی'}</span><h1>{deck.name}</h1></div><button className="button button-ghost" type="button" onClick={finishEarly}>پایان جلسه</button></div>
      <section className="study-progress-panel"><div className="study-progress-meta"><span>پیشرفت جلسه</span><strong>{(session.currentIndex + 1).toLocaleString('fa-IR')} از {session.cardIds.length.toLocaleString('fa-IR')}</strong></div><div className="progress-track"><span style={{ width: `${progress}%` }} /></div><div className="study-live-stats"><span><i className="stat-dot dot-correct" /> درست: {session.correctCount.toLocaleString('fa-IR')}</span><span><i className="stat-dot dot-wrong" /> غلط: {session.wrongCount.toLocaleString('fa-IR')}</span><span><i className="stat-dot dot-neutral" /> پاسخ‌داده‌شده: {answeredCount.toLocaleString('fa-IR')}</span></div></section>
      <section className={`flashcard-stage ${session.timed ? 'timed-stage' : ''}`}>
        <div className="flashcard-toolbar"><span className={`box-pill box-pill-${currentCard.box}`}>جعبه {currentCard.box.toLocaleString('fa-IR')}</span>{session.timed ? <div className={`timer-pill ${remainingSeconds <= 5 ? 'timer-warning' : ''}`}><span>◷</span>{remainingSeconds.toLocaleString('fa-IR')} ثانیه</div> : <span className="muted-caption">کارت { (session.currentIndex + 1).toLocaleString('fa-IR') }</span>}</div>
        <div className="flashcard-content"><span className="flashcard-label">{showAnswer ? 'پاسخ کارت' : 'سؤال کارت'}</span><div className="flashcard-text">{showAnswer ? currentCard.answer : currentCard.question}</div>{!showAnswer ? <p className="flashcard-hint">پاسخ را در ذهن مرور کن، بعد آن را نمایش بده.</p> : <p className="flashcard-hint">حالا مشخص کن جواب را بلد بودی یا نه.</p>}</div>
        {!showAnswer ? <button className="button button-primary reveal-button" type="button" onClick={() => setShowAnswer(true)}>نمایش پاسخ <span>↓</span></button> : <div className="answer-actions"><button className="answer-button answer-wrong" type="button" onClick={() => answerCurrent(false)}><span>×</span><strong>بلد نبودم</strong><small>بازگشت به جعبه اول</small></button><button className="answer-button answer-correct" type="button" onClick={() => answerCurrent(true)}><span>✓</span><strong>بلد بودم</strong><small>{currentCard.box === 5 ? 'ماندن در جعبه پنجم' : 'رفتن به جعبه بعدی'}</small></button></div>}
        {session.timed && remainingSeconds <= 5 ? <div className="timer-warning-note">زمان رو به پایان است؛ پاسخ با اتمام زمان به‌صورت نادرست ثبت می‌شود.</div> : null}
      </section>
      <div className="study-bottomline"><div className="history-actions"><button className="small-action" type="button" disabled={session.timed || undoStack.length === 0} onClick={undo}>↶ بازگشت پاسخ</button><button className="small-action" type="button" disabled={session.timed || redoStack.length === 0} onClick={redo}>↷ اعمال دوباره</button></div><span className="muted-caption">{isLastCard ? 'آخرین کارت این جلسه' : `کارت بعدی پس از ثبت پاسخ نمایش داده می‌شود`}</span></div>
      {session.timed ? <p className="study-footnote">با تازه‌کردن صفحه، زمان کارت فعلی از ابتدا شروع می‌شود. پاسخ‌های ثبت‌شده باقی می‌مانند.</p> : <p className="study-footnote">می‌توانی آخرین پاسخ را برگردانی؛ این تاریخچه با تازه‌کردن صفحه پاک می‌شود.</p>}
    </div>
  );
}
