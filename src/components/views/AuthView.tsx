import { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { Loader2, Mail, Lock, AtSign, User as UserIcon, Check } from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../../lib/firebase';
import { INTEREST_TOPICS } from '../../data/movaData';
import type { UserProfile } from '../../types/mova';

interface AuthViewProps {
  pendingFirebaseUser?: User | null;
  onProfileReady: (profile: UserProfile) => void;
  onToast: (msg: string) => void;
}

type AuthStep = 'login' | 'register' | 'reset' | 'onboarding';

function mapFirebaseAuthError(code?: string): string {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email atau kata sandi tidak cocok.';
    case 'auth/email-already-in-use':
      return 'Email ini sudah terdaftar. Silakan masuk.';
    case 'auth/weak-password':
      return 'Kata sandi minimal 6 karakter.';
    case 'auth/invalid-email':
      return 'Format email tidak valid.';
    case 'auth/operation-not-allowed':
      return 'Metode masuk dengan email belum diaktifkan. Silakan masuk dengan Google.';
    case 'auth/unauthorized-domain':
      return 'Akses domain ini belum diizinkan. Silakan hubungi pengelola.';
    case 'auth/popup-closed-by-user':
      return 'Jendela masuk Google ditutup sebelum selesai.';
    default:
      return 'Terjadi kendala saat masuk. Silakan coba lagi.';
  }
}

function sanitizeHandle(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9._]/g, '')
    .slice(0, 24);
}

export function AuthView({ pendingFirebaseUser, onProfileReady, onToast }: AuthViewProps) {
  const [step, setStep] = useState<AuthStep>(pendingFirebaseUser ? 'onboarding' : 'login');
  const [email, setEmail] = useState(pendingFirebaseUser?.email || '');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState(pendingFirebaseUser?.displayName || '');
  const [handle, setHandle] = useState(
    pendingFirebaseUser?.email ? sanitizeHandle(pendingFirebaseUser.email.split('@')[0]) : ''
  );
  const [interests, setInterests] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeUser, setActiveUser] = useState<User | null>(pendingFirebaseUser || null);

  const toggleInterest = (topic: string) => {
    setInterests((prev) =>
      prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic]
    );
  };

  const finishOnboarding = async (user: User, displayName: string, chosenHandle: string) => {
    if (!user.emailVerified) {
      throw new Error(
        'Email Anda belum terverifikasi. Gunakan Google Sign-In atau cek inbox untuk verifikasi email terlebih dahulu.'
      );
    }

    const cleanHandle = sanitizeHandle(chosenHandle);
    if (cleanHandle.length < 3) {
      throw new Error('Username minimal 3 karakter (huruf, angka, titik, atau garis bawah).');
    }

    const unameRef = doc(db, 'usernames', cleanHandle);
    let existsTaken = false;
    try {
      const unameSnap = await getDoc(unameRef);
      if (unameSnap.exists() && unameSnap.data().uid !== user.uid) {
        existsTaken = true;
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `usernames/${cleanHandle}`);
    }

    if (existsTaken) {
      throw new Error(`Username @${cleanHandle} sudah digunakan.`);
    }

    const publicProfileData = {
      uid: user.uid,
      username: cleanHandle,
      handle: cleanHandle,
      displayName: (displayName.trim() || cleanHandle).slice(0, 80),
      name: (displayName.trim() || cleanHandle).slice(0, 80),
      role: 'Kreator MOVA',
      bio: '',
      website: '',
      ...(user.photoURL ? { avatarUrl: user.photoURL.slice(0, 500), avatar: user.photoURL.slice(0, 500) } : {}),
      verified: false,
      isPrivate: false,
      interests: interests.slice(0, 20),
      following: {},
      createdAt: serverTimestamp(),
    };

    try {
      const batch = writeBatch(db);
      batch.set(unameRef, { uid: user.uid, handle: cleanHandle, createdAt: serverTimestamp() });
      batch.set(doc(db, 'users', user.uid), publicProfileData);
      // PII isolated strictly in userPrivate/{uid}
      batch.set(doc(db, 'userPrivate', user.uid), {
        uid: user.uid,
        email: (user.email || email.trim()).slice(0, 160),
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
    }

    const profile: UserProfile = {
      uid: user.uid,
      email: user.email || email.trim(),
      handle: cleanHandle,
      name: publicProfileData.name,
      role: publicProfileData.role,
      bio: '',
      website: '',
      ...(user.photoURL ? { avatar: user.photoURL } : {}),
      verified: false,
      isPrivate: false,
      interests: publicProfileData.interests,
      following: {},
      createdAt: Date.now(),
    };

    onProfileReady(profile);
    onToast(`Selamat datang di MOVA, @${cleanHandle}.`);
  };

  const handleGoogle = async () => {
    setError(null);
    setBusy(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const profileSnap = await getDoc(doc(db, 'users', cred.user.uid));
      if (!profileSnap.exists()) {
        setActiveUser(cred.user);
        setFullName(cred.user.displayName || '');
        setHandle(sanitizeHandle((cred.user.email || 'user').split('@')[0]));
        setStep('onboarding');
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      setError(mapFirebaseAuthError(code));
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      setError(mapFirebaseAuthError(code));
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanHandle = sanitizeHandle(handle);
    if (cleanHandle.length < 3) {
      setError('Username minimal 3 karakter.');
      return;
    }
    setBusy(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await sendEmailVerification(cred.user).catch(() => {});
      setActiveUser(cred.user);
      setStep('onboarding');
      onToast('Akun dibuat. Cek email Anda untuk verifikasi sebelum menyimpan profil.');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      setError(err instanceof Error && !code ? err.message : mapFirebaseAuthError(code));
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      onToast('Tautan reset kata sandi dikirim ke email Anda.');
      setStep('login');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      setError(mapFirebaseAuthError(code));
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    const user = activeUser || auth.currentUser;
    if (!user) return;
    setError(null);
    setBusy(true);
    try {
      await user.reload().catch(() => {});
      await finishOnboarding(auth.currentUser || user, fullName, handle);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyelesaikan profil.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-7 sm:p-9 space-y-6">
        <div className="text-center space-y-2">
          <h1 className="font-display text-[56px] leading-none tracking-[-0.5px]">MOVA</h1>
          <p className="text-[13px] text-light-on-surface-variant">
            {step === 'login' && 'Masuk ke ruang visual editorial Anda.'}
            {step === 'register' && 'Buat akun baru dan verifikasi email Anda.'}
            {step === 'reset' && 'Pulihkan akses kata sandi melalui email.'}
            {step === 'onboarding' && 'Lengkapi username unik & pilih minat Anda.'}
          </p>
        </div>

        {error && (
          <div className="rounded-xl bg-light-secondary/10 border border-light-secondary/30 px-4 py-3 text-[12px] text-light-secondary">
            {error}
          </div>
        )}

        {step === 'login' && (
          <div className="space-y-4">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleGoogle()}
              className="w-full py-3 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary text-[13px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60 hover:opacity-90 transition-opacity"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              Masuk dengan Google
            </button>

            <div className="flex items-center gap-3 text-[11px] font-mono text-light-on-surface-variant">
              <div className="flex-1 h-px bg-light-outline-variant dark:bg-dark-outline-variant" />
              <span>ATAU EMAIL</span>
              <div className="flex-1 h-px bg-light-outline-variant dark:bg-dark-outline-variant" />
            </div>

            <form onSubmit={handleLogin} className="space-y-3">
              <div className="relative">
                <Mail className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email"
                  className="w-full pl-10 pr-4 py-2.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-transparent text-[13px] focus:outline-none focus:ring-1 focus:ring-light-primary"
                />
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Kata sandi"
                  className="w-full pl-10 pr-4 py-2.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-transparent text-[13px] focus:outline-none focus:ring-1 focus:ring-light-primary"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-[13px] font-semibold hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
              >
                Masuk dengan Email
              </button>
            </form>

            <div className="flex items-center justify-between text-[12px] pt-1">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setStep('reset');
                }}
                className="text-light-on-surface-variant hover:underline"
              >
                Lupa kata sandi?
              </button>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setStep('register');
                }}
                className="font-semibold text-light-primary dark:text-dark-primary hover:underline"
              >
                Daftar Email
              </button>
            </div>
          </div>
        )}

        {step === 'register' && (
          <form onSubmit={handleRegister} className="space-y-3.5">
            <div className="relative">
              <UserIcon className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nama lengkap"
                className="w-full pl-10 pr-4 py-2.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-transparent text-[13px]"
              />
            </div>
            <div className="relative">
              <AtSign className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={handle}
                onChange={(e) => setHandle(sanitizeHandle(e.target.value))}
                placeholder="username.unik"
                className="w-full pl-10 pr-4 py-2.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-transparent text-[13px]"
              />
            </div>
            <div className="relative">
              <Mail className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email"
                className="w-full pl-10 pr-4 py-2.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-transparent text-[13px]"
              />
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Kata sandi (min. 6 karakter)"
                className="w-full pl-10 pr-4 py-2.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-transparent text-[13px]"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary text-[13px] font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              Daftar
            </button>
            <p className="text-center text-[12px] text-light-on-surface-variant">
              Sudah punya akun?{' '}
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setStep('login');
                }}
                className="font-semibold text-light-primary dark:text-dark-primary hover:underline"
              >
                Masuk
              </button>
            </p>
          </form>
        )}

        {step === 'reset' && (
          <form onSubmit={handleReset} className="space-y-4">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email terdaftar"
              className="w-full px-4 py-2.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-transparent text-[13px]"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary text-[13px] font-semibold"
            >
              {busy ? 'Mengirim...' : 'Kirim Tautan Reset'}
            </button>
            <button
              type="button"
              onClick={() => setStep('login')}
              className="w-full text-[12px] text-light-on-surface-variant hover:underline"
            >
              Kembali ke Login
            </button>
          </form>
        )}

        {step === 'onboarding' && (
          <form onSubmit={handleCompleteOnboarding} className="space-y-4">
            <div className="space-y-2.5">
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nama tampilan"
                className="w-full px-4 py-2.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-transparent text-[13px]"
              />
              <div className="relative">
                <AtSign className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={handle}
                  onChange={(e) => setHandle(sanitizeHandle(e.target.value))}
                  placeholder="username.unik"
                  className="w-full pl-10 pr-4 py-2.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-transparent text-[13px]"
                />
              </div>
            </div>
            <div className="space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-wider text-light-on-surface-variant">
                Pilih Minat Anda
              </p>
              <div className="flex flex-wrap gap-2">
                {INTEREST_TOPICS.map((topic) => {
                  const active = interests.includes(topic);
                  return (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => toggleInterest(topic)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] border transition-colors ${
                        active
                          ? 'bg-light-primary text-light-on-primary border-light-primary dark:bg-dark-primary dark:text-dark-on-primary dark:border-dark-primary'
                          : 'border-light-outline-variant dark:border-dark-outline-variant'
                      }`}
                    >
                      {active && <Check className="w-3 h-3" />}
                      {topic}
                    </button>
                  );
                })}
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary text-[13px] font-semibold inline-flex items-center justify-center gap-2"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              Selesai & Masuk MOVA
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
