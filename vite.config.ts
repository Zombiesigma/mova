import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

interface FirebaseClientConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId: string;
  storageBucket: string;
  messagingSenderId: string;
  measurementId?: string;
}

function loadFirebaseClientConfig(): FirebaseClientConfig {
  const cfgPath = path.resolve(import.meta.dirname, 'firebase-applet-config.json');
  let fileCfg: Partial<FirebaseClientConfig> = {};
  if (fs.existsSync(cfgPath)) {
    try {
      fileCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as Partial<FirebaseClientConfig>;
    } catch {
      fileCfg = {};
    }
  }

  // Prefer explicit env vars (Vercel / CI), then firebase-applet-config.json (AI Studio),
  // then the shared public web client identifiers for striped-decorator-98gvj so builds never crash.
  return {
    projectId: process.env.VITE_FIREBASE_PROJECT_ID || fileCfg.projectId || 'striped-decorator-98gvj',
    appId:
      process.env.VITE_FIREBASE_APP_ID ||
      fileCfg.appId ||
      '1:321615700149:web:d7055bdf3f13a2c8d6defc',
    apiKey:
      process.env.VITE_FIREBASE_API_KEY ||
      fileCfg.apiKey ||
      'AIzaSyBbUq3g2oLyCHN1p6O36hMmoy3JyYPILhc',
    authDomain:
      process.env.VITE_FIREBASE_AUTH_DOMAIN ||
      fileCfg.authDomain ||
      'striped-decorator-98gvj.firebaseapp.com',
    firestoreDatabaseId:
      process.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID ||
      fileCfg.firestoreDatabaseId ||
      'ai-studio-android-mova-ba6d2d22-5e9b-4c9a-a11f-fe739e3215ce',
    storageBucket:
      process.env.VITE_FIREBASE_STORAGE_BUCKET ||
      fileCfg.storageBucket ||
      'striped-decorator-98gvj.firebasestorage.app',
    messagingSenderId:
      process.env.VITE_FIREBASE_MESSAGING_SENDER_ID ||
      fileCfg.messagingSenderId ||
      '321615700149',
    measurementId: process.env.VITE_FIREBASE_MEASUREMENT_ID || fileCfg.measurementId || '',
  };
}

export default defineConfig(() => {
  const firebaseClientConfig = loadFirebaseClientConfig();

  return {
    define: {
      __MOVA_FIREBASE_CONFIG__: JSON.stringify(firebaseClientConfig),
    },
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
