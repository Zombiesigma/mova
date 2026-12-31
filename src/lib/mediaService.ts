import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type { MediaAssetRef } from '../types/mova';

export type MediaFolder =
  | 'posts'
  | 'stories'
  | 'reels'
  | 'messages'
  | 'avatars'
  | 'voice'
  | 'files'
  | 'highlights';

export interface UploadOptions {
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
  width?: number;
  height?: number;
  durationSec?: number;
}

function readFileAsBase64(file: Blob, signal?: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    const onAbort = () => {
      reader.abort();
      reject(new DOMException('Unggahan dibatalkan.', 'AbortError'));
    };
    if (signal) {
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }
    reader.onload = () => {
      signal?.removeEventListener('abort', onAbort);
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Gagal membaca file media.'));
      }
    };
    reader.onerror = () => {
      signal?.removeEventListener('abort', onAbort);
      reject(new Error('Gagal membaca file media.'));
    };
    reader.readAsDataURL(file);
  });
}

export async function probeMediaMeta(
  file: Blob
): Promise<{ width?: number; height?: number; durationSec?: number }> {
  const url = URL.createObjectURL(file);
  try {
    if (file.type.startsWith('image/')) {
      return await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
        img.onerror = () => resolve({});
        img.src = url;
      });
    }
    if (file.type.startsWith('video/')) {
      return await new Promise((resolve) => {
        const video = document.createElement('video');
        video.preload = 'metadata';
        video.onloadedmetadata = () =>
          resolve({
            width: video.videoWidth || undefined,
            height: video.videoHeight || undefined,
            durationSec:
              Number.isFinite(video.duration) && video.duration > 0 ? video.duration : undefined,
          });
        video.onerror = () => resolve({});
        video.src = url;
      });
    }
    return {};
  } finally {
    // Allow brief decode before revoking
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
}

export async function checkMediaStorageStatus(): Promise<{
  configured: boolean;
  maxUploadBytes: number;
}> {
  try {
    const res = await fetch('/api/media/status');
    if (!res.ok) return { configured: false, maxUploadBytes: 50 * 1024 * 1024 };
    const data = (await res.json()) as { configured?: boolean; maxUploadBytes?: number };
    return {
      configured: Boolean(data.configured),
      maxUploadBytes: data.maxUploadBytes || 50 * 1024 * 1024,
    };
  } catch {
    return { configured: false, maxUploadBytes: 50 * 1024 * 1024 };
  }
}

export async function uploadMedia(
  file: File | Blob,
  folder: MediaFolder,
  fileName?: string,
  options?: UploadOptions
): Promise<MediaAssetRef> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Silakan masuk terlebih dahulu untuk mengunggah media.');
  }

  options?.onProgress?.(4);
  const idToken = await user.getIdToken();
  const [base64, probedMeta] = await Promise.all([
    readFileAsBase64(file, options?.signal),
    options?.width || options?.height
      ? Promise.resolve({
          width: options.width,
          height: options.height,
          durationSec: options.durationSec,
        })
      : probeMediaMeta(file),
  ]);
  options?.onProgress?.(12);

  const resolvedName =
    fileName || (file instanceof File ? file.name : `media_${Date.now()}.webm`);
  const mimeType = file.type || 'application/octet-stream';

  const bodyStr = JSON.stringify({
    base64,
    filename: resolvedName,
    mimeType,
    folder,
  });

  const data = await new Promise<Partial<MediaAssetRef> & { error?: string }>(
    (resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/media/upload', true);
      xhr.setRequestHeader('Content-Type', 'application/json');
      xhr.setRequestHeader('Authorization', `Bearer ${idToken}`);

      const onAbort = () => {
        xhr.abort();
        reject(new DOMException('Unggahan dibatalkan.', 'AbortError'));
      };
      if (options?.signal) {
        if (options.signal.aborted) {
          onAbort();
          return;
        }
        options.signal.addEventListener('abort', onAbort, { once: true });
      }

      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable && evt.total > 0) {
          // 12%..92% covers uploading to server; 92%..100% covers finalizing
          const pct = Math.min(92, Math.round(12 + (evt.loaded / evt.total) * 80));
          options?.onProgress?.(pct);
        }
      };

      xhr.onload = () => {
        options?.signal?.removeEventListener('abort', onAbort);
        let parsed: Partial<MediaAssetRef> & { error?: string } = {};
        try {
          parsed = JSON.parse(xhr.responseText || '{}') as Partial<MediaAssetRef> & {
            error?: string;
          };
        } catch {
          parsed = {};
        }
        if (xhr.status >= 200 && xhr.status < 300 && parsed.id && parsed.url) {
          options?.onProgress?.(97);
          resolve(parsed);
        } else {
          reject(new Error(parsed.error || 'Gagal mengunggah media. Silakan coba lagi.'));
        }
      };

      xhr.onerror = () => {
        options?.signal?.removeEventListener('abort', onAbort);
        reject(new Error('Koneksi terputus saat mengunggah. Silakan coba lagi.'));
      };

      xhr.onabort = () => {
        options?.signal?.removeEventListener('abort', onAbort);
        reject(new DOMException('Unggahan dibatalkan.', 'AbortError'));
      };

      xhr.send(bodyStr);
    }
  );

  const asset: MediaAssetRef = {
    id: data.id!,
    ownerUid: data.ownerUid || user.uid,
    path: data.path || '',
    repo: data.repo,
    branch: data.branch,
    sha: data.sha,
    url: data.url!,
    downloadUrl: data.downloadUrl || data.url,
    mimeType: data.mimeType || mimeType,
    fileName: data.fileName || resolvedName,
    size: data.size || file.size,
    kind: data.kind || 'file',
    ...(probedMeta.width ? { width: probedMeta.width } : {}),
    ...(probedMeta.height ? { height: probedMeta.height } : {}),
    ...(probedMeta.durationSec ? { durationSec: probedMeta.durationSec } : {}),
    createdAt: data.createdAt || Date.now(),
  };

  try {
    await setDoc(doc(db, 'mediaAssets', asset.id), {
      ...asset,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `mediaAssets/${asset.id}`);
  }

  options?.onProgress?.(100);
  return asset;
}

/** Backwards-compatible alias */
export const uploadMediaToGitHub = uploadMedia;
