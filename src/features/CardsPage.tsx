import { useMemo, useState } from 'react';
import type { AppData, CardStatusFilter } from '../types';
import { formatRelativeReview } from '../lib/date';

interface CardsPageProps {
  data: AppData;
  now: number;
}

export function CardsPage({ data, now }: CardsPageProps) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<CardStatusFilter>('all');
  const [deckId, setDeckId] = useState('all');
  const [box, setBox] = useState('all');

  const filteredCards = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('en-US');
    return data.cards.filter((card) => {
      const deckMatches = deckId === 'all' || card.deckId === deckId;
      const boxMatches = box === 'all' || card.box === Number(box);
      const due = card.nextReviewAt <= now;
      const statusMatches = status === 'all' || (status === 'due' ? due : !due);
      const textMatches = !normalizedQuery || `${card.question} ${card.answer}`.toLocaleLowerCase('en-US').includes(normalizedQuery);
      return deckMatches && boxMatches && statusMatches && textMatches;
    });
  }, [box, data.cards, deckId, now, query, status]);

  return (
    <div className="page-stack">
      <div className="page-heading-row"><div><span className="eyebrow">نمای کلی فلش‌کارت‌ها</span><h1>همه کارت‌ها</h1><p>سؤال یا پاسخ را جست‌وجو کن و کارت‌ها را بر اساس وضعیت مرور فیلتر کن.</p></div><div className="count-chip">{filteredCards.length.toLocaleString('fa-IR')} از {data.cards.length.toLocaleString('fa-IR')} کارت</div></div>
      <section className="panel filters-panel">
        <div className="search-box search-wide"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جست‌وجو در سؤال و پاسخ..." /></div>
        <label className="filter-field"><span>وضعیت مرور</span><select value={status} onChange={(event) => { const value = event.target.value; if (value === 'all' || value === 'due' || value === 'not-due') setStatus(value); }}><option value="all">همه کارت‌ها</option><option value="due">آماده مرور</option><option value="not-due">هنوز نرسیده</option></select></label>
        <label className="filter-field"><span>مجموعه</span><select value={deckId} onChange={(event) => setDeckId(event.target.value)}><option value="all">همه مجموعه‌ها</option>{data.decks.map((deck) => <option value={deck.id} key={deck.id}>{deck.name}</option>)}</select></label>
        <label className="filter-field"><span>جعبه</span><select value={box} onChange={(event) => setBox(event.target.value)}><option value="all">همه جعبه‌ها</option>{[1, 2, 3, 4, 5].map((number) => <option value={number} key={number}>جعبه {number.toLocaleString('fa-IR')}</option>)}</select></label>
      </section>
      {filteredCards.length === 0 ? <div className="empty-panel"><div className="empty-illustration">⌕</div><h2>{data.cards.length ? 'کارتی با این فیلترها پیدا نشد' : 'هنوز فلش‌کارتی نداری'}</h2><p>{data.cards.length ? 'فیلترها را تغییر بده یا عبارت دیگری جست‌وجو کن.' : 'از بخش مجموعه‌ها یک مجموعه بساز و کارت‌هایت را اضافه کن.'}</p></div> : (
        <div className="panel table-panel"><div className="table-scroll"><table className="data-table"><thead><tr><th>سؤال</th><th>پاسخ</th><th>مجموعه</th><th>جعبه</th><th>وضعیت مرور</th></tr></thead><tbody>
          {filteredCards.map((card) => {
            const deck = data.decks.find((item) => item.id === card.deckId);
            const due = card.nextReviewAt <= now;
            return <tr key={card.id}><td className="question-cell">{card.question}</td><td>{card.answer}</td><td>{deck?.name ?? 'مجموعه حذف‌شده'}</td><td><span className={`box-pill box-pill-${card.box}`}>جعبه {card.box.toLocaleString('fa-IR')}</span></td><td><span className={due ? 'due-text' : 'muted-caption'}>{formatRelativeReview(card.nextReviewAt, now)}</span></td></tr>;
          })}
        </tbody></table></div></div>
      )}
    </div>
  );
}
