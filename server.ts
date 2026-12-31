import 'dotenv/config';
import express, { Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const GITHUB_OWNER = (process.env.GITHUB_OWNER || 'Zombiesigma').trim();
const GITHUB_REPO = (process.env.GITHUB_REPO || 'mova-assets').trim();
const GITHUB_BRANCH = (process.env.GITHUB_BRANCH || 'main').trim();

let defaultFirebaseApiKey = '';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { apiKey?: string };
    defaultFirebaseApiKey = cfg.apiKey || '';
  }
} catch {
  defaultFirebaseApiKey = '';
}
const FIREBASE_WEB_API_KEY = process.env.FIREBASE_WEB_API_KEY || defaultFirebaseApiKey;

const ALLOWED_FOLDERS = new Set([
  'posts',
  'stories',
  'reels',
  'messages',
  'avatars',
  'voice',
  'files',
  'highlights',
]);
// Practical limit for base64 JSON upload via storage API (~50 MB binary)
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

const ALLOWED_MIME_PREFIXES = ['image/', 'video/', 'audio/'];
const ALLOWED_EXACT_MIMES = new Set([
  'application/pdf',
  'text/plain',
  'application/zip',
  'application/json',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

function isAllowedMime(mime: string): boolean {
  const clean = mime.split(';')[0].trim().toLowerCase();
  if (ALLOWED_MIME_PREFIXES.some((prefix) => clean.startsWith(prefix))) return true;
  return ALLOWED_EXACT_MIMES.has(clean);
}

function getMediaKind(mime: string): 'image' | 'video' | 'audio' | 'file' {
  const clean = mime.split(';')[0].trim().toLowerCase();
  if (clean.startsWith('image/')) return 'image';
  if (clean.startsWith('video/')) return 'video';
  if (clean.startsWith('audio/')) return 'audio';
  return 'file';
}

function sanitizeFileName(raw: string): string {
  const base = path.basename(raw || 'upload.bin').replace(/[^a-zA-Z0-9._-]/g, '_');
  const trimmed = base.replace(/^_+/, '') || 'upload.bin';
  return trimmed.slice(0, 80);
}

function isValidRepoPath(rawPath: string): boolean {
  if (!rawPath || typeof rawPath !== 'string') return false;
  if (rawPath.includes('..') || rawPath.includes('\\') || rawPath.startsWith('/')) return false;
  const segments = rawPath.split('/');
  if (segments.length < 2 || !ALLOWED_FOLDERS.has(segments[0])) return false;
  return segments.every((seg) => /^[a-zA-Z0-9._-]+$/.test(seg) && seg !== '.' && seg !== '..');
}

async function verifyFirebaseIdToken(
  authHeader?: string
): Promise<{ uid: string; email?: string } | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 4096) return null;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { users?: Array<{ localId: string; email?: string }> };
    const user = data.users?.[0];
    if (!user?.localId) return null;
    return { uid: user.localId, email: user.email };
  } catch {
    return null;
  }
}

function inferMimeFromExt(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  const map: Record<string, string> = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.mov': 'video/quicktime',
    '.m4v': 'video/mp4',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
    '.m4a': 'audio/mp4',
    '.pdf': 'application/pdf',
    '.txt': 'text/plain',
  };
  return map[ext] || 'application/octet-stream';
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  // Base64 overhead is ~33%, so 75mb covers 50mb binary payloads cleanly
  app.use(express.json({ limit: '75mb' }));

  // Check whether media upload service is ready (never exposes secrets or repo identifiers)
  app.get('/api/media/status', (_req: Request, res: Response) => {
    const configured = Boolean(
      process.env.GITHUB_TOKEN && process.env.GITHUB_TOKEN.trim().length > 0
    );
    res.json({
      configured,
      maxUploadBytes: MAX_UPLOAD_BYTES,
    });
  });

  // Upload media (authenticated with user session token)
  app.post('/api/media/upload', async (req: Request, res: Response) => {
    const token = process.env.GITHUB_TOKEN?.trim();
    if (!token) {
      console.error('[media/upload] GITHUB_TOKEN missing in server environment.');
      res.status(503).json({
        error: 'Layanan unggah media belum aktif sementara waktu. Silakan coba lagi nanti.',
      });
      return;
    }

    const caller = await verifyFirebaseIdToken(req.headers.authorization);
    if (!caller) {
      res.status(401).json({ error: 'Sesi Anda telah berakhir. Silakan masuk kembali.' });
      return;
    }

    const { base64, filename, mimeType, folder } = req.body as {
      base64?: string;
      filename?: string;
      mimeType?: string;
      folder?: string;
    };

    if (!base64 || typeof base64 !== 'string') {
      res.status(400).json({ error: 'File media tidak ditemukan.' });
      return;
    }

    const cleanMime = (mimeType || 'application/octet-stream').split(';')[0].trim().toLowerCase();
    if (!isAllowedMime(cleanMime)) {
      res.status(400).json({ error: 'Format file ini belum didukung.' });
      return;
    }

    const targetFolder =
      typeof folder === 'string' && ALLOWED_FOLDERS.has(folder) ? folder : 'files';
    const rawBase64 = base64.includes(',') ? base64.split(',').pop() || '' : base64;
    const buffer = Buffer.from(rawBase64, 'base64');

    if (buffer.length === 0) {
      res.status(400).json({ error: 'File yang dipilih kosong.' });
      return;
    }
    if (buffer.length > MAX_UPLOAD_BYTES) {
      res.status(413).json({
        error: 'Ukuran file terlalu besar untuk layanan penyimpanan saat ini (maks. 50 MB).',
      });
      return;
    }

    const safeName = sanitizeFileName(filename || 'asset.bin');
    const assetId = `mova_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
    const repoPath = `${targetFolder}/${caller.uid}/${assetId}_${safeName}`;

    if (!isValidRepoPath(repoPath)) {
      res.status(400).json({ error: 'Lokasi penyimpanan tidak valid.' });
      return;
    }

    try {
      const ghRes = await fetch(
        `https://api.github.com/repos/${encodeURIComponent(GITHUB_OWNER)}/${encodeURIComponent(GITHUB_REPO)}/contents/${repoPath}`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/vnd.github+json',
            'X-GitHub-Api-Version': '2022-11-28',
            'Content-Type': 'application/json',
            'User-Agent': 'MOVA-App',
          },
          body: JSON.stringify({
            message: `upload(${targetFolder}): ${assetId}`,
            content: buffer.toString('base64'),
            branch: GITHUB_BRANCH,
          }),
        }
      );

      const ghBody = (await ghRes.json().catch(() => ({}))) as {
        message?: string;
        content?: { sha?: string; path?: string; download_url?: string };
      };

      if (!ghRes.ok) {
        console.error('[media/upload] Storage API rejected:', ghRes.status, ghBody.message);
        const status = ghRes.status === 401 || ghRes.status === 403 ? 502 : ghRes.status;
        res.status(status).json({
          error: 'Gagal mengunggah file media. Silakan coba beberapa saat lagi.',
        });
        return;
      }

      const rawProxyUrl = `/api/media/file?path=${encodeURIComponent(repoPath)}`;

      res.status(201).json({
        id: assetId,
        ownerUid: caller.uid,
        path: repoPath,
        repo: `${GITHUB_OWNER}/${GITHUB_REPO}`,
        branch: GITHUB_BRANCH,
        sha: ghBody.content?.sha || '',
        url: rawProxyUrl,
        downloadUrl: ghBody.content?.download_url || rawProxyUrl,
        mimeType: cleanMime,
        fileName: safeName,
        size: buffer.length,
        kind: getMediaKind(cleanMime),
        createdAt: Date.now(),
      });
    } catch (err) {
      console.error('[media/upload] Storage API network error:', err);
      res.status(502).json({ error: 'Koneksi unggah terganggu. Silakan coba kembali.' });
    }
  });

  // Safe proxy for reading uploaded files with Range support for smooth in-app video playback
  app.get('/api/media/file', async (req: Request, res: Response) => {
    const repoPath = typeof req.query.path === 'string' ? req.query.path : '';
    if (!isValidRepoPath(repoPath)) {
      res.status(400).send('Media tidak valid.');
      return;
    }

    const token = process.env.GITHUB_TOKEN?.trim();
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github.raw+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'MOVA-App',
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    try {
      const ghRes = await fetch(
        `https://api.github.com/repos/${encodeURIComponent(GITHUB_OWNER)}/${encodeURIComponent(GITHUB_REPO)}/contents/${repoPath}?ref=${encodeURIComponent(GITHUB_BRANCH)}`,
        { headers }
      );
      if (!ghRes.ok) {
        res.status(ghRes.status === 404 ? 404 : 502).send('Media tidak ditemukan.');
        return;
      }

      const contentType = inferMimeFromExt(repoPath);
      const buffer = Buffer.from(await ghRes.arrayBuffer());
      const totalLength = buffer.length;

      res.setHeader('Content-Type', contentType);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'public, max-age=86400');

      const range = req.headers.range;
      if (range && range.startsWith('bytes=')) {
        const [startStr, endStr] = range.replace(/bytes=/, '').split('-');
        const start = parseInt(startStr, 10);
        const end = endStr ? Math.min(parseInt(endStr, 10), totalLength - 1) : totalLength - 1;
        if (!Number.isNaN(start) && start >= 0 && start <= end && end < totalLength) {
          res.status(206);
          res.setHeader('Content-Range', `bytes ${start}-${end}/${totalLength}`);
          res.setHeader('Content-Length', String(end - start + 1));
          res.send(buffer.subarray(start, end + 1));
          return;
        }
      }

      res.setHeader('Content-Length', String(totalLength));
      res.send(buffer);
    } catch (err) {
      console.error('[media/file] Proxy error:', err);
      res.status(502).send('Gagal memuat media.');
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MOVA server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MOVA server:', err);
  process.exit(1);
});
