import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  doc,
  getDocFromServer,
  Firestore,
} from 'firebase/firestore';
import bundledConfig from '../../firebase-applet-config.json';

const env = import.meta.env || ({} as Record<string, string | undefined>);

export const firebaseConfig = {
  projectId: env.VITE_FIREBASE_PROJECT_ID || bundledConfig.projectId,
  appId: env.VITE_FIREBASE_APP_ID || bundledConfig.appId,
  apiKey: env.VITE_FIREBASE_API_KEY || bundledConfig.apiKey,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || bundledConfig.authDomain,
  firestoreDatabaseId: env.VITE_FIREBASE_FIRESTORE_DATABASE_ID || bundledConfig.firestoreDatabaseId,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || bundledConfig.storageBucket,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || bundledConfig.messagingSenderId,
  measurementId: bundledConfig.measurementId || '',
  oAuthClientId: bundledConfig.oAuthClientId || '',
  recaptchaSiteKey: bundledConfig.recaptchaSiteKey || '',
};

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

function createFirestoreInstance(): Firestore {
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  try {
    return initializeFirestore(
      app,
      {
        experimentalAutoDetectLongPolling: true,
      },
      dbId
    );
  } catch {
    return getFirestore(app, dbId);
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

export function formatFirebaseAuthError(error: any): string {
  const code = error?.code || '';
  const message = error?.message || '';
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  if (code === 'auth/unauthorized-domain') {
    return `Domain "${host}" belum terdaftar di Firebase Authorized Domains. Tambahkan domain Vercel Anda di Firebase Console -> Authentication -> Settings -> Authorized domains.`;
  }
  if (code === 'auth/popup-blocked') {
    return 'Popup login Google diblokir oleh browser. Izinkan pop-up untuk situs ini lalu coba lagi.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Jendela login Google ditutup sebelum selesai. Silakan klik tombol masuk kembali.';
  }
  if (code === 'auth/network-request-failed' || message.includes('client is offline')) {
    return 'Koneksi ke server Firebase terganggu. Periksa jaringan internet Anda dan muat ulang halaman.';
  }
  return message || 'Gagal menghubungkan akun Google. Silakan coba kembali.';
}

export async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firebase connection: Client is offline or initializing.');
    }
  }
}

if (typeof window !== 'undefined') {
  testConnection();
}
