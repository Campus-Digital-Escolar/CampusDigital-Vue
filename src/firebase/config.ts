import { initializeApp } from "firebase/app";
import { getAuth } from 'firebase/auth';
import { getMessaging, getToken, onMessage } from 'firebase/messaging'

const firebaseConfig = {
    apiKey: "AIzaSyB10xcH4XKSQAmxjOdzZan9zpRFVqbQZx8",
    authDomain: "campus-digital-775c2.firebaseapp.com",
    projectId: "campus-digital-775c2",
    storageBucket: "campus-digital-775c2.firebasestorage.app",
    messagingSenderId: "787525581485",
    appId: "1:787525581485:web:b967914ea81d207083e424"
};

// Inicializar Firebase
const app = initializeApp(firebaseConfig)
export const auth = getAuth(app)
export const messaging = getMessaging(app)

// Establecer idioma en español para correos y mensajes
auth.languageCode = 'es'
