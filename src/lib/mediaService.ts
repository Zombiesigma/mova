import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type { MediaAssetRef } from '../types/mova';

export type MediaFolder = 'posts' | 'stories' | 'reels' | 'messages' | 'avatars' | 'voice' | 'files';

function readFileAsBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Gagal membaca file.'));
      }
    };
    reader.onerror = () => reject(new Error('Gagal membaca file.'));
    reader.readAsDataURL(file);
  });
}

export async function checkMediaStorageStatus(): Promise<{
  configured: boolean;
  repo: string;
  branch: string;
}> {
  const res = await fetch('/api/media/status');
  if (!res.ok) {
    return { configured: false, repo: 'Zombiesigma/mova-assets', branch: 'main' };
  }
  return res.json();
}

/**
 * Flow requested by user:
 * User picks/records file -> upload to GitHub repo via server /api/media/upload
 * -> save returned asset metadata & ID in Cloud Firestore (/mediaAssets/{id})
 * -> return MediaAssetRef to store in post/story/message/profile.
 */
export async function uploadMediaToGitHub(
  file: File | Blob,
  folder: MediaFolder,
  fileName?: string
): Promise<MediaAssetRef> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Silakan masuk terlebih dahulu untuk mengunggah media.');
  }

  const idToken = await user.getIdToken();
  const base64 = await readFileAsBase64(file);
  const resolvedName =
    fileName || (file instanceof File ? file.name : `media_${Date.now()}.webm`);
  const mimeType = file.type || 'application/octet-stream';

  const res = await fetch('/api/media/upload', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      base64,
      filename: resolvedName,
      mimeType,
      folder,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as Partial<MediaAssetRef> & { error?: string };
  if (!res.ok || !data.id || !data.url) {
    throw new Error(data.error || 'Gagal mengunggah file ke repository GitHub.');
  }

  const asset: MediaAssetRef = {
    id: data.id,
    ownerUid: data.ownerUid || user.uid,
    path: data.path || '',
    repo: data.repo || 'Zombiesigma/mova-assets',
    branch: data.branch || 'main',
    sha: data.sha || '',
    url: data.url,
    downloadUrl: data.downloadUrl || data.url,
    mimeType: data.mimeType || mimeType,
    fileName: data.fileName || resolvedName,
    size: data.size || file.size,
    kind: data.kind || 'file',
    createdAt: data.createdAt || Date.now(),
  };

  // Persist asset record in Cloud Firestore
  const assetPath = `mediaAssets/${asset.id}`;
  try {
    await setDoc(doc(db, 'mediaAssets', asset.id), {
      ...asset,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, assetPath);
  }

  return asset;
}
