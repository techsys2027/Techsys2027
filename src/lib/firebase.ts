import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyDZJV2GwaOKFNsdkIwzcoBuz_3I6vcDFOw',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'techsys2027-25d1d.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'techsys2027-25d1d',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'techsys2027-25d1d.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '507359265412',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:507359265412:web:941e95d97fcb52f25fb8d1',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-7D109Z1C66',
};

export const firebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

let analyticsPromise: Promise<Analytics | null> | null = null;

export function initFirebaseAnalytics(): Promise<Analytics | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (!analyticsPromise) {
    analyticsPromise = isSupported()
      .then((supported) => (supported ? getAnalytics(firebaseApp) : null))
      .catch(() => null);
  }
  return analyticsPromise;
}
