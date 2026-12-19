
import { io } from "socket.io-client";

const SOCKET_URL =
    import.meta.env.DEV
        ? (import.meta.env.VITE_SOCKET_URL || "http://localhost:5000").replace(/\/$/, "")
        : "https://livetext-api.onrender.com";

export const socket = io(SOCKET_URL, {
    autoConnect: false,
    transports: ["websocket", "polling"]
});

export function connectSocket() {
    if (!socket.connected) {
        socket.connect();
    }
}

export function disconnectSocket() {
    if (socket.connected) {
        socket.disconnect();
    }
}

export function joinRoom(roomKey) {
    return new Promise((resolve, reject) => {
        socket.emit("join-room", roomKey, (response) => {
            if (response?.success) {
                resolve(response);
            } else {
                reject(new Error(response?.message || "Unable to join room"));
            }
        });
    });
}

export function sendText(roomKey, content) {
    return new Promise((resolve, reject) => {
        socket.emit("edit-text", { roomKey, content }, (response) => {
            if (response?.success) {
                resolve(response);
            } else {
                reject(new Error(response?.message || "Unable to save text"));
            }
        });
    });
}
