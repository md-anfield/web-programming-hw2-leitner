import { useMemo, useState } from 'react';
import type { AppData, Deck, Flashcard } from '../types';
import { createId } from '../lib/id';
import { createClozeCards, parseClozeText, syncClozeCards } from '../lib/cloze';
import { formatRelativeReview } from '../lib/date';
import { getDueCount } from '../lib/leitner';
import { Modal } from '../components/Modal';
import { reconcileSession } from '../lib/session';

type Notice = (message: string, tone?: 'success' | 'error' | 'info') => void;
type DataUpdater = (updater: (current: AppData) => AppData) => void;

interface DecksPageProps {
  data: AppData;
  updateData: DataUpdater;
  selectedDeckId: string | null;
  onSelectDeck: (deckId: string | null) => void;
  onStartSession: (deckId: string, timed: boolean) => void;
  onStartQuiz: (deckId: string) => void;
  now: number;
  notify: Notice;
}

interface CardFormState {
  id: string | null;
  question: string;
  answer: string;
}

export function DecksPage({ data, updateData, selectedDeckId, onSelectDeck, onStartSession, onStartQuiz, now, notify }: DecksPageProps) {
  const [deckModal, setDeckModal] = useState<{ id: string | null; name: string } | null>(null);
  const [cardModal, setCardModal] = useState<CardFormState | null>(null);
  const [clozeModal, setClozeModal] = useState<{ groupId: string | null; source: string } | null>(null);
  const [deckSearch, setDeckSearch] = useState('');

  const selectedDeck = data.decks.find((deck) => deck.id === selectedDeckId) ?? null;
  const deckCards = useMemo(() => data.cards.filter((card) => card.deckId === selectedDeckId), [data.cards, selectedDeckId]);
  const nextReview = deckCards.filter((card) => card.nextReviewAt > now).sort((a, b) => a.nextReviewAt - b.nextReviewAt)[0];
  const filteredDecks = data.decks.filter((deck) => deck.name.toLocaleLowerCase('fa-IR').includes(deckSearch.trim().toLocaleLowerCase('fa-IR')));

  const saveDeck = () => {
    if (!deckModal) return;
    const name = deckModal.name.trim();
    if (!name) {
      notify('اسم مجموعه نمی‌تواند خالی باشد.', 'error');
      return;
    }
    const duplicate = data.decks.some((deck) => deck.id !== deckModal.id && deck.name.trim().toLocaleLowerCase('fa-IR') === name.toLocaleLowerCase('fa-IR'));
    if (duplicate) {
      notify('این اسم قبلاً برای یک مجموعه استفاده شده است.', 'error');
      return;
    }
    const timestamp = Date.now();
    if (deckModal.id) {
      updateData((current) => ({
        ...current,
        decks: current.decks.map((deck) => deck.id === deckModal.id ? { ...deck, name, updatedAt: timestamp } : deck),
      }));
      notify('نام مجموعه ویرایش شد.', 'success');
    } else {
      const deck: Deck = { id: createId('deck'), name, createdAt: timestamp, updatedAt: timestamp };
      updateData((current) => ({ ...current, decks: [...current.decks, deck] }));
      onSelectDeck(deck.id);
      notify('مجموعه جدید ساخته شد.', 'success');
    }
    setDeckModal(null);
  };

  const deleteDeck = (deck: Deck) => {
    const confirmed = window.confirm(`مجموعه «${deck.name}» و همه کارت‌ها و جلسه نیمه‌تمام آن حذف شود؟`);
    if (!confirmed) return;
    updateData((current) => ({
      ...current,
      decks: current.decks.filter((item) => item.id !== deck.id),
      cards: current.cards.filter((card) => card.deckId !== deck.id),
      activeSession: current.activeSession?.deckId === deck.id ? null : current.activeSession,
      lastResult: current.lastResult?.deckId === deck.id ? null : current.lastResult,
    }));
    if (selectedDeckId === deck.id) onSelectDeck(null);
    notify('مجموعه و کارت‌های آن حذف شدند.', 'success');
  };

  const saveCard = () => {
    if (!cardModal || !selectedDeck) return;
    const question = cardModal.question.trim();
    const answer = cardModal.answer.trim();
    if (!question || !answer) {
      notify('سؤال و پاسخ کارت نباید خالی باشند.', 'error');
      return;
    }
    const timestamp = Date.now();
    if (cardModal.id) {
      updateData((current) => ({
        ...current,
        cards: current.cards.map((card) => card.id === cardModal.id ? { ...card, question, answer, updatedAt: timestamp } : card),
      }));
      notify('فلش‌کارت ویرایش شد.', 'success');
    } else {
      const newCard: Flashcard = {
        id: createId('card'), deckId: selectedDeck.id, question, answer,
        box: 1, nextReviewAt: timestamp, createdAt: timestamp, updatedAt: timestamp,
      };
      updateData((current) => ({ ...current, cards: [...current.cards, newCard] }));
      notify('فلش‌کارت به جعبه اول اضافه شد.', 'success');
    }
    setCardModal(null);
  };

  const saveCloze = () => {
    if (!clozeModal || !selectedDeck) return;
    const parsed = parseClozeText(clozeModal.source);
    if (parsed.error) {
      notify(parsed.error, 'error');
      return;
    }
    if (clozeModal.groupId) {
      const groupCards = data.cards.filter((card) => card.clozeGroupId === clozeModal.groupId);
      const updatedGroup = syncClozeCards(groupCards, clozeModal.source, selectedDeck.id);
      updateData((current) => {
        const cards = [...current.cards.filter((card) => card.clozeGroupId !== clozeModal.groupId), ...updatedGroup];
        return { ...current, cards, activeSession: reconcileSession(current.activeSession, cards) };
      });
      notify('کارت‌های جای خالی به‌روزرسانی شدند؛ وضعیت مرور کارت‌های باقی‌مانده حفظ شد.', 'success');
    } else {
      const newCards = createClozeCards(clozeModal.source, selectedDeck.id);
      updateData((current) => ({ ...current, cards: [...current.cards, ...newCards] }));
      notify(`${newCards.length.toLocaleString('fa-IR')} کارت جای خالی ساخته شد.`, 'success');
    }
    setClozeModal(null);
  };

  const deleteCard = (card: Flashcard) => {
    if (data.activeSession?.deckId === card.deckId) { notify('برای حذف کارت‌های این مجموعه، ابتدا جلسه مطالعه را پایان بده.', 'info'); return; }
    const isGroup = Boolean(card.clozeGroupId);
    const targetIds = isGroup ? data.cards.filter((item) => item.clozeGroupId === card.clozeGroupId).map((item) => item.id) : [card.id];
    const confirmed = window.confirm(isGroup ? 'همه کارت‌های این متن جای خالی حذف شوند؟' : 'این فلش‌کارت حذف شود؟');
    if (!confirmed) return;
    updateData((current) => {
      const cards = current.cards.filter((item) => !targetIds.includes(item.id));
      return { ...current, cards, activeSession: reconcileSession(current.activeSession, cards) };
    });
    notify('کارت حذف شد.', 'success');
  };

  const editCard = (card: Flashcard) => {
    if (data.activeSession?.deckId === card.deckId) { notify('برای ویرایش کارت‌های این مجموعه، ابتدا جلسه مطالعه را پایان بده.', 'info'); return; }
    if (card.clozeGroupId) {
      const groupCards = data.cards.filter((item) => item.clozeGroupId === card.clozeGroupId);
      setClozeModal({ groupId: card.clozeGroupId, source: groupCards[0]?.clozeSource ?? card.question });
    } else {
      setCardModal({ id: card.id, question: card.question, answer: card.answer });
    }
  };

  if (!selectedDeck) {
    return (
      <div className="page-stack">
        <div className="page-heading-row"><div><span className="eyebrow">کتابخانه شخصی</span><h1>مجموعه‌های من</h1><p>برای هر درس یا موضوع، یک مجموعه جدا بساز.</p></div><button className="button button-primary" type="button" onClick={() => setDeckModal({ id: null, name: '' })}>＋ ساخت مجموعه</button></div>
        <div className="toolbar panel"><div className="search-box"><span>⌕</span><input value={deckSearch} onChange={(event) => setDeckSearch(event.target.value)} placeholder="جست‌وجوی مجموعه‌ها..." /></div><span className="muted-caption">{filteredDecks.length.toLocaleString('fa-IR')} مجموعه</span></div>
        {filteredDecks.length === 0 ? (
          <div className="empty-panel"><div className="empty-illustration">▤</div><h2>{data.decks.length ? 'مجموعه‌ای پیدا نشد' : 'اولین مجموعه‌ات را بساز'}</h2><p>{data.decks.length ? 'عبارت دیگری را جست‌وجو کن.' : 'مثلاً برای درس سیستم‌عامل یا شبکه یک مجموعه جدا داشته باش.'}</p>{data.decks.length === 0 ? <button className="button button-primary" type="button" onClick={() => setDeckModal({ id: null, name: '' })}>ساخت مجموعه</button> : null}</div>
        ) : (
          <div className="deck-grid">
            {filteredDecks.map((deck, index) => {
              const cards = data.cards.filter((card) => card.deckId === deck.id);
              const due = getDueCount(data.cards, deck.id, now);
              return <article className="deck-card" key={deck.id}>
                <div className={`deck-card-top deck-tone-${index % 4}`}><span className="deck-big-letter">{deck.name.slice(0, 1)}</span><div className="deck-card-actions"><button className="icon-button light-icon" type="button" onClick={() => setDeckModal({ id: deck.id, name: deck.name })} aria-label="ویرایش مجموعه">✎</button><button className="icon-button light-icon" type="button" onClick={() => deleteDeck(deck)} aria-label="حذف مجموعه">×</button></div></div>
                <div className="deck-card-body"><h2>{deck.name}</h2><div className="deck-meta"><span>{cards.length.toLocaleString('fa-IR')} کارت</span><span className="meta-dot" /> <span className={due ? 'due-text' : ''}>{due.toLocaleString('fa-IR')} آماده مرور</span></div><div className="deck-card-footer"><button className="text-button" type="button" onClick={() => onSelectDeck(deck.id)}>باز کردن مجموعه ←</button><span className="deck-arrow">↗</span></div></div>
              </article>;
            })}
            <button className="add-deck-card" type="button" onClick={() => setDeckModal({ id: null, name: '' })}><span>＋</span><strong>مجموعه جدید</strong><small>یک فضای تازه برای یادگیری بساز</small></button>
          </div>
        )}
        {deckModal ? <Modal title={deckModal.id ? 'ویرایش مجموعه' : 'ساخت مجموعه جدید'} onClose={() => setDeckModal(null)} footer={<><button className="button button-ghost" type="button" onClick={() => setDeckModal(null)}>انصراف</button><button className="button button-primary" type="button" onClick={saveDeck}>ذخیره</button></>}><label className="form-label">نام مجموعه<input autoFocus value={deckModal.name} onChange={(event) => setDeckModal({ ...deckModal, name: event.target.value })} placeholder="مثلاً سیستم‌عامل" /></label></Modal> : null}
      </div>
    );
  }

  return (
    <div className="page-stack">
      <div className="breadcrumb-row"><button className="text-button" type="button" onClick={() => onSelectDeck(null)}>← برگشت به مجموعه‌ها</button><span className="breadcrumb-separator">/</span><span>{selectedDeck.name}</span></div>
      <section className="deck-detail-hero">
        <div><span className="eyebrow">مجموعه مطالعاتی</span><h1>{selectedDeck.name}</h1><p>{deckCards.length.toLocaleString('fa-IR')} فلش‌کارت · {getDueCount(data.cards, selectedDeck.id, now).toLocaleString('fa-IR')} کارت آماده مرور</p>{getDueCount(data.cards, selectedDeck.id, now) === 0 && nextReview ? <p>نزدیک‌ترین مرور: {formatRelativeReview(nextReview.nextReviewAt, now)}</p> : null}</div>
        <div className="detail-actions"><button className="button button-primary" type="button" disabled={getDueCount(data.cards, selectedDeck.id, now) === 0} onClick={() => onStartSession(selectedDeck.id, false)}>شروع مطالعه</button><button className="button button-outline" type="button" disabled={getDueCount(data.cards, selectedDeck.id, now) === 0} onClick={() => onStartSession(selectedDeck.id, true)}>مطالعه زمان‌دار</button><button className="button button-ghost" type="button" onClick={() => onStartQuiz(selectedDeck.id)}>آزمون نوشتاری</button></div>
      </section>
      <div className="section-heading cards-heading"><div><span className="eyebrow">محتوای مجموعه</span><h2>فلش‌کارت‌ها</h2></div><div className="detail-actions"><button className="button button-outline" type="button" onClick={() => setClozeModal({ groupId: null, source: '' })}>＋ کارت جای خالی</button><button className="button button-primary" type="button" onClick={() => setCardModal({ id: null, question: '', answer: '' })}>＋ کارت جدید</button></div></div>
      {deckCards.length === 0 ? <div className="empty-panel compact-empty"><div className="empty-illustration">▧</div><h2>هنوز کارتی در این مجموعه نیست</h2><p>یک فلش‌کارت معمولی یا کارت جای خالی بساز.</p></div> : (
        <div className="panel table-panel"><div className="table-scroll"><table className="data-table"><thead><tr><th>سؤال</th><th>پاسخ</th><th>جعبه</th><th>مرور بعدی</th><th>عملیات</th></tr></thead><tbody>
          {deckCards.slice().sort((a, b) => a.nextReviewAt - b.nextReviewAt).map((card) => <tr key={card.id}><td className="question-cell">{card.question}</td><td>{card.answer}</td><td><span className={`box-pill box-pill-${card.box}`}>جعبه {card.box.toLocaleString('fa-IR')}</span></td><td><span className={card.nextReviewAt <= now ? 'due-text' : 'muted-caption'}>{formatRelativeReview(card.nextReviewAt, now)}</span></td><td><div className="row-actions"><button className="small-action" type="button" onClick={() => editCard(card)}>{card.clozeGroupId ? 'ویرایش متن' : 'ویرایش'}</button><button className="small-action danger-action" type="button" onClick={() => deleteCard(card)}>{card.clozeGroupId ? 'حذف گروه' : 'حذف'}</button></div></td></tr>)}
        </tbody></table></div></div>
      )}

      {cardModal ? <Modal title={cardModal.id ? 'ویرایش فلش‌کارت' : 'ساخت فلش‌کارت'} onClose={() => setCardModal(null)} footer={<><button className="button button-ghost" type="button" onClick={() => setCardModal(null)}>انصراف</button><button className="button button-primary" type="button" onClick={saveCard}>ذخیره کارت</button></>}><div className="form-stack"><label className="form-label">سؤال<textarea autoFocus rows={3} value={cardModal.question} onChange={(event) => setCardModal({ ...cardModal, question: event.target.value })} placeholder="سؤال کارت را بنویس..." /></label><label className="form-label">پاسخ<textarea rows={3} value={cardModal.answer} onChange={(event) => setCardModal({ ...cardModal, answer: event.target.value })} placeholder="پاسخ کارت را بنویس..." /></label><p className="form-hint">کارت جدید به‌صورت خودکار در جعبه اول قرار می‌گیرد.</p></div></Modal> : null}
      {clozeModal ? <Modal title={clozeModal.groupId ? 'ویرایش کارت‌های جای خالی' : 'ساخت کارت جای خالی'} onClose={() => setClozeModal(null)} wide footer={<><button className="button button-ghost" type="button" onClick={() => setClozeModal(null)}>انصراف</button><button className="button button-primary" type="button" onClick={saveCloze}>ساخت / ذخیره کارت‌ها</button></>}><div className="form-stack"><label className="form-label">متن را بنویس و جواب هر جای خالی را داخل دو براکت قرار بده<textarea autoFocus rows={5} value={clozeModal.source} onChange={(event) => setClozeModal({ ...clozeModal, source: event.target.value })} placeholder="پایتخت ایران [[تهران]] است و بزرگ‌ترین دریاچه جهان [[خزر]] است." /></label><div className="cloze-help"><strong>نمونه:</strong><span>پایتخت ایران <code>[[تهران]]</code> است.</span><small>برای هر عبارت داخل [[ ]] یک کارت جدا ساخته می‌شود. در ویرایش، وضعیت مرور کارت‌هایی که باقی می‌مانند حفظ خواهد شد.</small></div></div></Modal> : null}
    </div>
  );
}
