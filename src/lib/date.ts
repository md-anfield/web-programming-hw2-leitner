import type { ReviewUnit } from '../types';

export function addReviewInterval(from: number, box: number, unit: ReviewUnit): number {
  const intervals = [1, 2, 4, 8, 16] as const;
  const amount = intervals[box - 1] ?? intervals[0];
  const multiplier = unit === 'days' ? 24 * 60 * 60 * 1000 : 60 * 1000;
  return from + amount * multiplier;
}

export function formatDateTime(timestamp: number): string {
  return new Intl.DateTimeFormat('fa-IR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(timestamp));
}

export function formatRelativeReview(timestamp: number, now = Date.now()): string {
  const diff = timestamp - now;
  if (diff <= 0) return 'آماده مرور';
  const minutes = Math.ceil(diff / 60_000);
  if (minutes < 60) return `${minutes.toLocaleString('fa-IR')} دقیقه دیگر`;
  const hours = Math.ceil(minutes / 60);
  if (hours < 24) return `${hours.toLocaleString('fa-IR')} ساعت دیگر`;
  const days = Math.ceil(hours / 24);
  return `${days.toLocaleString('fa-IR')} روز دیگر`;
}

export function formatDuration(milliseconds: number): string {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toLocaleString('fa-IR', { minimumIntegerDigits: 2 })}:${seconds.toLocaleString('fa-IR', { minimumIntegerDigits: 2 })}`;
}
