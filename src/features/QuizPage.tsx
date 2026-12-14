import { useMemo, useState } from 'react';
import type { AppData, Flashcard } from '../types';

interface QuizPageProps {
  data: AppData;
  selectedDeckId: string | null;
  onSelectDeck: (deckId: string | null) => void;
}

interface QuizResponse {
  card: Flashcard;
  userAnswer: string;
  correct: boolean;
}

interface QuizState {
  deckId: string;
  cards: Flashcard[];
  index: number;
  input: string;
  responses: QuizResponse[];
  checked: boolean;
}

export function QuizPage({ data, selectedDeckId, onSelectDeck }: QuizPageProps) {
  const [deckId, setDeckId] = useState(selectedDeckId ?? data.decks[0]?.id ?? '');
  const [quiz, setQuiz] = useState<QuizState | null>(null);
  const deck = data.decks.find((item) => item.id === (quiz?.deckId ?? deckId));
  const deckCards = useMemo(() => data.cards.filter((card) => card.deckId === deckId), [data.cards, deckId]);
  const currentCard = quiz?.cards[quiz.index] ?? null;

  const startQuiz = () => {
    const selectedCards = data.cards.filter((card) => card.deckId === deckId);
    if (!deckId || selectedCards.length === 0) return;
    onSelectDeck(deckId);
    setQuiz({ deckId, cards: selectedCards, index: 0, input: '', responses: [], checked: false });
  };

  const checkAnswer = () => {
    if (!quiz || !currentCard || quiz.checked) return;
    const userAnswer = quiz.input.trim();
    const correct = userAnswer === currentCard.answer.trim();
    setQuiz({ ...quiz, checked: true, responses: [...quiz.responses, { card: currentCard, userAnswer, correct }] });
  };

  const nextQuestion = () => {
    if (!quiz) return;
    if (quiz.index + 1 >= quiz.cards.length) {
      setQuiz({ ...quiz, index: quiz.cards.length, checked: true });
      return;
    }
    setQuiz({ ...quiz, index: quiz.index + 1, input: '', checked: false });
  };

  const resetQuiz = () => setQuiz(null);

  if (!quiz) {
    return (
      <div className="page-stack">
        <div className="page-heading-row"><div><span className="eyebrow">قابلیت امتیازی</span><h1>آزمون نوشتاری</h1><p>جواب هر کارت را خودت تایپ کن و در پایان نتیجه را ببین.</p></div><div className="quiz-mark">✎</div></div>
        <section className="panel quiz-start-panel"><div className="quiz-start-icon">Aa</div><div className="quiz-start-copy"><h2>آماده‌ای خودت را بسنجی؟</h2><p>این آزمون از همه کارت‌های مجموعه انتخابی استفاده می‌کند و هیچ تغییری در جعبه یا زمان مرور کارت‌ها نمی‌دهد.</p><label className="form-label">انتخاب مجموعه<select value={deckId} onChange={(event) => setDeckId(event.target.value)}><option value="">یک مجموعه انتخاب کن</option>{data.decks.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label><div className="quiz-start-meta"><span>{deckCards.length.toLocaleString('fa-IR')} کارت در این مجموعه</span><span>تصحیح با نادیده گرفتن فاصله‌های ابتدا و انتها</span></div><button className="button button-primary" type="button" disabled={!deckId || deckCards.length === 0} onClick={startQuiz}>شروع آزمون <span>←</span></button></div></section>
        {data.decks.length === 0 ? <div className="empty-panel compact-empty"><h2>اول یک مجموعه بساز</h2><p>برای ساخت آزمون نوشتاری، باید حداقل یک مجموعه و یک کارت داشته باشی.</p></div> : null}
      </div>
    );
  }

  if (quiz.index >= quiz.cards.length) {
    const correctCount = quiz.responses.filter((response) => response.correct).length;
    const wrongResponses = quiz.responses.filter((response) => !response.correct);
    const percentage = quiz.responses.length ? Math.round((correctCount / quiz.responses.length) * 100) : 0;
    return <div className="page-stack"><section className="result-panel quiz-result-panel"><div className="result-badge">✎</div><span className="eyebrow">نتیجه آزمون نوشتاری</span><h1>آزمون تمام شد</h1><p>{deck?.name ?? 'مجموعه انتخابی'}</p><div className="quiz-score-ring"><strong>{percentage.toLocaleString('fa-IR')}٪</strong><span>درصد پاسخ درست</span></div><div className="result-stats"><div><strong>{correctCount.toLocaleString('fa-IR')}</strong><span>درست</span></div><div><strong>{wrongResponses.length.toLocaleString('fa-IR')}</strong><span>نادرست</span></div><div><strong>{quiz.responses.length.toLocaleString('fa-IR')}</strong><span>کل سؤال‌ها</span></div></div><div className="mistakes-list"><h2>پاسخ‌های نیازمند مرور</h2>{wrongResponses.length === 0 ? <p className="success-note">همه پاسخ‌ها درست بود. عالی!</p> : wrongResponses.map((response, index) => <article className="mistake-item" key={`${response.card.id}-${index}`}><strong>{response.card.question}</strong><div><span>پاسخ تو: {response.userAnswer || 'بدون پاسخ'}</span><span>پاسخ درست: {response.card.answer}</span></div></article>)}</div><button className="button button-primary" type="button" onClick={resetQuiz}>بازگشت به آزمون‌ها</button></section></div>;
  }

  if (!currentCard) return null;
  const checkedResponse = quiz.responses[quiz.responses.length - 1];
  const progress = (quiz.index / quiz.cards.length) * 100;

  return (
    <div className="page-stack quiz-page">
      <div className="study-topline"><div><span className="eyebrow">آزمون نوشتاری</span><h1>{deck?.name ?? 'مجموعه'}</h1></div><button className="button button-ghost" type="button" onClick={resetQuiz}>خروج از آزمون</button></div>
      <section className="study-progress-panel"><div className="study-progress-meta"><span>سؤال { (quiz.index + 1).toLocaleString('fa-IR') }</span><strong>{quiz.cards.length.toLocaleString('fa-IR')} سؤال</strong></div><div className="progress-track"><span style={{ width: `${progress}%` }} /></div></section>
      <section className="flashcard-stage quiz-card-stage"><div className="flashcard-toolbar"><span className={`box-pill box-pill-${currentCard.box}`}>جعبه {currentCard.box.toLocaleString('fa-IR')}</span><span className="muted-caption">پاسخ را تایپ کن</span></div><div className="flashcard-content"><span className="flashcard-label">سؤال</span><div className="flashcard-text">{currentCard.question}</div></div><label className="form-label quiz-answer-input">پاسخ تو<input autoFocus disabled={quiz.checked} value={quiz.input} onChange={(event) => setQuiz({ ...quiz, input: event.target.value })} onKeyDown={(event) => { if (event.key === 'Enter' && !quiz.checked) checkAnswer(); }} placeholder="جوابت را اینجا بنویس..." /></label>
        {quiz.checked ? <div className={`quiz-feedback ${checkedResponse?.correct ? 'feedback-correct' : 'feedback-wrong'}`}><strong>{checkedResponse?.correct ? 'درست جواب دادی!' : 'این پاسخ درست نبود.'}</strong><span>پاسخ صحیح: {currentCard.answer}</span></div> : null}
        {!quiz.checked ? <button className="button button-primary reveal-button" type="button" disabled={!quiz.input.trim()} onClick={checkAnswer}>بررسی پاسخ</button> : <button className="button button-primary reveal-button" type="button" onClick={nextQuestion}>{quiz.index + 1 === quiz.cards.length ? 'دیدن نتیجه' : 'سؤال بعدی'} <span>←</span></button>}
      </section>
      <p className="study-footnote">این آزمون مستقل است و وضعیت جعبه و زمان مرور کارت‌ها را تغییر نمی‌دهد.</p>
    </div>
  );
}
