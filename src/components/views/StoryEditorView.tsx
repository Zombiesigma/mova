import { useEffect, useRef, useState } from 'react';
import {
  X,
  Upload,
  Camera,
  Type,
  Smile,
  Pencil,
  Eraser,
  Undo2,
  Redo2,
  Trash2,
  Layers,
  AtSign,
  MapPin,
  Link2,
  Music2,
  BarChart2,
  HelpCircle,
  CheckSquare,
  Sliders,
  Timer,
  Loader2,
  Star,
  Plus,
} from 'lucide-react';
import type {
  AudienceKey,
  MediaAssetRef,
  StoryDrawingStroke,
  StoryOverlay,
  StoryOverlayType,
  UserProfile,
} from '../../types/mova';
import { uploadMedia } from '../../lib/mediaService';
import { StoryOverlayCanvas } from '../StoryOverlayCanvas';

const GRADIENT_PRESETS = [
  'linear-gradient(135deg, #1B1D1B 0%, #3A3D38 100%)',
  'linear-gradient(135deg, #B22A1A 0%, #5B1912 100%)',
  'linear-gradient(135deg, #27322A 0%, #0F1713 100%)',
  'linear-gradient(135deg, #7C5C3D 0%, #2C2117 100%)',
  'linear-gradient(135deg, #2B3A4A 0%, #111820 100%)',
];

const QUICK_EMOJIS = ['✨', '🔥', '❤️', '😍', '😂', '👏', '🌙', '☕', '📸', '🎶', '🌿', '💫'];
const DRAW_COLORS = ['#FFFFFF', '#1B1D1B', '#B22A1A', '#F59E0B', '#10B981', '#3B82F6', '#EC4899'];

export interface StoryPublishDraft {
  mediaAsset?: MediaAssetRef;
  mediaKind: 'image' | 'video' | 'text';
  backgroundStyle?: string;
  aspectRatio?: number;
  width?: number;
  height?: number;
  durationSec?: number;
  caption?: string;
  location?: string;
  audioLabel?: string;
  audience: AudienceKey;
  allowReshare: boolean;
  allowReplies: boolean;
  overlays: StoryOverlay[];
  drawings: StoryDrawingStroke[];
  mentions: string[];
}

interface StoryEditorViewProps {
  currentUser: UserProfile;
  users: UserProfile[];
  onPublish: (draft: StoryPublishDraft) => Promise<void>;
  onCancel: () => void;
  onToast: (msg: string) => void;
}

interface EditorSnapshot {
  overlays: StoryOverlay[];
  drawings: StoryDrawingStroke[];
}

export function StoryEditorView({
  users,
  onPublish,
  onCancel,
  onToast,
}: StoryEditorViewProps) {
  const [queue, setQueue] = useState<File[]>([]);
  const [queueIdx, setQueueIdx] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mediaKind, setMediaKind] = useState<'image' | 'video' | 'text'>('text');
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number; dur?: number } | null>(null);
  const [bgIndex, setBgIndex] = useState(0);

  const [overlays, setOverlays] = useState<StoryOverlay[]>([]);
  const [drawings, setDrawings] = useState<StoryDrawingStroke[]>([]);
  const [history, setHistory] = useState<EditorSnapshot[]>([]);
  const [future, setFuture] = useState<EditorSnapshot[]>([]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [toolPanel, setToolPanel] = useState<
    'none' | 'text' | 'sticker' | 'draw' | 'layers' | 'privacy'
  >('none');

  // Drawing state
  const [drawMode, setDrawMode] = useState<'pen' | 'eraser'>('pen');
  const [drawColor, setDrawColor] = useState('#FFFFFF');
  const [drawWidth, setDrawWidth] = useState(0.9);
  const drawingRef = useRef<StoryDrawingStroke | null>(null);

  // Publishing & upload state
  const [audience, setAudience] = useState<AudienceKey>('public');
  const [allowReshare, setAllowReshare] = useState(true);
  const [allowReplies, setAllowReplies] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Camera capture
  const [cameraActive, setCameraActive] = useState(false);
  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  // Create quick sticker modals
  const [stickerForm, setStickerForm] = useState<StoryOverlayType | null>(null);
  const [formA, setFormA] = useState('');
  const [formB, setFormB] = useState('');
  const [formC, setFormC] = useState('');

  const activeFile = queue[queueIdx] || null;

  useEffect(() => {
    if (!activeFile) {
      setPreviewUrl(null);
      setMediaKind('text');
      setNaturalSize(null);
      return;
    }
    const url = URL.createObjectURL(activeFile);
    setPreviewUrl(url);
    setMediaKind(activeFile.type.startsWith('video/') ? 'video' : 'image');
    return () => URL.revokeObjectURL(url);
  }, [activeFile]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      cameraStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const pushHistory = (nextOverlays: StoryOverlay[], nextDrawings: StoryDrawingStroke[]) => {
    setHistory((h) => [...h.slice(-24), { overlays, drawings }]);
    setFuture([]);
    setOverlays(nextOverlays);
    setDrawings(nextDrawings);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setFuture((f) => [{ overlays, drawings }, ...f.slice(0, 24)]);
    setHistory((h) => h.slice(0, -1));
    setOverlays(prev.overlays);
    setDrawings(prev.drawings);
  };

  const handleRedo = () => {
    if (future.length === 0) return;
    const next = future[0];
    setHistory((h) => [...h, { overlays, drawings }]);
    setFuture((f) => f.slice(1));
    setOverlays(next.overlays);
    setDrawings(next.drawings);
  };

  const handleFilesSelected = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const valid = Array.from(files).filter(
      (f) => f.type.startsWith('image/') || f.type.startsWith('video/')
    );
    if (valid.length === 0) {
      onToast('Pilih file foto atau video yang didukung.');
      return;
    }
    setQueue((prev) => [...prev, ...valid]);
    setError(null);
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user' },
        audio: false,
      });
      cameraStreamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (cameraVideoRef.current) cameraVideoRef.current.srcObject = stream;
      }, 60);
    } catch {
      onToast('Kamera tidak tersedia atau izin ditolak.');
    }
  };

  const stopCamera = () => {
    cameraStreamRef.current?.getTracks().forEach((t) => t.stop());
    cameraStreamRef.current = null;
    setCameraActive(false);
  };

  const capturePhoto = () => {
    const v = cameraVideoRef.current;
    if (!v || !v.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(v, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `camera_${Date.now()}.jpg`, { type: 'image/jpeg' });
        setQueue((prev) => [...prev, file]);
        setQueueIdx(queue.length);
        stopCamera();
      },
      'image/jpeg',
      0.92
    );
  };

  const addOverlay = (ov: Omit<StoryOverlay, 'id' | 'layer'>) => {
    const next: StoryOverlay = {
      ...ov,
      id: `ov_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      layer: overlays.length + 1,
    };
    pushHistory([...overlays, next], drawings);
    setSelectedId(next.id);
  };

  const selectedOverlay = overlays.find((o) => o.id === selectedId) || null;

  const updateSelected = (patch: Partial<StoryOverlay>) => {
    if (!selectedId) return;
    setOverlays((prev) => prev.map((o) => (o.id === selectedId ? { ...o, ...patch } : o)));
  };

  const deleteSelected = () => {
    if (!selectedId) return;
    pushHistory(
      overlays.filter((o) => o.id !== selectedId),
      drawings
    );
    setSelectedId(null);
  };

  // Freehand drawing pointer handlers
  const handleStagePointerDown = (e: React.PointerEvent) => {
    if (toolPanel !== 'draw' || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    const stroke: StoryDrawingStroke = {
      id: `dr_${Date.now()}`,
      color: drawColor,
      width: drawMode === 'eraser' ? drawWidth * 3 : drawWidth,
      mode: drawMode,
      points: [{ x, y }],
    };
    drawingRef.current = stroke;
    setDrawings((prev) => [...prev, stroke]);
  };

  const handleStagePointerMove = (e: React.PointerEvent) => {
    if (toolPanel !== 'draw' || !drawingRef.current || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    const activeId = drawingRef.current.id;
    drawingRef.current = {
      ...drawingRef.current,
      points: [...drawingRef.current.points, { x, y }],
    };
    setDrawings((prev) =>
      prev.map((d) => (d.id === activeId ? drawingRef.current! : d))
    );
  };

  const handleStagePointerUp = () => {
    if (drawingRef.current) {
      setHistory((h) => [...h.slice(-24), { overlays, drawings: drawings.slice(0, -1) }]);
      setFuture([]);
      drawingRef.current = null;
    }
  };

  const handlePublish = async () => {
    if (uploading) return;
    setError(null);
    if (mediaKind === 'text' && overlays.length === 0) {
      setError('Tambahkan teks atau pilih foto/video terlebih dahulu.');
      return;
    }

    setUploading(true);
    setProgress(activeFile ? 5 : 50);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      let mediaAsset: MediaAssetRef | undefined;
      if (activeFile) {
        mediaAsset = await uploadMedia(activeFile, 'stories', activeFile.name, {
          onProgress: (p) => setProgress(p),
          signal: controller.signal,
          width: naturalSize?.w,
          height: naturalSize?.h,
          durationSec: naturalSize?.dur,
        });
      }

      const mentions = overlays
        .filter((o) => o.type === 'mention' && o.handle)
        .map((o) => (o.handle || '').replace(/^@+/, '').toLowerCase());
      const locationOv = overlays.find((o) => o.type === 'location');
      const musicOv = overlays.find((o) => o.type === 'music');
      const textOv = overlays.find((o) => o.type === 'text');

      const ratio = naturalSize?.w && naturalSize?.h ? naturalSize.w / naturalSize.h : undefined;

      await onPublish({
        mediaAsset,
        mediaKind,
        backgroundStyle: GRADIENT_PRESETS[bgIndex],
        aspectRatio: ratio,
        width: naturalSize?.w,
        height: naturalSize?.h,
        durationSec: naturalSize?.dur,
        caption: textOv?.text || undefined,
        location: locationOv?.locationName || undefined,
        audioLabel: musicOv?.musicTitle
          ? `${musicOv.musicTitle}${musicOv.musicArtist ? ` · ${musicOv.musicArtist}` : ''}`
          : undefined,
        audience,
        allowReshare,
        allowReplies,
        overlays,
        drawings,
        mentions: Array.from(new Set(mentions)),
      });

      // If more slides in multi-media queue, advance to next
      if (queue.length > 1 && queueIdx < queue.length - 1) {
        setQueueIdx((i) => i + 1);
        setOverlays([]);
        setDrawings([]);
        setHistory([]);
        setFuture([]);
        setSelectedId(null);
        setProgress(0);
        onToast(`Slide ${queueIdx + 1} diterbitkan. Lanjutkan slide berikutnya.`);
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        onToast('Unggahan dibatalkan.');
      } else {
        setError(err instanceof Error ? err.message : 'Gagal menerbitkan Story.');
      }
    } finally {
      setUploading(false);
      abortRef.current = null;
    }
  };

  const openStickerModal = (type: StoryOverlayType) => {
    setStickerForm(type);
    setFormA('');
    setFormB('');
    setFormC('');
  };

  const submitStickerForm = () => {
    if (!stickerForm) return;
    if (stickerForm === 'mention' && formA.trim()) {
      const clean = formA.trim().replace(/^@+/, '');
      const matched = users.find((u) => u.handle.toLowerCase() === clean.toLowerCase());
      addOverlay({
        type: 'mention',
        xPct: 50,
        yPct: 45,
        scale: 1,
        rotation: 0,
        handle: clean,
        mentionedUid: matched?.uid,
      });
    } else if (stickerForm === 'location' && formA.trim()) {
      addOverlay({
        type: 'location',
        xPct: 50,
        yPct: 24,
        scale: 1,
        rotation: 0,
        locationName: formA.trim(),
      });
    } else if (stickerForm === 'link' && formA.trim()) {
      addOverlay({
        type: 'link',
        xPct: 50,
        yPct: 68,
        scale: 1,
        rotation: 0,
        url: formA.trim(),
        linkLabel: formB.trim() || formA.trim(),
      });
    } else if (stickerForm === 'music' && formA.trim()) {
      addOverlay({
        type: 'music',
        xPct: 50,
        yPct: 22,
        scale: 1,
        rotation: 0,
        musicTitle: formA.trim(),
        musicArtist: formB.trim() || undefined,
      });
    } else if (stickerForm === 'poll' && formA.trim()) {
      addOverlay({
        type: 'poll',
        xPct: 50,
        yPct: 50,
        scale: 1,
        rotation: 0,
        pollQuestion: formA.trim(),
        pollOptions: [
          { id: 'a', label: formB.trim() || 'Ya' },
          { id: 'b', label: formC.trim() || 'Tidak' },
        ],
      });
    } else if (stickerForm === 'question' && formA.trim()) {
      addOverlay({
        type: 'question',
        xPct: 50,
        yPct: 52,
        scale: 1,
        rotation: 0,
        questionPrompt: formA.trim(),
      });
    } else if (stickerForm === 'quiz' && formA.trim()) {
      addOverlay({
        type: 'quiz',
        xPct: 50,
        yPct: 50,
        scale: 1,
        rotation: 0,
        quizQuestion: formA.trim(),
        quizOptions: [
          { id: 'a', label: formB.trim() || 'Opsi A' },
          { id: 'b', label: formC.trim() || 'Opsi B' },
        ],
        quizCorrectId: 'a',
      });
    } else if (stickerForm === 'slider' && formA.trim()) {
      addOverlay({
        type: 'slider',
        xPct: 50,
        yPct: 58,
        scale: 1,
        rotation: 0,
        sliderPrompt: formA.trim(),
        sliderEmoji: formB.trim() || '🔥',
      });
    } else if (stickerForm === 'countdown' && formA.trim()) {
      const targetMs = formB ? new Date(formB).getTime() : Date.now() + 24 * 60 * 60 * 1000;
      addOverlay({
        type: 'countdown',
        xPct: 50,
        yPct: 48,
        scale: 1,
        rotation: 0,
        countdownTitle: formA.trim(),
        countdownTargetAt: Number.isFinite(targetMs) ? targetMs : Date.now() + 24 * 60 * 60 * 1000,
      });
    }
    setStickerForm(null);
    setToolPanel('none');
  };

  const ratio = naturalSize?.w && naturalSize?.h ? naturalSize.w / naturalSize.h : null;

  return (
    <section className="fixed inset-0 z-50 bg-[#0D0F0D] text-white flex flex-col overflow-hidden">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*"
        multiple
        className="hidden"
        onChange={(e) => {
          handleFilesSelected(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Top editor toolbar */}
      <header className="relative z-30 flex items-center justify-between px-4 py-3 bg-black/50 backdrop-blur-sm border-b border-white/10">
        <button
          type="button"
          onClick={onCancel}
          aria-label="Tutup editor Story"
          className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0}
            aria-label="Undo"
            className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center disabled:opacity-35 hover:bg-white/20"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={future.length === 0}
            aria-label="Redo"
            className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center disabled:opacity-35 hover:bg-white/20"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setToolPanel(toolPanel === 'layers' ? 'none' : 'layers')}
            aria-label="Layer"
            className={`w-9 h-9 rounded-full flex items-center justify-center ${
              toolPanel === 'layers' ? 'bg-light-secondary' : 'bg-white/10 hover:bg-white/20'
            }`}
          >
            <Layers className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              addOverlay({
                type: 'text',
                xPct: 50,
                yPct: 48,
                scale: 1,
                rotation: 0,
                text: 'Tulis sesuatu...',
                fontFamily: 'serif',
                fontSize: 28,
                textColor: '#FFFFFF',
                bgColor: 'transparent',
                textAlign: 'center',
              });
              setToolPanel('text');
            }}
            aria-label="Tambah teks"
            className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20"
          >
            <Type className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setToolPanel(toolPanel === 'sticker' ? 'none' : 'sticker')}
            aria-label="Stiker"
            className={`w-9 h-9 rounded-full flex items-center justify-center ${
              toolPanel === 'sticker' ? 'bg-light-secondary' : 'bg-white/10 hover:bg-white/20'
            }`}
          >
            <Smile className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setToolPanel(toolPanel === 'draw' ? 'none' : 'draw')}
            aria-label="Gambar"
            className={`w-9 h-9 rounded-full flex items-center justify-center ${
              toolPanel === 'draw' ? 'bg-light-secondary' : 'bg-white/10 hover:bg-white/20'
            }`}
          >
            <Pencil className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main adaptive canvas stage */}
      <div className="relative flex-1 flex items-center justify-center overflow-hidden bg-[#0D0F0D] p-2 sm:p-4">
        {cameraActive ? (
          <div className="relative w-full max-w-md h-full max-h-[82vh] rounded-3xl overflow-hidden bg-black flex flex-col items-center justify-center">
            <video ref={cameraVideoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
            <div className="absolute bottom-6 flex items-center gap-4">
              <button
                type="button"
                onClick={stopCamera}
                className="px-4 py-2 rounded-full bg-black/60 text-white text-[13px] font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={capturePhoto}
                className="w-16 h-16 rounded-full border-4 border-white bg-white/30 hover:bg-white/50"
                aria-label="Ambil foto"
              />
            </div>
          </div>
        ) : (
          <div
            ref={stageRef}
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerUp}
            onClick={() => {
              if (toolPanel !== 'draw') setSelectedId(null);
            }}
            style={
              mediaKind === 'text'
                ? { background: GRADIENT_PRESETS[bgIndex] }
                : undefined
            }
            className={`relative w-full max-w-[440px] h-full max-h-[80vh] rounded-3xl overflow-hidden shadow-2xl border border-white/10 flex items-center justify-center ${
              toolPanel === 'draw' ? 'cursor-crosshair touch-none' : ''
            }`}
          >
            {/* Adaptive blurred ambient backdrop for any media ratio */}
            {previewUrl && mediaKind === 'image' && (
              <>
                <img
                  src={previewUrl}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-45 scale-110 pointer-events-none"
                />
                <img
                  src={previewUrl}
                  alt="Pratinjau Story"
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
                  }}
                  className="relative z-10 w-full h-full object-contain pointer-events-none"
                />
              </>
            )}

            {previewUrl && mediaKind === 'video' && (
              <>
                <video
                  src={previewUrl}
                  muted
                  playsInline
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-40 scale-110 pointer-events-none"
                />
                <video
                  src={previewUrl}
                  autoPlay
                  loop
                  muted
                  playsInline
                  onLoadedMetadata={(e) => {
                    const v = e.currentTarget;
                    setNaturalSize({
                      w: v.videoWidth,
                      h: v.videoHeight,
                      dur: Number.isFinite(v.duration) ? v.duration : undefined,
                    });
                  }}
                  className="relative z-10 w-full h-full object-contain pointer-events-none"
                />
              </>
            )}

            {/* Empty hint when in text mode with no overlays */}
            {mediaKind === 'text' && overlays.length === 0 && (
              <div className="relative z-10 text-center px-6 space-y-4 pointer-events-auto">
                <p className="font-display text-[32px] leading-tight text-white/95">
                  Bagikan momen atau ide Anda
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-[#1B1D1B] text-[13px] font-semibold"
                  >
                    <Upload className="w-4 h-4" /> Pilih Media
                  </button>
                  <button
                    type="button"
                    onClick={() => void startCamera()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/15 border border-white/25 text-white text-[13px] font-semibold"
                  >
                    <Camera className="w-4 h-4" /> Kamera
                  </button>
                </div>
                <p className="text-[11px] text-white/70">
                  Atau ketuk ikon T di atas untuk Story teks saja
                </p>
              </div>
            )}

            {/* Ratio pill indicator (editorial, non-technical) */}
            {ratio && (
              <span className="absolute top-3 left-3 z-30 rounded-full bg-black/55 px-2.5 py-0.5 font-mono text-[10px] text-white/85 pointer-events-none">
                {ratio < 0.9 ? 'Potret' : ratio > 1.15 ? 'Lanskap' : 'Persegi'}
              </span>
            )}

            {/* Overlays & Drawing */}
            <StoryOverlayCanvas
              overlays={overlays}
              drawings={drawings}
              selectedId={selectedId}
              onSelectOverlay={(id) => {
                setSelectedId(id);
                const target = overlays.find((o) => o.id === id);
                if (target?.type === 'text') setToolPanel('text');
              }}
              onMoveOverlay={
                toolPanel === 'draw'
                  ? undefined
                  : (id, xPct, yPct) =>
                      setOverlays((prev) =>
                        prev.map((o) => (o.id === id ? { ...o, xPct, yPct } : o))
                      )
              }
            />
          </div>
        )}
      </div>

      {/* Contextual tool drawer */}
      {toolPanel === 'text' && selectedOverlay?.type === 'text' && (
        <div className="relative z-30 bg-[#181A18] border-t border-white/10 p-3.5 space-y-3">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={selectedOverlay.text || ''}
              onChange={(e) => updateSelected({ text: e.target.value })}
              className="flex-1 rounded-full bg-white/10 px-4 py-2 text-[13px] text-white focus:outline-none"
              placeholder="Ketik teks Story..."
            />
            <button
              type="button"
              onClick={deleteSelected}
              aria-label="Hapus elemen"
              className="w-9 h-9 rounded-full bg-red-600/80 flex items-center justify-center"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(['sans', 'serif', 'mono'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => updateSelected({ fontFamily: f })}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold ${
                  selectedOverlay.fontFamily === f ? 'bg-white text-black' : 'bg-white/10'
                }`}
              >
                {f === 'serif' ? 'Editorial' : f === 'mono' ? 'Mono' : 'Modern'}
              </button>
            ))}
            <button
              type="button"
              onClick={() =>
                updateSelected({
                  bgColor:
                    selectedOverlay.bgColor && selectedOverlay.bgColor !== 'transparent'
                      ? 'transparent'
                      : 'rgba(27,29,27,0.82)',
                })
              }
              className="px-3 py-1 rounded-full text-[11px] bg-white/10"
            >
              Latar Teks
            </button>
            <div className="flex items-center gap-1 ml-auto">
              {DRAW_COLORS.slice(0, 6).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => updateSelected({ textColor: c })}
                  style={{ backgroundColor: c }}
                  className={`w-6 h-6 rounded-full border ${
                    selectedOverlay.textColor === c ? 'border-white scale-110' : 'border-white/25'
                  }`}
                />
              ))}
            </div>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-mono text-white/75">
            <label className="flex items-center gap-2 flex-1">
              <span>Ukuran</span>
              <input
                type="range"
                min={14}
                max={48}
                value={selectedOverlay.fontSize || 24}
                onChange={(e) => updateSelected({ fontSize: Number(e.target.value) })}
                className="flex-1 accent-white"
              />
            </label>
            <label className="flex items-center gap-2 flex-1">
              <span>Rotasi</span>
              <input
                type="range"
                min={-45}
                max={45}
                value={selectedOverlay.rotation || 0}
                onChange={(e) => updateSelected({ rotation: Number(e.target.value) })}
                className="flex-1 accent-white"
              />
            </label>
          </div>
        </div>
      )}

      {toolPanel === 'sticker' && (
        <div className="relative z-30 bg-[#181A18] border-t border-white/10 p-4 space-y-3 max-h-[38vh] overflow-y-auto">
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {(
              [
                ['mention', 'Mention', AtSign],
                ['location', 'Lokasi', MapPin],
                ['link', 'Tautan', Link2],
                ['music', 'Musik', Music2],
                ['poll', 'Polling', BarChart2],
                ['question', 'Pertanyaan', HelpCircle],
                ['quiz', 'Kuis', CheckSquare],
                ['slider', 'Slider', Sliders],
                ['countdown', 'Countdown', Timer],
              ] as [StoryOverlayType, string, typeof AtSign][]
            ).map(([type, label, Icon]) => (
              <button
                key={type}
                type="button"
                onClick={() => openStickerModal(type)}
                className="flex flex-col items-center gap-1.5 rounded-2xl bg-white/10 hover:bg-white/20 p-3 text-[11px] font-semibold"
              >
                <Icon className="w-5 h-5" />
                <span>{label}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {QUICK_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => {
                  addOverlay({ type: 'emoji', xPct: 50, yPct: 50, scale: 1, rotation: 0, text: em, fontSize: 48 });
                  setToolPanel('none');
                }}
                className="text-[28px] p-1.5 rounded-xl hover:bg-white/10 shrink-0"
              >
                {em}
              </button>
            ))}
          </div>
        </div>
      )}

      {toolPanel === 'draw' && (
        <div className="relative z-30 bg-[#181A18] border-t border-white/10 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDrawMode('pen')}
              className={`px-3 py-1.5 rounded-full text-[12px] font-semibold inline-flex items-center gap-1 ${
                drawMode === 'pen' ? 'bg-white text-black' : 'bg-white/10'
              }`}
            >
              <Pencil className="w-3.5 h-3.5" /> Pena
            </button>
            <button
              type="button"
              onClick={() => setDrawMode('eraser')}
              className={`px-3 py-1.5 rounded-full text-[12px] font-semibold inline-flex items-center gap-1 ${
                drawMode === 'eraser' ? 'bg-white text-black' : 'bg-white/10'
              }`}
            >
              <Eraser className="w-3.5 h-3.5" /> Hapus
            </button>
            <input
              type="range"
              min={0.4}
              max={2.4}
              step={0.1}
              value={drawWidth}
              onChange={(e) => setDrawWidth(Number(e.target.value))}
              className="w-20 accent-white"
            />
          </div>
          <div className="flex items-center gap-1.5">
            {DRAW_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setDrawColor(c)}
                style={{ backgroundColor: c }}
                className={`w-6 h-6 rounded-full border ${
                  drawColor === c ? 'border-white scale-115' : 'border-white/30'
                }`}
              />
            ))}
          </div>
        </div>
      )}

      {toolPanel === 'layers' && (
        <div className="relative z-30 bg-[#181A18] border-t border-white/10 p-4 space-y-2 max-h-[30vh] overflow-y-auto">
          <div className="flex items-center justify-between text-[12px] font-semibold">
            <span>Layer Elemen ({overlays.length})</span>
            {drawings.length > 0 && (
              <button
                type="button"
                onClick={() => pushHistory(overlays, [])}
                className="text-red-400 text-[11px]"
              >
                Bersihkan coretan
              </button>
            )}
          </div>
          {overlays.length === 0 ? (
            <p className="text-[12px] text-white/60">Belum ada teks atau stiker ditambahkan.</p>
          ) : (
            overlays.map((ov) => (
              <div
                key={ov.id}
                onClick={() => setSelectedId(ov.id)}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-[12px] cursor-pointer ${
                  selectedId === ov.id ? 'bg-white/20' : 'bg-white/5'
                }`}
              >
                <span className="truncate capitalize">
                  {ov.type}: {ov.text || ov.handle || ov.locationName || ov.pollQuestion || ov.questionPrompt || ov.quizQuestion || ov.musicTitle || ov.url || ''}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    pushHistory(
                      overlays.filter((item) => item.id !== ov.id),
                      drawings
                    );
                  }}
                  className="text-red-400 p-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {toolPanel === 'privacy' && (
        <div className="relative z-30 bg-[#181A18] border-t border-white/10 p-4 space-y-3 text-[13px]">
          <div className="flex items-center justify-between gap-3">
            <span>Bagikan ulang ke Story orang lain</span>
            <input
              type="checkbox"
              checked={allowReshare}
              onChange={(e) => setAllowReshare(e.target.checked)}
              className="accent-light-secondary w-4 h-4"
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <span>Izinkan balasan pesan</span>
            <input
              type="checkbox"
              checked={allowReplies}
              onChange={(e) => setAllowReplies(e.target.checked)}
              className="accent-light-secondary w-4 h-4"
            />
          </div>
        </div>
      )}

      {/* Upload progress & errors */}
      {error && (
        <div className="relative z-30 px-4 py-2 bg-red-900/70 text-red-100 text-[12px] text-center">
          {error}
        </div>
      )}
      {uploading && (
        <div className="relative z-30 px-4 py-2 bg-black/80 border-t border-white/10 flex items-center gap-3 text-[12px]">
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          <div className="flex-1 h-1.5 rounded-full bg-white/20 overflow-hidden">
            <div className="h-full bg-dark-primary transition-all" style={{ width: `${progress}%` }} />
          </div>
          <span className="font-mono tabular-nums">{progress}%</span>
          <button
            type="button"
            onClick={() => abortRef.current?.abort()}
            className="text-[11px] font-semibold text-red-300"
          >
            Batal
          </button>
        </div>
      )}

      {/* Bottom bar: media controls, audience, publish */}
      <footer className="relative z-30 px-4 py-3 bg-black/75 backdrop-blur border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Tambah media"
            className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => void startCamera()}
            aria-label="Kamera"
            className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20"
          >
            <Camera className="w-4 h-4" />
          </button>
          {mediaKind === 'text' && (
            <button
              type="button"
              onClick={() => setBgIndex((i) => (i + 1) % GRADIENT_PRESETS.length)}
              className="px-3 h-9 rounded-full bg-white/10 text-[11px] font-semibold"
            >
              Latar
            </button>
          )}
          <button
            type="button"
            onClick={() => setToolPanel(toolPanel === 'privacy' ? 'none' : 'privacy')}
            className="px-3 h-9 rounded-full bg-white/10 text-[11px] font-semibold"
          >
            Opsi
          </button>
        </div>

        {/* Multi-media queue dots */}
        {queue.length > 1 && (
          <div className="flex items-center gap-1">
            {queue.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setQueueIdx(idx)}
                className={`w-2.5 h-2.5 rounded-full ${
                  idx === queueIdx ? 'bg-white' : 'bg-white/30'
                }`}
              />
            ))}
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setAudience((a) => (a === 'close_friends' ? 'public' : 'close_friends'))
            }
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-[12px] font-semibold ${
              audience === 'close_friends'
                ? 'bg-emerald-600 text-white'
                : 'bg-white/15 text-white'
            }`}
          >
            <Star className="w-3.5 h-3.5 fill-current" />
            <span>{audience === 'close_friends' ? 'Teman Dekat' : 'Publik'}</span>
          </button>

          <button
            type="button"
            disabled={uploading}
            onClick={() => void handlePublish()}
            className="px-5 py-2 rounded-full bg-white text-[#1B1D1B] text-[13px] font-bold hover:bg-white/90 disabled:opacity-50"
          >
            {uploading ? 'Mengunggah...' : 'Bagikan'}
          </button>
        </div>
      </footer>

      {/* Sticker creation mini modal */}
      {stickerForm && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setStickerForm(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-[#1F221F] border border-white/15 p-5 space-y-3 text-white"
          >
            <h3 className="font-display text-[24px] leading-none capitalize">
              Stiker {stickerForm}
            </h3>
            <input
              type="text"
              value={formA}
              onChange={(e) => setFormA(e.target.value)}
              placeholder={
                stickerForm === 'mention'
                  ? '@username'
                  : stickerForm === 'location'
                    ? 'Nama lokasi...'
                    : stickerForm === 'link'
                      ? 'https://...'
                      : stickerForm === 'music'
                        ? 'Judul lagu...'
                        : stickerForm === 'countdown'
                          ? 'Judul acara...'
                          : 'Tulis pertanyaan...'
              }
              className="w-full rounded-full bg-white/10 px-4 py-2 text-[13px] text-white focus:outline-none"
            />
            {(stickerForm === 'link' ||
              stickerForm === 'music' ||
              stickerForm === 'poll' ||
              stickerForm === 'quiz' ||
              stickerForm === 'slider' ||
              stickerForm === 'countdown') && (
              <input
                type={stickerForm === 'countdown' ? 'datetime-local' : 'text'}
                value={formB}
                onChange={(e) => setFormB(e.target.value)}
                placeholder={
                  stickerForm === 'link'
                    ? 'Label tautan (opsional)'
                    : stickerForm === 'music'
                      ? 'Artis (opsional)'
                      : stickerForm === 'slider'
                        ? 'Emoji (default 🔥)'
                        : stickerForm === 'quiz'
                          ? 'Opsi A (Jawaban benar)'
                          : 'Opsi A'
                }
                className="w-full rounded-full bg-white/10 px-4 py-2 text-[13px] text-white focus:outline-none"
              />
            )}
            {(stickerForm === 'poll' || stickerForm === 'quiz') && (
              <input
                type="text"
                value={formC}
                onChange={(e) => setFormC(e.target.value)}
                placeholder="Opsi B"
                className="w-full rounded-full bg-white/10 px-4 py-2 text-[13px] text-white focus:outline-none"
              />
            )}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStickerForm(null)}
                className="px-4 py-2 rounded-full bg-white/10 text-[12px] font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={submitStickerForm}
                className="px-5 py-2 rounded-full bg-white text-black text-[12px] font-bold"
              >
                Tambahkan
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
