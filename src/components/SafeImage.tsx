import { useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { getInitials, isValidSafeUrl } from '../data/movaData';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  isAvatar?: boolean;
  onClick?: () => void;
  onLoad?: (e: React.SyntheticEvent<HTMLImageElement>) => void;
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackLabel,
  isAvatar = false,
  onClick,
  onLoad,
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src || !isValidSafeUrl(src)) {
    if (isAvatar) {
      return (
        <div
          role="img"
          aria-label={alt}
          onClick={onClick}
          className={`flex items-center justify-center bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-semibold select-none ${className}`}
        >
          <span className="text-[0.8em] leading-none">{getInitials(fallbackLabel || alt)}</span>
        </div>
      );
    }

    return (
      <div
        role="img"
        aria-label={alt}
        onClick={onClick}
        className={`flex flex-col items-center justify-center gap-2 bg-light-surface-container text-light-on-surface-variant dark:bg-dark-surface-container dark:text-dark-on-surface-variant ${className}`}
      >
        <ImageIcon className="w-6 h-6 opacity-60" strokeWidth={1.5} />
        {fallbackLabel && (
          <span className="text-[12px] font-medium px-2 text-center truncate max-w-full">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      onLoad={onLoad}
      onClick={onClick}
      className={className}
    />
  );
}
