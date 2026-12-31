import { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize2,
  RotateCw,
  Loader2,
} from 'lucide-react';

// Global coordinator so only one video plays audibly/actively at a time across the app
let activePlayerId: string | null = null;
const pauseRegistry = new Map<string, () => void>();
let globalMuted = true;

function claimPlayback(id: string) {
  if (activePlayerId && activePlayerId !== id) {
    pauseRegistry.get(activePlayerId)?.();
  }
  activePlayerId = id;
}

interface VideoPlayerProps {
  src: string;
  poster?: string;
  aspectRatio?: number;
  className?: string;
  autoPlayWhenVisible?: boolean;
  loop?: boolean;
  showProgress?: boolean;
  showFullscreen?: boolean;
  /** Optional external mute control */
  mutedOverride?: boolean;
  onMutedChange?: (muted: boolean) => void;
  /** If true, uses object-contain + blurred backdrop to preserve natural aspect ratio */
  adaptiveBackdrop?: boolean;
  onVideoClick?: () => void;
  onTimeSync?: (currentTime: number, duration: number, buffering: boolean, ended: boolean) => void;
  externalPaused?: boolean;
}

let seq = 0;

export function VideoPlayer({
  src,
  poster,
  aspectRatio,
  className = '',
  autoPlayWhenVisible = false,
  loop = true,
  showProgress = true,
  showFullscreen = true,
  mutedOverride,
  onMutedChange,
  adaptiveBackdrop = true,
  onVideoClick,
  onTimeSync,
  externalPaused,
}: VideoPlayerProps) {
  const playerIdRef = useRef(`vid_${++seq}`);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(mutedOverride ?? globalMuted);
  const [buffering, setBuffering] = useState(false);
  const [error, setError] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [naturalRatio, setNaturalRatio] = useState<number | null>(aspectRatio || null);
  const [showControlsBrief, setShowControlsBrief] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const hideTimerRef = useRef<number | null>(null);

  const effectiveMuted = mutedOverride !== undefined ? mutedOverride : muted;

  useEffect(() => {
    const id = playerIdRef.current;
    pauseRegistry.set(id, () => {
      videoRef.current?.pause();
    });
    return () => {
      pauseRegistry.delete(id);
      if (activePlayerId === id) activePlayerId = null;
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
      if (videoRef.current) {
        videoRef.current.pause();
        videoRef.current.removeAttribute('src');
        videoRef.current.load();
      }
    };
  }, []);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = effectiveMuted;
    }
  }, [effectiveMuted]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || externalPaused === undefined) return;
    if (externalPaused) {
      vid.pause();
    } else {
      claimPlayback(playerIdRef.current);
      vid.play().catch(() => {});
    }
  }, [externalPaused]);

  // Auto-pause when scrolled offscreen; optionally auto-play muted when visible
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        const vid = videoRef.current;
        if (!vid) return;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.55) {
          if (autoPlayWhenVisible && !externalPaused) {
            claimPlayback(playerIdRef.current);
            vid.play().catch(() => {});
          }
        } else {
          if (!vid.paused) vid.pause();
        }
      },
      { threshold: [0, 0.25, 0.55, 0.85] }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [autoPlayWhenVisible, externalPaused]);

  const flashControls = () => {
    setShowControlsBrief(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    hideTimerRef.current = window.setTimeout(() => setShowControlsBrief(false), 2000);
  };

  const togglePlay = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      claimPlayback(playerIdRef.current);
      vid.play().catch(() => setError(true));
    } else {
      vid.pause();
    }
    flashControls();
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !effectiveMuted;
    globalMuted = next;
    setMuted(next);
    onMutedChange?.(next);
    if (videoRef.current) videoRef.current.muted = next;
  };

  const handleFullscreen = (e: React.MouseEvent) => {
    e.stopPropagation();
    const target = containerRef.current || videoRef.current;
    if (!target) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (target.requestFullscreen) {
      target.requestFullscreen().catch(() => {});
    }
  };

  const handleRetry = (e: React.MouseEvent) => {
    e.stopPropagation();
    setError(false);
    setBuffering(true);
    setReloadNonce((n) => n + 1);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.stopPropagation();
    const val = Number(e.target.value);
    if (videoRef.current && Number.isFinite(val)) {
      videoRef.current.currentTime = val;
      setCurrentTime(val);
    }
  };

  const resolvedSrc = reloadNonce > 0 ? `${src}${src.includes('?') ? '&' : '?'}r=${reloadNonce}` : src;
  const computedAspect = naturalRatio
    ? Math.max(0.5625, Math.min(1.91, naturalRatio))
    : undefined;
  const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      ref={containerRef}
      style={computedAspect && !className.includes('h-full') ? { aspectRatio: String(computedAspect) } : undefined}
      onClick={(e) => {
        if (onVideoClick) {
          onVideoClick();
        } else {
          togglePlay(e);
        }
      }}
      className={`relative overflow-hidden bg-neutral-950 select-none group ${className}`}
    >
      {/* Subtle blurred ambient backdrop when aspect ratio doesn't fill container */}
      {adaptiveBackdrop && (
        <video
          src={resolvedSrc}
          muted
          playsInline
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-35 scale-110 pointer-events-none"
        />
      )}

      <video
        ref={videoRef}
        src={resolvedSrc}
        poster={poster}
        muted={effectiveMuted}
        loop={loop}
        playsInline
        preload="metadata"
        onLoadedMetadata={(e) => {
          const v = e.currentTarget;
          if (v.videoWidth > 0 && v.videoHeight > 0) {
            setNaturalRatio(v.videoWidth / v.videoHeight);
          }
          if (Number.isFinite(v.duration)) {
            setDuration(v.duration);
          }
          setError(false);
        }}
        onPlay={() => {
          claimPlayback(playerIdRef.current);
          setPlaying(true);
          setError(false);
        }}
        onPause={() => {
          setPlaying(false);
        }}
        onWaiting={() => {
          setBuffering(true);
          onTimeSync?.(currentTime, duration, true, false);
        }}
        onPlaying={() => {
          setBuffering(false);
          onTimeSync?.(currentTime, duration, false, false);
        }}
        onCanPlay={() => setBuffering(false)}
        onTimeUpdate={(e) => {
          const v = e.currentTarget;
          setCurrentTime(v.currentTime);
          if (Number.isFinite(v.duration) && v.duration !== duration) {
            setDuration(v.duration);
          }
          onTimeSync?.(v.currentTime, v.duration || duration, buffering, false);
        }}
        onEnded={() => {
          setPlaying(false);
          onTimeSync?.(duration, duration, false, true);
        }}
        onError={() => {
          setBuffering(false);
          setPlaying(false);
          setError(true);
        }}
        className="relative z-10 w-full h-full object-contain"
      />

      {/* Buffering indicator */}
      {buffering && !error && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/20">
          <Loader2 className="w-8 h-8 text-white animate-spin drop-shadow" />
        </div>
      )}

      {/* Error retry */}
      {error && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-black/75 text-white p-4 text-center">
          <p className="text-[13px] font-medium">Video gagal dimuat.</p>
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white text-black text-[12px] font-semibold"
          >
            <RotateCw className="w-3.5 h-3.5" />
            Muat ulang
          </button>
        </div>
      )}

      {/* Center play/pause badge when paused or briefly toggled */}
      {!error && (!playing || showControlsBrief) && !buffering && (
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? 'Jeda video' : 'Putar video'}
          className="absolute inset-0 z-20 flex items-center justify-center bg-black/15 transition-opacity"
        >
          <span className="w-14 h-14 rounded-full bg-black/55 backdrop-blur text-white flex items-center justify-center shadow-lg">
            {playing ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5 fill-current" />}
          </span>
        </button>
      )}

      {/* Bottom control strip: progress bar left + mute/fullscreen strictly bottom-right */}
      {!error && (
        <div
          className="absolute inset-x-0 bottom-0 z-30 px-3 pb-2.5 pt-8 bg-gradient-to-t from-black/65 via-black/20 to-transparent flex items-center gap-2.5"
          onClick={(e) => e.stopPropagation()}
        >
          {showProgress && duration > 0 ? (
            <div className="flex-1 flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={togglePlay}
                aria-label={playing ? 'Jeda' : 'Putar'}
                className="w-7 h-7 rounded-full flex items-center justify-center text-white hover:bg-white/15 shrink-0"
              >
                {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              </button>
              <div className="relative flex-1 h-4 flex items-center">
                <div className="w-full h-1 rounded-full bg-white/30 overflow-hidden">
                  <div className="h-full bg-white rounded-full" style={{ width: `${pct}%` }} />
                </div>
                <input
                  type="range"
                  min={0}
                  max={duration}
                  step={0.1}
                  value={currentTime}
                  onChange={handleSeek}
                  aria-label="Posisi video"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </div>
              <span className="font-mono text-[10px] text-white/90 tabular-nums shrink-0">
                {Math.floor(currentTime / 60)}:
                {String(Math.floor(currentTime % 60)).padStart(2, '0')}
              </span>
            </div>
          ) : (
            <div className="flex-1" />
          )}

          <div className="flex items-center gap-1.5 shrink-0">
            {showFullscreen && (
              <button
                type="button"
                onClick={handleFullscreen}
                aria-label="Layar penuh"
                className="w-8 h-8 rounded-full bg-black/55 text-white flex items-center justify-center hover:bg-black/75 transition-colors"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={toggleMute}
              aria-label={effectiveMuted ? 'Aktifkan suara' : 'Bisukan suara'}
              className="w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition-colors"
            >
              {effectiveMuted ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
