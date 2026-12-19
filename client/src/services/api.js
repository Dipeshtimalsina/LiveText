
const API_URL = import.meta.env.DEV
    ? (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/$/, "")
    : "https://livetext-api.onrender.com";

async function request(endpoint, options = {}) {
    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...options.headers
        }
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || "Something went wrong");
    }

    return data;
}

export const createRoom = () =>
    request("/api/rooms", {
        method: "POST"
    });

export const getRoom = (roomKey) =>
    request(`/api/rooms/${encodeURIComponent(roomKey)}`);

export const updateRoom = (roomKey, content) =>
    request(`/api/rooms/${encodeURIComponent(roomKey)}`, {
        method: "PUT",
        body: JSON.stringify({ content })
    });

export const deleteRoom = (roomKey) =>
    request(`/api/rooms/${encodeURIComponent(roomKey)}`, {
        method: "DELETE"
    });

export default API_URL;
