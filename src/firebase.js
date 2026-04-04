import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBxOs95jSahgPY1IW4MCiz3GbtmWob38X8",
  authDomain: "psicologo-fabio-soares.firebaseapp.com",
  projectId: "psicologo-fabio-soares",
  storageBucket: "psicologo-fabio-soares.firebasestorage.app",
  messagingSenderId: "500393564953",
  appId: "1:500393564953:web:0abd9b957f6fa8de20c388"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
