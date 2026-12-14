import { useCallback, useEffect, useState } from 'react';
import type { AppData } from '../types';
import { CORRUPT_BACKUP_KEY, STORAGE_KEY, loadAppData, saveAppData } from './storage';

type Updater = (current: AppData) => AppData;

export function useAppData() {
  const [initialLoad] = useState(() => loadAppData());
  const [data, setData] = useState<AppData>(initialLoad.data);
  const [storageWarning, setStorageWarning] = useState<string | null>(initialLoad.warning);

  useEffect(() => {
    if (!initialLoad.corruptRaw) return;
    try {
      window.localStorage.setItem(CORRUPT_BACKUP_KEY, initialLoad.corruptRaw);
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      setStorageWarning('اطلاعات ذخیره‌شده خراب بود و نسخه پشتیبان آن در مرورگر قابل نگهداری نبود.');
    }
  }, [initialLoad.corruptRaw]);

  useEffect(() => {
    const saved = saveAppData(data);
    if (!saved) {
      setStorageWarning('ذخیره اطلاعات در مرورگر انجام نشد. فضای ذخیره‌سازی یا دسترسی مرورگر را بررسی کن.');
    }
  }, [data]);

  const updateData = useCallback((updater: Updater) => {
    setData((current) => updater(current));
  }, []);

  const replaceData = useCallback((next: AppData) => {
    setData(next);
  }, []);

  return { data, setData, updateData, replaceData, storageWarning, setStorageWarning };
}
