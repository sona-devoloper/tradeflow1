import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Use environment variables for production deployment (e.g., Vercel)
// Fallback to local config file for development in AI Studio
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  firestoreDatabaseId: import.meta.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID,
};

// Check if we have env vars, otherwise try to load from local config
let finalConfig = firebaseConfig;

// In AI Studio environment, we might still want to use the local file if env vars aren't set
if (!firebaseConfig.apiKey) {
  try {
    // @ts-ignore - this file might not exist in all environments
    const localConfig = await import('../firebase-applet-config.json');
    finalConfig = {
      ...localConfig.default,
      firestoreDatabaseId: localConfig.default.firestoreDatabaseId
    };
  } catch (e) {
    console.warn("Firebase config not found in environment variables or local file.");
  }
}

const app = initializeApp(finalConfig);
export const db = getFirestore(app, finalConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export default app;
