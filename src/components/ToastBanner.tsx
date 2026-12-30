import { Check } from 'lucide-react';

interface ToastBannerProps {
  message: string | null;
}

export function ToastBanner({ message }: ToastBannerProps) {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 inline-flex items-center gap-2 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary px-4 py-2 text-[13px] font-medium shadow-md whitespace-nowrap"
    >
      <Check className="w-4 h-4 text-emerald-400 dark:text-emerald-700 shrink-0" />
      <span>{message}</span>
    </div>
  );
}
