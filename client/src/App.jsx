
import { useState, useEffect, useRef } from "react";
import "./App.css";

import {
    createRoom,
    deleteRoom
} from "./services/api";

import {
    socket,
    connectSocket,
    disconnectSocket,
    joinRoom,
    sendText
} from "./services/socket";

function App() {
    const [mode, setMode] = useState("create");
    const [roomKeyInput, setRoomKeyInput] = useState("");
    const [roomKey, setRoomKey] = useState("");
    const [content, setContent] = useState("");
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState("");
    const [saveStatus, setSaveStatus] = useState("Saved");
    const [error, setError] = useState("");

    const firstSave = useRef(true);
    const pendingLocalSave = useRef(false);
    const localTypingUntil = useRef(0);

    // CREATE ROOM
    const handleCreateRoom = async () => {
        try {
            setLoading(true);
            setError("");

            const result = await createRoom();

            connectSocket();

            const joined = await joinRoom(result.roomKey);

            firstSave.current = true;
            pendingLocalSave.current = false;
            localTypingUntil.current = 0;

            setContent(joined.content || "");
            setRoomKey(result.roomKey);
            setStatus("Room created successfully");

        } catch (err) {
            setError(err.message || "Could not create room");
        } finally {
            setLoading(false);
        }
    };

    // JOIN ROOM
    const handleJoinRoom = async () => {
        try {
            if (!roomKeyInput.trim()) {
                setError("Please enter a room key");
                return;
            }

            setLoading(true);
            setError("");

            connectSocket();

            const key = roomKeyInput.trim();
            const result = await joinRoom(key);

            firstSave.current = true;
            pendingLocalSave.current = false;
            localTypingUntil.current = 0;

            setContent(result.content || "");
            setRoomKey(key);
            setStatus("Joined room successfully");

        } catch (err) {
            setError(err.message || "Could not join room");
            disconnectSocket();
        } finally {
            setLoading(false);
        }
    };

    // RECEIVE REAL-TIME UPDATES
    useEffect(() => {
        if (!roomKey) return;

        const handleTextUpdate = (newContent) => {
            // Don't interrupt someone who is actively typing.
            if (Date.now() < localTypingUntil.current) {
                return;
            }

            pendingLocalSave.current = false;
            setContent(newContent);
            setSaveStatus("Synced");
        };

        const handleRoomDeleted = () => {
            pendingLocalSave.current = false;

            setRoomKey("");
            setContent("");
            setStatus("");
            setError("This room has been deleted.");

            disconnectSocket();
        };

        socket.on("text-updated", handleTextUpdate);
        socket.on("room-deleted", handleRoomDeleted);

        return () => {
            socket.off("text-updated", handleTextUpdate);
            socket.off("room-deleted", handleRoomDeleted);
        };
    }, [roomKey]);

    // AUTOMATICALLY SAVE LOCAL EDITS
    useEffect(() => {
        if (!roomKey) return;

        if (firstSave.current) {
            firstSave.current = false;
            return;
        }

        // Remote updates should not trigger another save.
        if (!pendingLocalSave.current) {
            return;
        }

        pendingLocalSave.current = false;
        setSaveStatus("Syncing...");

        const timer = setTimeout(async () => {
            try {
                await sendText(roomKey, content);
                setSaveStatus("Saved");
            } catch (err) {
                setSaveStatus("Save failed");
                setError(err.message || "Could not synchronize text");
            }
        }, 400);

        return () => clearTimeout(timer);

    }, [content, roomKey]);

    // HANDLE LOCAL TYPING
    const handleEditorChange = (e) => {
        localTypingUntil.current = Date.now() + 1200;
        pendingLocalSave.current = true;

        setContent(e.target.value);
        setSaveStatus("Editing...");
    };

    // COPY ROOM KEY
    const copyRoomKey = async () => {
        try {
            await navigator.clipboard.writeText(roomKey);
            setStatus("Room key copied!");
        } catch {
            setError("Unable to copy room key");
        }
    };

    // COPY TEXT
    const copyText = async () => {
        try {
            await navigator.clipboard.writeText(content);
            setStatus("Text copied successfully!");
        } catch {
            setError("Unable to copy text");
        }
    };

    // CLEAR TEXT
    const clearText = () => {
        if (window.confirm("Are you sure you want to clear all shared text?")) {
            localTypingUntil.current = Date.now() + 1200;
            pendingLocalSave.current = true;

            setContent("");
            setSaveStatus("Editing...");
            setStatus("Text cleared");
        }
    };

    // DELETE ROOM
    const handleDeleteRoom = async () => {
        if (!window.confirm("Permanently delete this room and its text?")) {
            return;
        }

        try {
            setLoading(true);

            await deleteRoom(roomKey);

            pendingLocalSave.current = false;

            setRoomKey("");
            setContent("");
            setStatus("Room deleted successfully");
            setError("");

            disconnectSocket();

        } catch (err) {
            setError(err.message || "Could not delete room");
        } finally {
            setLoading(false);
        }
    };

    // LEAVE ROOM
    const handleLeaveRoom = () => {
        pendingLocalSave.current = false;

        setRoomKey("");
        setContent("");
        setStatus("");
        setError("");

        disconnectSocket();
    };

    return (
        <div className="app">

            <header className="header">
                <a href="/" className="logo">
                    LiveText<span>.</span>
                </a>

                <p>Share text instantly across your devices.</p>
            </header>

            {!roomKey ? (

                <main className="container">

                    <div className="tabs">
                        <button
                            className={mode === "create" ? "active" : ""}
                            onClick={() => {
                                setMode("create");
                                setError("");
                                setStatus("");
                            }}
                        >
                            Create Room
                        </button>

                        <button
                            className={mode === "join" ? "active" : ""}
                            onClick={() => {
                                setMode("join");
                                setError("");
                                setStatus("");
                            }}
                        >
                            Join Room
                        </button>
                    </div>

                    {mode === "create" ? (

                        <section>
                            <h2>Create a new room</h2>

                            <p>
                                Start a shared text room and get a unique
                                access key to share with anyone.
                            </p>

                            <button
                                className="primary"
                                onClick={handleCreateRoom}
                                disabled={loading}
                            >
                                {loading ? "Creating..." : "Create Room"}
                            </button>
                        </section>

                    ) : (

                        <section>
                            <h2>Join an existing room</h2>

                            <p>
                                Enter the room access key to access
                                and edit shared text.
                            </p>

                            <input
                                type="text"
                                placeholder="Enter room access key"
                                value={roomKeyInput}
                                onChange={(e) =>
                                    setRoomKeyInput(e.target.value)
                                }
                            />

                            <button
                                className="primary"
                                onClick={handleJoinRoom}
                                disabled={loading}
                            >
                                {loading ? "Joining..." : "Join Room"}
                            </button>
                        </section>
                    )}

                    {error && <div className="error">{error}</div>}
                    {status && <div className="message">{status}</div>}

                </main>

            ) : (

                <main className="editor-container">

                    <div className="room-header">

                        <div>
                            <h2>Shared Text Room</h2>
                            <p>Anyone with this key can edit the text.</p>
                        </div>

                        <span className="live-indicator">
                            <span></span> Live
                        </span>

                    </div>

                    <div className="room-key-box">

                        <div>
                            <small>ROOM ACCESS KEY</small>
                            <strong>{roomKey}</strong>
                        </div>

                        <button onClick={copyRoomKey}>
                            Copy Key
                        </button>

                    </div>

                    <div className="editor-toolbar">

                        <span>{content.length} characters</span>

                        <div className="save-status">
                            {saveStatus}
                        </div>

                    </div>

                    <textarea
                        className="editor"
                        placeholder="Start typing here... Your text will automatically sync with everyone in this room."
                        value={content}
                        onChange={handleEditorChange}
                        spellCheck="false"
                    />

                    <div className="editor-actions">

                        <button
                            className="secondary"
                            onClick={copyText}
                        >
                            Copy Text
                        </button>

                        <button
                            className="secondary"
                            onClick={clearText}
                        >
                            Clear Text
                        </button>

                    </div>

                    <div className="room-footer">

                        <button
                            className="leave-button"
                            onClick={handleLeaveRoom}
                        >
                            Leave Room
                        </button>

                        <button
                            className="delete-button"
                            onClick={handleDeleteRoom}
                            disabled={loading}
                        >
                            Delete Room
                        </button>

                    </div>

                    {status && <div className="message">{status}</div>}
                    {error && <div className="error">{error}</div>}

                </main>

            )}

            <footer>
                LiveText © 2026
                <span> Simple. Fast. Synchronized.</span>
            </footer>

        </div>
    );
}

export default App;
