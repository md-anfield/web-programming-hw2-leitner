interface ToastProps {
  message: string;
  tone?: 'success' | 'error' | 'info';
  onClose: () => void;
}

export function Toast({ message, tone = 'info', onClose }: ToastProps) {
  return (
    <div className={`toast toast-${tone}`} role="status">
      <span>{message}</span>
      <button type="button" onClick={onClose} aria-label="بستن پیام">×</button>
    </div>
  );
}
