
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import helmet from "helmet";
import { createServer } from "http";
import { Server } from "socket.io";
import { randomInt } from "crypto";
import pool from "./db.js";

dotenv.config();

const app = express();
const httpServer = createServer(app);

const PORT = process.env.PORT || 5000;

// ALLOWED FRONTEND ORIGINS
const allowedOrigins = [
    "http://localhost:5173",
    "http://localhost:5174",
    "http://localhost:5175",
    process.env.CLIENT_URL?.replace(/\/$/, "")
].filter(Boolean);

// MIDDLEWARE
app.use(helmet());

app.use(cors({
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "DELETE"]
}));

app.use(express.json({ limit: "100kb" }));

// SOCKET.IO
const io = new Server(httpServer, {
    cors: {
        origin: allowedOrigins,
        methods: ["GET", "POST"]
    }
});

// ACCEPT NEW 4-DIGIT KEYS AND OLD 32-CHARACTER KEYS
const isValidRoomKey = (key) => {
    return (
        typeof key === "string" &&
        (/^\d{4}$/.test(key) || /^[a-f0-9]{32}$/.test(key))
    );
};

// ROOT ROUTE
app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "LiveText API is running"
    });
});

// DATABASE TEST
app.get("/api/db-test", async (req, res) => {
    try {
        const result = await pool.query("SELECT NOW()");

        res.json({
            success: true,
            message: "Neon database connected successfully",
            time: result.rows[0].now
        });
    } catch (error) {
        console.error("Database test failed:", error);

        res.status(500).json({
            success: false,
            message: "Database connection failed"
        });
    }
});

// CREATE ROOM WITH UNIQUE 4-DIGIT KEY
app.post("/api/rooms", async (req, res) => {
    try {
        let roomKey = null;

        // Try multiple times in case a key already exists.
        for (let attempt = 0; attempt < 30; attempt++) {
            const candidate = randomInt(0, 10000)
                .toString()
                .padStart(4, "0");

            const result = await pool.query(
                `INSERT INTO rooms (room_key)
                 VALUES ($1)
                 ON CONFLICT (room_key) DO NOTHING
                 RETURNING room_key`,
                [candidate]
            );

            if (result.rows.length > 0) {
                roomKey = result.rows[0].room_key;
                break;
            }
        }

        if (!roomKey) {
            return res.status(503).json({
                success: false,
                message: "Could not generate an available room key. Please try again."
            });
        }

        res.status(201).json({
            success: true,
            roomKey
        });

    } catch (error) {
        console.error("Room creation failed:", error);

        res.status(500).json({
            success: false,
            message: "Could not create room"
        });
    }
});

// GET ROOM
app.get("/api/rooms/:roomKey", async (req, res) => {
    try {
        const { roomKey } = req.params;

        const result = await pool.query(
            `SELECT room_key, content, created_at, updated_at
             FROM rooms
             WHERE room_key = $1`,
            [roomKey]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Room not found"
            });
        }

        res.json({
            success: true,
            room: result.rows[0]
        });

    } catch (error) {
        console.error("Room retrieval failed:", error);

        res.status(500).json({
            success: false,
            message: "Could not retrieve room"
        });
    }
});

// UPDATE ROOM CONTENT
app.put("/api/rooms/:roomKey", async (req, res) => {
    try {
        const { roomKey } = req.params;
        const { content } = req.body;

        if (typeof content !== "string") {
            return res.status(400).json({
                success: false,
                message: "Content must be text"
            });
        }

        if (content.length > 100000) {
            return res.status(413).json({
                success: false,
                message: "Text exceeds the 100KB limit"
            });
        }

        const result = await pool.query(
            `UPDATE rooms
             SET content = $1, updated_at = NOW()
             WHERE room_key = $2
             RETURNING room_key, content, updated_at`,
            [content, roomKey]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Room not found"
            });
        }

        res.json({
            success: true,
            room: result.rows[0]
        });

    } catch (error) {
        console.error("Room update failed:", error);

        res.status(500).json({
            success: false,
            message: "Could not update room"
        });
    }
});

// DELETE ROOM
app.delete("/api/rooms/:roomKey", async (req, res) => {
    try {
        const { roomKey } = req.params;

        const result = await pool.query(
            "DELETE FROM rooms WHERE room_key = $1 RETURNING room_key",
            [roomKey]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Room not found"
            });
        }

        io.to(roomKey).emit("room-deleted");

        res.json({
            success: true,
            message: "Room deleted successfully"
        });

    } catch (error) {
        console.error("Room deletion failed:", error);

        res.status(500).json({
            success: false,
            message: "Could not delete room"
        });
    }
});

// SOCKET.IO CONNECTION
io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    // JOIN ROOM
    socket.on("join-room", async (roomKey, callback) => {
        try {
            if (!isValidRoomKey(roomKey)) {
                return callback?.({
                    success: false,
                    message: "Invalid room key"
                });
            }

            const result = await pool.query(
                "SELECT content FROM rooms WHERE room_key = $1",
                [roomKey]
            );

            if (result.rows.length === 0) {
                return callback?.({
                    success: false,
                    message: "Room not found"
                });
            }

            socket.join(roomKey);

            callback?.({
                success: true,
                content: result.rows[0].content
            });

        } catch (error) {
            console.error("Join room failed:", error);

            callback?.({
                success: false,
                message: "Could not join room"
            });
        }
    });

    // LIVE TEXT EDITING
    socket.on("edit-text", async (payload, callback) => {
        try {
            const { roomKey, content } = payload || {};

            if (
                !isValidRoomKey(roomKey) ||
                typeof content !== "string" ||
                content.length > 100000 ||
                !socket.rooms.has(roomKey)
            ) {
                return callback?.({
                    success: false,
                    message: "Invalid room or content"
                });
            }

            const result = await pool.query(
                `UPDATE rooms
                 SET content = $1, updated_at = NOW()
                 WHERE room_key = $2
                 RETURNING room_key`,
                [content, roomKey]
            );

            if (result.rows.length === 0) {
                return callback?.({
                    success: false,
                    message: "Room no longer exists"
                });
            }

            socket.to(roomKey).emit("text-updated", content);

            callback?.({ success: true });

        } catch (error) {
            console.error("Text synchronization failed:", error);

            callback?.({
                success: false,
                message: "Could not synchronize text"
            });
        }
    });

    // DISCONNECT
    socket.on("disconnect", () => {
        console.log("User disconnected:", socket.id);
    });
});

// START SERVER
httpServer.listen(PORT, () => {
    console.log(`LiveText server running on port ${PORT}`);
});

// HANDLE SHUTDOWN
process.on("SIGTERM", async () => {
    await pool.end();
    httpServer.close();
});
