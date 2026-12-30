import { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  PhoneOff,
  Phone,
  Lock,
} from 'lucide-react';
import type { ActiveCallSession } from '../../types/mova';
import { SafeImage } from '../SafeImage';

interface CallViewProps {
  call: ActiveCallSession | null;
  currentUid: string;
  onAccept: (callId: string) => void;
  onEndCall: (callId?: string) => void;
}

export function CallView({ call, currentUid, onAccept, onEndCall }: CallViewProps) {
  const [muted, setMuted] = useState(false);
  const [speakerOff, setSpeakerOff] = useState(false);
  const [videoOn, setVideoOn] = useState(call?.mode === 'video');
  const [elapsed, setElapsed] = useState(0);
  const [localMediaError, setLocalMediaError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    setVideoOn(call?.mode === 'video');
  }, [call?.id, call?.mode]);

  useEffect(() => {
    if (!call || call.status !== 'active') {
      setElapsed(0);
      return;
    }
    const tick = () => {
      setElapsed(Math.max(0, Math.floor((Date.now() - call.startedAt) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [call?.id, call?.status, call?.startedAt]);

  useEffect(() => {
    let active = true;
    const stopStream = () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };

    if (!call || !videoOn) {
      stopStream();
      return;
    }

    navigator.mediaDevices
      ?.getUserMedia({ video: true, audio: !muted })
      .then((stream) => {
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        setLocalMediaError(null);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      })
      .catch(() => {
        if (active) setLocalMediaError('Kamera/mikrofon tidak diizinkan oleh browser.');
      });

    return () => {
      active = false;
      stopStream();
    };
  }, [call?.id, videoOn]);

  useEffect(() => {
    if (!streamRef.current) return;
    streamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = !muted;
    });
  }, [muted]);

  if (!call) {
    return (
      <section className="fixed inset-0 z-50 bg-dark-surface text-dark-on-surface flex flex-col items-center justify-center p-6 text-center gap-4">
        <p className="font-display text-[32px]">Tidak ada panggilan aktif</p>
        <button
          type="button"
          onClick={() => onEndCall()}
          className="px-5 py-2.5 rounded-full bg-dark-primary text-dark-on-primary text-[13px] font-semibold"
        >
          Kembali ke Pesan
        </button>
      </section>
    );
  }

  const isIncoming = call.calleeUid === currentUid && call.status === 'ringing';
  const peerHandle = call.callerUid === currentUid ? call.calleeHandle : call.callerHandle;
  const peerAvatar = call.callerUid === currentUid ? call.calleeAvatar : call.callerAvatar;

  const mins = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const secs = String(elapsed % 60).padStart(2, '0');

  return (
    <section className="fixed inset-0 z-50 bg-[#0D0F0D] text-dark-on-surface flex flex-col justify-between p-6 lg:p-10">
      {/* Top status */}
      <div className="flex items-center justify-between">
        <div className="inline-flex items-center gap-2 font-mono text-[11px] text-dark-on-surface-variant">
          <Lock className="w-3.5 h-3.5" />
          <span>SESI FIRESTORE</span>
        </div>
        <span className="font-mono text-[12px] tabular-nums text-dark-on-surface-variant">
          {call.status === 'active'
            ? `${mins}:${secs}`
            : call.status === 'ringing'
              ? isIncoming
                ? 'PANGGILAN MASUK'
                : 'MEMANGGIL...'
              : 'SELESAI'}
        </span>
      </div>

      {/* Center */}
      <div className="flex-1 flex flex-col items-center justify-center gap-5 relative">
        {videoOn && !localMediaError ? (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full max-w-2xl aspect-video rounded-2xl object-cover bg-black border border-dark-outline-variant"
          />
        ) : (
          <div className="relative">
            <div className="absolute inset-0 rounded-full bg-dark-primary/20 animate-ping" />
            <SafeImage
              src={peerAvatar}
              alt={peerHandle}
              fallbackLabel={peerHandle}
              isAvatar
              className="relative w-32 h-32 rounded-full object-cover text-[32px] border-2 border-dark-outline-variant"
            />
          </div>
        )}

        <div className="text-center">
          <h1 className="font-display text-[40px] leading-none">@{peerHandle}</h1>
          <p className="text-[13px] text-dark-on-surface-variant mt-2">
            {localMediaError
              ? localMediaError
              : call.status === 'ringing'
                ? isIncoming
                  ? `Panggilan ${call.mode === 'video' ? 'video' : 'suara'} masuk`
                  : 'Menunggu jawaban...'
                : call.status === 'active'
                  ? `Terhubung · ${mins}:${secs}`
                  : 'Panggilan telah berakhir'}
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-4 pb-4">
        {isIncoming ? (
          <>
            <button
              type="button"
              onClick={() => onEndCall(call.id)}
              aria-label="Tolak panggilan"
              className="w-16 h-16 rounded-full bg-light-secondary text-light-on-secondary flex items-center justify-center hover:opacity-90"
            >
              <PhoneOff className="w-6 h-6" />
            </button>
            <button
              type="button"
              onClick={() => onAccept(call.id)}
              aria-label="Terima panggilan"
              className="w-16 h-16 rounded-full bg-emerald-600 text-white flex items-center justify-center hover:opacity-90"
            >
              <Phone className="w-6 h-6" />
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setMuted((v) => !v)}
              aria-label={muted ? 'Nyalakan mikrofon' : 'Bisukan mikrofon'}
              className={`w-13 h-13 rounded-full flex items-center justify-center transition-colors ${
                muted
                  ? 'bg-dark-on-surface text-dark-surface'
                  : 'bg-dark-surface-container-high text-dark-on-surface'
              }`}
            >
              {muted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={() => setVideoOn((v) => !v)}
              aria-label={videoOn ? 'Matikan kamera' : 'Nyalakan kamera'}
              className={`w-13 h-13 rounded-full flex items-center justify-center transition-colors ${
                videoOn
                  ? 'bg-dark-on-surface text-dark-surface'
                  : 'bg-dark-surface-container-high text-dark-on-surface'
              }`}
            >
              {videoOn ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={() => setSpeakerOff((v) => !v)}
              aria-label={speakerOff ? 'Nyalakan speaker' : 'Matikan speaker'}
              className={`w-13 h-13 rounded-full flex items-center justify-center transition-colors ${
                speakerOff
                  ? 'bg-dark-on-surface text-dark-surface'
                  : 'bg-dark-surface-container-high text-dark-on-surface'
              }`}
            >
              {speakerOff ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={() => onEndCall(call.id)}
              aria-label="Akhiri panggilan"
              className="w-16 h-13 rounded-full bg-light-secondary text-light-on-secondary flex items-center justify-center hover:opacity-90"
            >
              <PhoneOff className="w-5 h-5" />
            </button>
          </>
        )}
      </div>
    </section>
  );
}
