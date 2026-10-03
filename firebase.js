import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  onSnapshot,
  addDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js";

// ============================================================================
// FIREBASE CLIENT CONFIGURATION
// Real Firebase Web App Configuration for Irahni Decors (irahnidecors-f83a4)
// ============================================================================
const firebaseConfig = {
  apiKey: "AIzaSyCS3dH3DTLndbs-GXtQQESvPc-Zdrl3PWI0",
  authDomain: "irahnidecors-f83a4.firebaseapp.com",
  projectId: "irahnidecors-f83a4",
  storageBucket: "irahnidecors-f83a4.firebasestorage.app",
  messagingSenderId: "638849302028",
  appId: "1:638849302028:web:83c06fc47df46c40573829",
  measurementId: "G-X020K03EQR"
};

// Centralized Firebase App Initialization (Singleton)
const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);

// Initialize Cloud Firestore
const db = getFirestore(app);

// Prepared Module Structure for Authentication & Storage (Phase 2 & Phase 3 activation)
let auth = null;
let storage = null;
try {
  auth = getAuth(app);
  storage = getStorage(app);
} catch (e) {
  // Prepared for phase-by-phase activation
}

// Primary Exports: Core Firebase Services
export { app, auth, db, storage };

// Firestore Helper Re-exports maintained for compatibility
export { collection, doc, setDoc, updateDoc, deleteDoc, getDocs, onSnapshot, addDoc, serverTimestamp };


