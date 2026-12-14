import { useRef, useState } from 'react';
import type { AppData, ImportPayload } from '../types';
import { createExportPayload, parseImportPayload } from '../lib/storage';

interface SettingsPageProps {
  data: AppData;
  updateData: (updater: (current: AppData) => AppData) => void;
  onImport: (payload: ImportPayload) => void;
  storageWarning: string | null;
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export function SettingsPage({ data, updateData, onImport, storageWarning, notify }: SettingsPageProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);

  const exportJson = () => {
    const payload = createExportPayload(data.decks, data.cards);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `leitner-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    notify('فایل پشتیبان JSON آماده شد.', 'success');
  };

  const importJson = async (file: File | undefined) => {
    if (!file) return;
    setImporting(true);
    try {
      const raw = await file.text();
      const result = parseImportPayload(raw);
      if (!result.payload) {
        notify(result.error ?? 'فایل قابل خواندن نیست.', 'error');
        return;
      }
      const confirmed = window.confirm(`قرار است ${result.payload.decks.length.toLocaleString('fa-IR')} مجموعه و ${result.payload.cards.length.toLocaleString('fa-IR')} کارت جایگزین اطلاعات فعلی شوند. ادامه می‌دهی؟`);
      if (!confirmed) return;
      onImport(result.payload);
      notify('اطلاعات فایل با موفقیت وارد شد.', 'success');
    } catch {
      notify('خواندن فایل با خطا روبه‌رو شد.', 'error');
    } finally {
      setImporting(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  return (
    <div className="page-stack">
      <div className="page-heading-row"><div><span className="eyebrow">کنترل برنامه</span><h1>تنظیمات</h1><p>واحد فاصله مرور را برای استفاده عادی یا آزمایش تغییر بده.</p></div><div className="settings-mark">⚙</div></div>
      {storageWarning ? <div className="inline-alert alert-warning"><strong>هشدار ذخیره‌سازی</strong><span>{storageWarning}</span></div> : null}
      <section className="panel settings-section"><div className="settings-section-heading"><div className="settings-icon">◷</div><div><h2>فاصله مرور جعبه‌ها</h2><p>در حالت آزمایشی، فاصله‌ها به‌جای روز بر اساس دقیقه محاسبه می‌شوند.</p></div></div><div className="unit-choice-grid"><button type="button" className={`unit-choice ${data.settings.reviewUnit === 'days' ? 'selected' : ''}`} onClick={() => updateData((current) => ({ ...current, settings: { ...current.settings, reviewUnit: 'days' } }))}><span className="choice-radio" /><strong>حالت عادی</strong><small>۱، ۲، ۴، ۸ و ۱۶ روز</small></button><button type="button" className={`unit-choice ${data.settings.reviewUnit === 'minutes' ? 'selected' : ''}`} onClick={() => updateData((current) => ({ ...current, settings: { ...current.settings, reviewUnit: 'minutes' } }))}><span className="choice-radio" /><strong>حالت آزمایشی</strong><small>۱، ۲، ۴، ۸ و ۱۶ دقیقه</small></button></div></section>
      <section className="panel settings-section"><div className="settings-section-heading"><div className="settings-icon icon-lilac">⇄</div><div><h2>پشتیبان‌گیری و انتقال اطلاعات</h2><p>مجموعه‌ها و فلش‌کارت‌ها را به فایل JSON تبدیل کن یا از فایل قبلی برگردان.</p></div></div><div className="backup-actions"><div className="backup-action-copy"><strong>خروجی گرفتن از اطلاعات</strong><small>یک فایل JSON شامل همه مجموعه‌ها و کارت‌ها ساخته می‌شود.</small></div><button className="button button-outline" type="button" onClick={exportJson}>↓ دریافت فایل JSON</button></div><div className="backup-actions"><div className="backup-action-copy"><strong>وارد کردن فایل پشتیبان</strong><small>اطلاعات فعلی جایگزین می‌شوند؛ فایل نامعتبر هیچ تغییری ایجاد نمی‌کند.</small></div><button className="button button-primary" type="button" disabled={importing} onClick={() => fileInput.current?.click()}>{importing ? 'در حال بررسی...' : '↑ انتخاب فایل JSON'}</button><input ref={fileInput} className="visually-hidden" type="file" accept="application/json,.json" onChange={(event) => void importJson(event.target.files?.[0])} /></div></section>
      <section className="panel settings-section"><div className="settings-section-heading"><div className="settings-icon icon-green">⌂</div><div><h2>ذخیره‌سازی و حریم خصوصی</h2><p>اطلاعات روی همین مرورگر ذخیره می‌شوند و به سرور ارسال نمی‌شوند.</p></div></div><div className="privacy-note"><span className="status-indicator" /><div><strong>ذخیره خودکار فعال است</strong><small>با بستن یا تازه‌کردن صفحه، اطلاعات باقی می‌مانند. پاک کردن داده‌های سایت از مرورگر، اطلاعات لایتنر را هم حذف می‌کند؛ برای همین بهتر است گاهی خروجی JSON بگیری.</small></div></div></section>
    </div>
  );
}
