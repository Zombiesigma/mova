import { useState } from 'react';
import { SafeImage } from './SafeImage';

interface AdaptiveMediaFrameProps {
  src: string;
  alt: string;
  /** Optional known ratio (width / height) */
  aspectRatio?: number;
  /** Max display ratio clamp for feed harmony while avoiding aggressive cropping */
  maxHeightClass?: string;
  /** If true, always fit entire media inside container with blurred backdrop */
  containAlways?: boolean;
  className?: string;
  onClick?: () => void;
}

/**
 * Renders photos while respecting natural aspect ratio (portrait, landscape, square, panoramic)
 * and filling letterbox margins with a subtle blurred ambient version of the same image.
 */
export function AdaptiveMediaFrame({
  src,
  alt,
  aspectRatio,
  maxHeightClass = 'max-h-[560px]',
  containAlways = false,
  className = '',
  onClick,
}: AdaptiveMediaFrameProps) {
  const [naturalRatio, setNaturalRatio] = useState<number | null>(aspectRatio || null);

  // Clamp frame slightly only for extreme ultra-tall/ultra-wide images while still using object-contain
  const frameRatio = naturalRatio
    ? Math.max(0.65, Math.min(2.1, naturalRatio))
    : undefined;

  const needsBackdrop =
    containAlways || (naturalRatio !== null && (naturalRatio < 0.65 || naturalRatio > 2.1));

  return (
    <div
      onClick={onClick}
      style={frameRatio && !className.includes('h-full') ? { aspectRatio: String(frameRatio) } : undefined}
      className={`relative w-full overflow-hidden bg-light-surface-container-low dark:bg-dark-surface-container flex items-center justify-center ${maxHeightClass} ${className}`}
    >
      {needsBackdrop && (
        <img
          src={src}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-45 scale-110 pointer-events-none select-none"
        />
      )}
      <SafeImage
        src={src}
        alt={alt}
        onLoad={(e) => {
          const img = e.currentTarget as HTMLImageElement;
          if (img.naturalWidth > 0 && img.naturalHeight > 0) {
            setNaturalRatio(img.naturalWidth / img.naturalHeight);
          }
        }}
        className={`relative z-10 w-full h-full ${
          containAlways || needsBackdrop ? 'object-contain' : 'object-cover'
        }`}
      />
    </div>
  );
}
