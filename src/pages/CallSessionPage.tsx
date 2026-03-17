import { useEffect, useRef, useState } from "react";
import {
    type ConnectionStatus,
    useCallSessionStore,
} from "../stores/callSessionStore";

const MOCK_SOCKET_MESSAGES = [
    "Agent: Thanks for calling support. Can you confirm your order number?",
    "Customer: Sure, it is 48219 and the issue started after this morning's update.",
    "Agent: I can see the update on your account. Let me check the call logs.",
    "Customer: The audio drops every few minutes and then reconnects.",
    "Agent: I am sending a configuration refresh now. Please keep the line open.",
];

const TIME_FORMATTER = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
});

function CallSessionPage() {
    const [draftCallId, setDraftCallId] = useState("call-4821");
    const sampleIndexRef = useRef(0);

    const activeCall = useCallSessionStore((state) => state.activeCall);
    const transcripts = useCallSessionStore((state) => state.transcripts);
    const connectionStatus = useCallSessionStore(
        (state) => state.connectionStatus,
    );
    const setActiveCall = useCallSessionStore((state) => state.setActiveCall);
    const addTranscript = useCallSessionStore((state) => state.addTranscript);
    const setConnectionStatus = useCallSessionStore(
        (state) => state.setConnectionStatus,
    );
    const clearCall = useCallSessionStore((state) => state.clearCall);

    useEffect(() => {
        sampleIndexRef.current = 0;
    }, [activeCall]);

    useEffect(() => {
        if (activeCall === null || connectionStatus !== "connecting") {
            return;
        }

        const timeoutId = window.setTimeout(() => {
            setConnectionStatus("connected");
        }, 700);

        return () => window.clearTimeout(timeoutId);
    }, [activeCall, connectionStatus, setConnectionStatus]);

    useEffect(() => {
        if (activeCall === null || connectionStatus !== "connected") {
            return;
        }

        // Simulate transcript events arriving from a websocket connection.
        const intervalId = window.setInterval(() => {
            addTranscript(getNextSocketMessage(sampleIndexRef));
        }, 1600);

        return () => window.clearInterval(intervalId);
    }, [activeCall, connectionStatus, addTranscript]);

    const latestTranscript = transcripts[transcripts.length - 1] ?? null;
    const canReceiveMessages =
        activeCall !== null && connectionStatus === "connected";

    function handleStartCall() {
        const nextCallId = draftCallId.trim();

        if (nextCallId.length === 0) {
            return;
        }

        setActiveCall(nextCallId);
        setConnectionStatus("connecting");
    }

    function handlePushTranscript() {
        addTranscript(getNextSocketMessage(sampleIndexRef));
    }

    function handleToggleConnection() {
        if (activeCall === null) {
            return;
        }

        setConnectionStatus(
            connectionStatus === "connected" ? "disconnected" : "connected",
        );
    }

    return (
        <main className="demo-page">
            <header className="panel page-intro">
                <div className="page-intro-copy">
                    <p className="eyebrow">Question 2</p>
                    <h2>Zustand State Management with Live Transcript</h2>
                    <p className="page-copy">
                        The Zustand store keeps the active call, transcript
                        feed, and connection status in one place while a mock
                        websocket loop streams new transcript lines into the UI.
                    </p>
                </div>

                <div className="status-block">
                    <span
                        className={`status-badge status-badge--${connectionStatus}`}
                    >
                        {formatConnectionStatus(connectionStatus)}
                    </span>
                    <p className="status-copy">
                        {activeCall === null
                            ? "No call selected"
                            : `Active call: ${activeCall}`}
                    </p>
                </div>
            </header>

            <div className="demo-grid">
                <aside className="panel control-panel">
                    <div className="stack">
                        <div>
                            <p className="eyebrow">Store actions</p>
                            <h3>Call controls</h3>
                        </div>

                        <div className="field-group">
                            <label className="field-label" htmlFor="call-id">
                                Call ID
                            </label>
                            <input
                                id="call-id"
                                className="text-input"
                                value={draftCallId}
                                onChange={(event) =>
                                    setDraftCallId(event.target.value)
                                }
                                placeholder="call-4821"
                            />
                        </div>

                        <div className="button-row">
                            <button className="button" onClick={handleStartCall}>
                                Start or switch call
                            </button>
                            <button
                                className="button button--secondary"
                                onClick={handleToggleConnection}
                                disabled={activeCall === null}
                            >
                                {connectionStatus === "connected"
                                    ? "Pause feed"
                                    : "Reconnect"}
                            </button>
                            <button
                                className="button button--ghost"
                                onClick={handlePushTranscript}
                                disabled={!canReceiveMessages}
                            >
                                Push one transcript
                            </button>
                            <button
                                className="button button--danger"
                                onClick={() => setConnectionStatus("error")}
                                disabled={activeCall === null}
                            >
                                Simulate error
                            </button>
                            <button
                                className="button button--ghost"
                                onClick={clearCall}
                                disabled={
                                    activeCall === null &&
                                    transcripts.length === 0
                                }
                            >
                                Clear call
                            </button>
                        </div>

                        <p className="helper-text">
                            Once connected, a mock websocket adds a new
                            transcript row every 1.6 seconds.
                        </p>
                    </div>

                    <div className="stats-grid">
                        <div className="stat-card">
                            <span className="stat-label">Active call</span>
                            <strong>{activeCall ?? "None"}</strong>
                        </div>
                        <div className="stat-card">
                            <span className="stat-label">Status</span>
                            <strong>{connectionStatus}</strong>
                        </div>
                        <div className="stat-card">
                            <span className="stat-label">Transcripts</span>
                            <strong>{transcripts.length}</strong>
                        </div>
                    </div>
                </aside>

                <section className="panel transcript-panel">
                    <div className="panel-heading">
                        <div>
                            <p className="eyebrow">Incoming feed</p>
                            <h3>Transcript messages</h3>
                        </div>
                        <p className="helper-text">
                            {latestTranscript === null
                                ? "Waiting for websocket data"
                                : `Last message at ${formatTranscriptTime(
                                      latestTranscript.receivedAt,
                                  )}`}
                        </p>
                    </div>

                    <div className="transcript-feed" role="log" aria-live="polite">
                        {transcripts.length === 0 ? (
                            <div className="empty-state">
                                <p className="eyebrow">No transcript yet</p>
                                <h3>Ready for incoming websocket events</h3>
                                <p className="helper-text">
                                    Start a call to populate the store, then the
                                    mock connection will stream transcript lines
                                    into this list.
                                </p>
                            </div>
                        ) : (
                            transcripts.map((transcript) => (
                                <article
                                    key={transcript.id}
                                    className="transcript-item"
                                >
                                    <div className="transcript-meta">
                                        <span>{activeCall}</span>
                                        <time dateTime={transcript.receivedAt}>
                                            {formatTranscriptTime(
                                                transcript.receivedAt,
                                            )}
                                        </time>
                                    </div>
                                    <p className="transcript-message">
                                        {transcript.message}
                                    </p>
                                </article>
                            ))
                        )}
                    </div>
                </section>
            </div>
        </main>
    );
}

function getNextSocketMessage(sampleIndexRef: { current: number }) {
    const message =
        MOCK_SOCKET_MESSAGES[
            sampleIndexRef.current % MOCK_SOCKET_MESSAGES.length
        ];

    sampleIndexRef.current += 1;
    return message;
}

function formatConnectionStatus(status: ConnectionStatus) {
    switch (status) {
        case "connected":
            return "WebSocket live";
        case "connecting":
            return "Connecting";
        case "error":
            return "Connection error";
        case "disconnected":
        default:
            return "Disconnected";
    }
}

function formatTranscriptTime(value: string) {
    return TIME_FORMATTER.format(new Date(value));
}

export default CallSessionPage;
