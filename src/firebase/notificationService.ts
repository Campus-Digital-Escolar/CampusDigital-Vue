import { getToken } from 'firebase/messaging'
import { messaging } from '@/firebase/config'
import { useApi } from "@/composables/useApi"

export const requestForToken = async () => {
    try {
        const permission = await Notification.requestPermission();

        if (permission !== 'granted') {
            console.warn('El usuario bloqueó las notificaciones.');
            return null;
        }

        const currentToken = await getToken(messaging, {
            vapidKey: 'BBF8qc6NT9Lp5MM_yVei6s7o1ER8Z_zH5Cw0qd7WdTokyDu6cTyEL8NshQsq3aPdi8SbU66b6uaA8aZEp69GCjE',
        });

        if (currentToken) {
            const { error } = await useApi('save-fcm-token')
                .post({ fcm_token: currentToken })
                .json();

            if (error.value) {
                console.error('Error al guardar el token en Laravel:', error.value);
            } else {
                console.log('Token sincronizado con el servidor.');
            }

            return currentToken;
        } else {
            console.warn('No se pudo generar el token. Revisa la configuración de Firebase.');
        }
    } catch (err) {
        console.error('Error en el servicio de notificaciones:', err);
    }

    return null;
};