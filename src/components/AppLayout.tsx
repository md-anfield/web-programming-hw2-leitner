import type { ReactNode } from 'react';
import type { PageKey } from '../types';

interface AppLayoutProps {
  page: PageKey;
  onNavigate: (page: PageKey) => void;
  children: ReactNode;
  activeSession: boolean;
  deckCount: number;
  cardCount: number;
}

const navigation: { key: PageKey; label: string; icon: string }[] = [
  { key: 'dashboard', label: 'نمای کلی', icon: '⌂' },
  { key: 'decks', label: 'مجموعه‌ها', icon: '▤' },
  { key: 'cards', label: 'همه کارت‌ها', icon: '▧' },
  { key: 'study', label: 'مطالعه', icon: '◷' },
  { key: 'quiz', label: 'آزمون نوشتاری', icon: '✎' },
  { key: 'settings', label: 'تنظیمات', icon: '⚙' },
];

export function AppLayout({ page, onNavigate, children, activeSession, deckCount, cardCount }: AppLayoutProps) {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-lockup">
          <div className="brand-mark">ل</div>
          <div>
            <strong>لایتنر</strong>
            <span>مرور هوشمند</span>
          </div>
        </div>
        <div className="sidebar-caption">فضای مطالعه</div>
        <nav className="side-nav" aria-label="منوی اصلی">
          {navigation.map((item) => (
            <button
              key={item.key}
              className={`nav-item ${page === item.key ? 'active' : ''}`}
              type="button"
              onClick={() => onNavigate(item.key)}
            >
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              <span>{item.label}</span>
              {item.key === 'study' && activeSession ? <i className="nav-dot" /> : null}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-stat"><span>مجموعه‌ها</span><strong>{deckCount.toLocaleString('fa-IR')}</strong></div>
          <div className="sidebar-stat"><span>فلش‌کارت‌ها</span><strong>{cardCount.toLocaleString('fa-IR')}</strong></div>
          <div className="sidebar-note">مرورهای کوتاه و منظم، یادگیری ماندگارتر می‌سازند.</div>
        </div>
      </aside>
      <main className="main-area">
        <header className="topbar">
          <div>
            <span className="eyebrow">فضای شخصی یادگیری</span>
            <strong>{navigation.find((item) => item.key === page)?.label ?? 'لایتنر'}</strong>
          </div>
          <div className="topbar-meta"><span className="status-indicator" /> ذخیره‌سازی روی همین دستگاه</div>
        </header>
        <div className="page-content">{children}</div>
      </main>
    </div>
  );
}
