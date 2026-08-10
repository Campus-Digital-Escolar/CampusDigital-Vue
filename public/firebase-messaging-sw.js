importScripts('https://www.gstatic.com/firebasejs/10.7.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.7.0/firebase-messaging-compat.js');

firebase.initializeApp({
    apiKey: "AIzaSyB10xcH4XKSQAmxjOdzZan9zpRFVqbQZx8",
    authDomain: "campus-digital-775c2.firebaseapp.com",
    projectId: "campus-digital-775c2",
    storageBucket: "campus-digital-775c2.firebasestorage.app",
    messagingSenderId: "787525581485",
    appId: "1:787525581485:web:b967914ea81d207083e424"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
    const notificationTitle = payload.notification.title;
    const notificationOptions = {
        body: payload.notification.body,
        icon: '/favicon.svg'
    };

    self.registration.showNotification(notificationTitle, notificationOptions);
});