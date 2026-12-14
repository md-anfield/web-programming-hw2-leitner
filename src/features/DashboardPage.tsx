import type { AppData, PageKey } from '../types';
import { getBoxCounts, getDueCount } from '../lib/leitner';
import { formatRelativeReview } from '../lib/date';

interface DashboardPageProps {
  data: AppData;
  now: number;
  onNavigate: (page: PageKey) => void;
  onStartSession: (deckId: string, timed: boolean) => void;
}

export function DashboardPage({ data, now, onNavigate, onStartSession }: DashboardPageProps) {
  const dueTotal = data.cards.filter((card) => card.nextReviewAt <= now).length;
  const boxCounts = getBoxCounts(data.cards);
  const nextCard = data.cards
    .filter((card) => card.nextReviewAt > now)
    .sort((left, right) => left.nextReviewAt - right.nextReviewAt)[0];

  return (
    <div className="page-stack">
      <section className="hero-panel">
        <div className="hero-copy">
          <span className="hero-kicker">یادگیری با فاصله‌گذاری هوشمند</span>
          <h1>هر روز کمی مرور،<br /><em>یک قدم جلوتر.</em></h1>
          <p>کارت‌ها را بساز، مرورهای به‌موقع را انجام بده و پیشرفتت را در پنج جعبه دنبال کن.</p>
          <div className="hero-actions">
            <button className="button button-primary" type="button" onClick={() => onNavigate('decks')}>ساخت مجموعه جدید <span>←</span></button>
            <button className="button button-ghost" type="button" onClick={() => onNavigate('cards')}>دیدن همه کارت‌ها</button>
          </div>
        </div>
        <div className="hero-illustration" aria-hidden="true">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="floating-card card-back"><span>۰۲</span><i>مرور</i></div>
          <div className="floating-card card-front"><span>۰۱</span><strong>یادگیری</strong><small>قدم به قدم</small></div>
          <div className="hero-spark spark-one">✦</div>
          <div className="hero-spark spark-two">✧</div>
        </div>
      </section>

      <section className="stats-grid">
        <article className="stat-card stat-highlight">
          <div className="stat-icon">◷</div>
          <span>آماده مرور</span>
          <strong>{dueTotal.toLocaleString('fa-IR')}</strong>
          <small>کارت که زمان مرورشان رسیده</small>
        </article>
        <article className="stat-card">
          <div className="stat-icon icon-lilac">▤</div>
          <span>مجموعه‌ها</span>
          <strong>{data.decks.length.toLocaleString('fa-IR')}</strong>
          <small>مجموعه برای درس‌ها و موضوعات</small>
        </article>
        <article className="stat-card">
          <div className="stat-icon icon-peach">▧</div>
          <span>همه فلش‌کارت‌ها</span>
          <strong>{data.cards.length.toLocaleString('fa-IR')}</strong>
          <small>کارت ذخیره‌شده در برنامه</small>
        </article>
        <article className="stat-card">
          <div className="stat-icon icon-green">✦</div>
          <span>جعبه پنجم</span>
          <strong>{boxCounts[5].toLocaleString('fa-IR')}</strong>
          <small>کارت‌هایی که به مرحله آخر رسیده‌اند</small>
        </article>
      </section>

      <div className="content-grid">
        <section className="panel box-overview">
          <div className="section-heading">
            <div><span className="eyebrow">پیشرفت مرور</span><h2>پنج جعبه لایتنر</h2></div>
            <span className="muted-caption">تعداد کارت‌ها</span>
          </div>
          <div className="box-ladder">
            {([1, 2, 3, 4, 5] as const).map((box) => (
              <div className={`box-level box-level-${box}`} key={box}>
                <span className="box-number">{box.toLocaleString('fa-IR')}</span>
                <div className="box-level-copy"><strong>جعبه {box.toLocaleString('fa-IR')}</strong><small>مرور هر {([1, 2, 4, 8, 16] as const)[box - 1].toLocaleString('fa-IR')} {data.settings.reviewUnit === 'days' ? 'روز' : 'دقیقه'}</small></div>
                <strong className="box-count">{boxCounts[box].toLocaleString('fa-IR')}</strong>
                <div className="box-track"><span style={{ width: `${data.cards.length ? (boxCounts[box] / data.cards.length) * 100 : 0}%` }} /></div>
              </div>
            ))}
          </div>
        </section>

        <section className="panel quick-panel">
          <div className="section-heading"><div><span className="eyebrow">شروع سریع</span><h2>ادامه مسیر</h2></div><span className="quick-icon">↗</span></div>
          {data.activeSession ? (
            <div className="quick-empty"><div className="quick-emoji">📖</div><strong>یک جلسه نیمه‌تمام داری</strong><p>برای ادامه، وارد صفحه مطالعه شو.</p><button className="button button-primary button-full" type="button" onClick={() => onNavigate('study')}>ادامه جلسه</button></div>
          ) : data.decks.length === 0 ? (
            <div className="quick-empty"><div className="quick-emoji">✎</div><strong>هنوز مجموعه‌ای نساختی</strong><p>اولین مجموعه‌ات را بساز و کارت‌ها را اضافه کن.</p><button className="button button-primary button-full" type="button" onClick={() => onNavigate('decks')}>ساخت اولین مجموعه</button></div>
          ) : (
            <div className="quick-deck-list">
              {data.decks.slice(0, 3).map((deck) => {
                const due = getDueCount(data.cards, deck.id, now);
                return <div className="quick-deck" key={deck.id}><div className="deck-avatar">{deck.name.slice(0, 1)}</div><div className="quick-deck-copy"><strong>{deck.name}</strong><small>{due.toLocaleString('fa-IR')} کارت آماده مرور</small></div><button className="small-action" type="button" disabled={due === 0} onClick={() => onStartSession(deck.id, false)}>شروع</button></div>;
              })}
              <button className="text-button" type="button" onClick={() => onNavigate('decks')}>مشاهده همه مجموعه‌ها ←</button>
            </div>
          )}
        </section>
      </div>

      <section className="panel next-review-panel">
        <div className="next-review-icon">⌁</div>
        <div><span className="eyebrow">مرور بعدی</span><strong>{nextCard ? formatRelativeReview(nextCard.nextReviewAt, now) : 'فعلاً مروری در صف نیست'}</strong><p>{nextCard ? `کارت «${nextCard.question.slice(0, 58)}${nextCard.question.length > 58 ? '…' : ''}» در صف مرور قرار دارد.` : 'وقتی کارت‌ها را مرور کنی، زمان مرور بعدی اینجا نمایش داده می‌شود.'}</p></div>
        <button className="button button-outline" type="button" onClick={() => onNavigate('study')}>رفتن به مطالعه</button>
      </section>
    </div>
  );
}
