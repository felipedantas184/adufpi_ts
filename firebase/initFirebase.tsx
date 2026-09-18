import { initializeApp, getApps, getApp } from 'firebase/app'
import {
  Firestore,
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore'
import { getAuth } from 'firebase/auth'

const clientCredentials = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
}

// Evita reinicializar em hot reload do Next em dev
const app = getApps().length ? getApp() : initializeApp(clientCredentials)

let fireDB: Firestore
try {
  // Habilita cache local persistente (IndexedDB).
  // Firestore passa a servir do cache antes de tocar a rede —
  // leituras recorrentes deixam de ser cobradas.
  fireDB = initializeFirestore(app, {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager(),
    }),
  })
} catch {
  // initializeFirestore só pode rodar 1x por app (HMR pode
  // chamar 2x). Cai no getFirestore normal sem quebrar.
  fireDB = getFirestore(app)
}

export const auth = getAuth(app)

export default fireDB