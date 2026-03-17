import {
    memo,
    useDeferredValue,
    useEffect,
    useEffectEvent,
    useId,
    useRef,
    useState,
    type FormEvent,
    type UIEvent,
} from "react";
import {
    MAX_TRANSCRIPT_MESSAGES,
    appendTranscriptBatch,
    clearTranscriptMessages,
    resetTranscriptSession,
    setTranscriptConnection,
    type ConnectionState,
    type TranscriptEntry,
    type TranscriptSocketMessage,
    useTranscriptConnection,
    useTranscriptMessages,
    useTranscriptStats,
} from "../transcriptStore";

const DEFAULT_SOCKET_URL = "wss://echo.websocket.org";
const MAX_MESSAGE_TEXT_LENGTH = 2000;
const AUTO_SCROLL_THRESHOLD = 72;
const SOCKET_FLUSH_INTERVAL_MS = 100;
const MAX_PENDING_MESSAGES = MAX_TRANSCRIPT_MESSAGES;

const EXAMPLE_MESSAGE = `{
  "type": "transcript",
  "agentId": "agent_101",
  "text": "Hello, thank you for calling support",
  "timestamp": 1710002222
}`;

const TIME_FORMATTER = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
});

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
});

type TranscriptDemoPageProps = {
    questionLabel?: string;
};

function TranscriptDemoPage({
    questionLabel = "Question 1",
}: TranscriptDemoPageProps) {
    const [socketUrl, setSocketUrl] = useState(DEFAULT_SOCKET_URL);
    const [sessionKey, setSessionKey] = useState(0);

    const clearMessages = useTranscriptStream(socketUrl, sessionKey);

    function handleConnect(nextUrl: string) {
        const normalizedUrl = nextUrl.trim();

        if (normalizedUrl.length === 0) {
            return;
        }

        setSocketUrl(normalizedUrl);
        setSessionKey((current) => current + 1);
    }

    function handleReconnect() {
        setSessionKey((current) => current + 1);
    }

    return (
        <main className="transcript-page">
            <section className="page-hero">
                <div className="hero-copy panel">
                    <p className="eyebrow">{questionLabel}</p>
                    <h2>
                        Live call transcript built for continuous WebSocket
                        updates.
                    </h2>
                    <p className="hero-body">
                        Incoming transcript events are validated, buffered into
                        100ms flush windows, and published through an external
                        store so only subscribed UI slices rerender while text
                        keeps flowing.
                    </p>
                    <div className="hero-chips">
                        <span>Native WebSocket client</span>
                        <span>Typed transcript contract</span>
                        <span>Memoized transcript rows</span>
                        <span>External store subscriptions</span>
                    </div>
                </div>

                <aside
                    className="example-card panel"
                    aria-label="Example transcript payload"
                >
                    <p className="eyebrow">Accepted payload</p>
                    <pre>{EXAMPLE_MESSAGE}</pre>
                    <p className="helper-text">
                        Only messages matching this shape are appended to the
                        log.
                    </p>
                </aside>
            </section>

            <section className="workspace-grid">
                <ConnectionPanel
                    currentUrl={socketUrl}
                    onClear={clearMessages}
                    onConnect={handleConnect}
                    onReconnect={handleReconnect}
                />

                <TranscriptPanel />
            </section>
        </main>
    );
}

function useTranscriptStream(socketUrl: string, sessionKey: number) {
    const pendingMessagesRef = useRef<TranscriptEntry[]>([]);
    const flushTimerRef = useRef<number | null>(null);
    const nextMessageIdRef = useRef(0);

    const cancelFlushTimer = useEffectEvent(() => {
        if (flushTimerRef.current === null) {
            return;
        }

        window.clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
    });

    const flushPendingMessages = useEffectEvent(() => {
        cancelFlushTimer();

        if (pendingMessagesRef.current.length === 0) {
            return;
        }

        const batch = pendingMessagesRef.current;
        pendingMessagesRef.current = [];

        appendTranscriptBatch(batch);
    });

    const scheduleFlush = useEffectEvent(() => {
        if (flushTimerRef.current !== null) {
            return;
        }

        // Flush bursts on a fixed cadence instead of per message.
        flushTimerRef.current = window.setTimeout(() => {
            flushPendingMessages();
        }, SOCKET_FLUSH_INTERVAL_MS);
    });

    const enqueueMessage = useEffectEvent(
        (message: TranscriptSocketMessage) => {
            pendingMessagesRef.current.push({
                ...message,
                id: `${message.agentId}-${message.timestamp}-${nextMessageIdRef.current}`,
            });

            nextMessageIdRef.current += 1;

            if (pendingMessagesRef.current.length > MAX_PENDING_MESSAGES) {
                // Keep the newest burst if the tab gets throttled.
                pendingMessagesRef.current.splice(
                    0,
                    pendingMessagesRef.current.length - MAX_PENDING_MESSAGES,
                );
            }

            scheduleFlush();
        },
    );

    const handleSocketMessage = useEffectEvent(
        (event: MessageEvent<unknown>) => {
            if (typeof event.data !== "string") {
                return;
            }

            const parsedMessage = parseTranscriptMessage(event.data);

            if (parsedMessage === null) {
                return;
            }

            enqueueMessage(parsedMessage);
        },
    );

    const clearMessages = useEffectEvent(() => {
        pendingMessagesRef.current = [];
        cancelFlushTimer();

        clearTranscriptMessages();
    });

    useEffect(() => {
        pendingMessagesRef.current = [];
        nextMessageIdRef.current = 0;
        cancelFlushTimer();

        resetTranscriptSession();

        const normalizedUrl = socketUrl.trim();

        if (normalizedUrl.length === 0) {
            setTranscriptConnection(
                "error",
                "Enter a WebSocket URL to start streaming.",
            );
            return;
        }

        let isCurrentConnection = true;
        let socket: WebSocket;

        try {
            socket = new WebSocket(normalizedUrl);
        } catch {
            setTranscriptConnection(
                "error",
                "Invalid WebSocket URL. Use a ws:// or wss:// address.",
            );
            return;
        }

        socket.addEventListener("open", () => {
            if (!isCurrentConnection) {
                return;
            }

            // Send an example message to the server on connect so users can see
            // how to format transcript events. This is optional and can be
            // removed if the server doesn't expect client messages.
            socket.send(EXAMPLE_MESSAGE);

            setTranscriptConnection("open", null);
        });

        socket.addEventListener("message", handleSocketMessage);

        socket.addEventListener("close", (event) => {
            if (!isCurrentConnection) {
                return;
            }

            if (!event.wasClean && event.code !== 1000) {
                setTranscriptConnection(
                    "closed",
                    "The transcript stream closed unexpectedly. Verify the server and URL.",
                );
                return;
            }

            setTranscriptConnection("closed", null);
        });

        socket.addEventListener("error", () => {
            if (!isCurrentConnection) {
                return;
            }

            setTranscriptConnection(
                "error",
                "WebSocket error. Verify the server is reachable and sending transcript JSON.",
            );
        });

        return () => {
            isCurrentConnection = false;
            cancelFlushTimer();
            pendingMessagesRef.current = [];
            socket.close(1000, "Closing transcript demo connection");
        };
    }, [sessionKey, socketUrl]);

    return clearMessages;
}

type ConnectionPanelProps = {
    currentUrl: string;
    onClear: () => void;
    onConnect: (nextUrl: string) => void;
    onReconnect: () => void;
};

function ConnectionPanel({
    currentUrl,
    onClear,
    onConnect,
    onReconnect,
}: ConnectionPanelProps) {
    const { connectionState, errorMessage } = useTranscriptConnection();
    const inputId = useId();
    const [draftUrl, setDraftUrl] = useState(currentUrl);

    useEffect(() => {
        setDraftUrl(currentUrl);
    }, [currentUrl]);

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        const normalizedUrl = draftUrl.trim();

        if (normalizedUrl.length === 0) {
            return;
        }

        if (normalizedUrl === currentUrl) {
            onReconnect();
            return;
        }

        onConnect(normalizedUrl);
    }

    return (
        <aside className="connection-panel panel">
            <div className="panel-heading-row">
                <div>
                    <p className="eyebrow">Connection</p>
                    <h3>Transcript stream</h3>
                </div>
                <span className={`status-pill status-pill--${connectionState}`}>
                    {formatConnectionState(connectionState)}
                </span>
            </div>

            <form className="connection-form" onSubmit={handleSubmit}>
                <label htmlFor={inputId}>WebSocket URL</label>
                <input
                    id={inputId}
                    name="socketUrl"
                    type="text"
                    value={draftUrl}
                    onChange={(event) => setDraftUrl(event.target.value)}
                    placeholder="ws://localhost:8080/transcripts"
                    inputMode="url"
                    autoComplete="off"
                    spellCheck={false}
                />

                <div className="connection-actions">
                    <button type="submit">Connect</button>
                    <button
                        type="button"
                        className="secondary-button"
                        onClick={onReconnect}
                    >
                        Reconnect
                    </button>
                    <button
                        type="button"
                        className="ghost-button"
                        onClick={onClear}
                    >
                        Clear feed
                    </button>
                </div>
            </form>

            {errorMessage !== null ? (
                <p className="error-banner">{errorMessage}</p>
            ) : null}

            <ConnectionStats />

            <p className="helper-text">
                The feed batches incoming events every 100ms, trims oversized
                text payloads, and keeps only the newest transcript lines to
                control memory growth during long calls.
            </p>
        </aside>
    );
}

const ConnectionStats = memo(function ConnectionStats() {
    const { lastMessageAt, messageCount, uniqueAgentCount } =
        useTranscriptStats();

    return (
        <div className="stats-grid" aria-label="Transcript stream stats">
            <div className="stat-card">
                <span className="stat-label">Messages</span>
                <strong>{messageCount}</strong>
            </div>
            <div className="stat-card">
                <span className="stat-label">Agents</span>
                <strong>{uniqueAgentCount}</strong>
            </div>
            <div className="stat-card">
                <span className="stat-label">Last event</span>
                <strong>{formatRelativeTimestamp(lastMessageAt)}</strong>
            </div>
            <div className="stat-card">
                <span className="stat-label">Buffered log</span>
                <strong>Last {MAX_TRANSCRIPT_MESSAGES}</strong>
            </div>
        </div>
    );
});

const TranscriptPanel = memo(function TranscriptPanel() {
    return (
        <section className="transcript-panel panel">
            <TranscriptPanelHeader />
            <TranscriptLog />
            <p className="helper-text transcript-footer">
                Older rows stay memoized while new rows append, so the log keeps
                moving without repainting the full transcript on every message.
            </p>
        </section>
    );
});

const TranscriptPanelHeader = memo(function TranscriptPanelHeader() {
    const { connectionState } = useTranscriptConnection();
    const { messageCount } = useTranscriptStats();

    return (
        <div className="panel-heading-row">
            <div>
                <p className="eyebrow">Live transcript</p>
                <h3>Incoming call text</h3>
            </div>
            <p className="panel-summary">
                {messageCount > 0
                    ? `${messageCount} transcript lines captured`
                    : describeEmptyState(connectionState)}
            </p>
        </div>
    );
});

const TranscriptLog = memo(function TranscriptLog() {
    const liveMessages = useTranscriptMessages();
    const messages = useDeferredValue(liveMessages);
    const scrollerRef = useRef<HTMLDivElement | null>(null);
    const shouldAutoScrollRef = useRef(true);

    useEffect(() => {
        const scroller = scrollerRef.current;

        if (scroller === null || !shouldAutoScrollRef.current) {
            return;
        }

        scroller.scrollTop = scroller.scrollHeight;
    }, [messages.length]);

    function handleScroll(event: UIEvent<HTMLDivElement>) {
        const scroller = event.currentTarget;
        const distanceFromBottom =
            scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;

        shouldAutoScrollRef.current =
            distanceFromBottom < AUTO_SCROLL_THRESHOLD;
    }

    return (
        <div
            ref={scrollerRef}
            className="transcript-scroll-region"
            onScroll={handleScroll}
            role="log"
            aria-live="polite"
            aria-relevant="additions text"
        >
            {messages.length === 0 ? (
                <EmptyTranscriptStateContainer />
            ) : (
                <div className="transcript-list">
                    {messages.map((message) => (
                        <TranscriptLine key={message.id} message={message} />
                    ))}
                </div>
            )}
        </div>
    );
});

const EmptyTranscriptStateContainer = memo(
    function EmptyTranscriptStateContainer() {
        const { connectionState } = useTranscriptConnection();

        return <EmptyTranscriptState connectionState={connectionState} />;
    },
);

const TranscriptLine = memo(function TranscriptLine({
    message,
}: {
    message: TranscriptEntry;
}) {
    return (
        <article className="transcript-line">
            <div className="transcript-line-meta">
                <span className="agent-chip">{message.agentId}</span>
                <time
                    dateTime={new Date(message.timestamp * 1000).toISOString()}
                >
                    {TIME_FORMATTER.format(new Date(message.timestamp * 1000))}
                </time>
            </div>
            <p>{message.text}</p>
        </article>
    );
});

function EmptyTranscriptState({
    connectionState,
}: {
    connectionState: ConnectionState;
}) {
    return (
        <div className="empty-state">
            <p className="eyebrow">Waiting for transcript data</p>
            <h3>{emptyStateHeading(connectionState)}</h3>
            <p>
                Connect this demo page to a WebSocket that emits transcript
                events and each valid message will append here in order.
            </p>
        </div>
    );
}

function parseTranscriptMessage(rawMessage: string) {
    try {
        const parsedMessage: unknown = JSON.parse(rawMessage);

        if (!isTranscriptSocketMessage(parsedMessage)) {
            return null;
        }

        const normalizedText = parsedMessage.text
            .trim()
            .slice(0, MAX_MESSAGE_TEXT_LENGTH);

        if (normalizedText.length === 0) {
            return null;
        }

        return {
            ...parsedMessage,
            text: normalizedText,
        };
    } catch {
        return null;
    }
}

function isTranscriptSocketMessage(
    value: unknown,
): value is TranscriptSocketMessage {
    if (typeof value !== "object" || value === null) {
        return false;
    }

    const candidate = value as Partial<
        Record<keyof TranscriptSocketMessage, unknown>
    >;

    return (
        candidate.type === "transcript" &&
        typeof candidate.agentId === "string" &&
        typeof candidate.text === "string" &&
        typeof candidate.timestamp === "number" &&
        Number.isFinite(candidate.timestamp)
    );
}

function formatConnectionState(connectionState: ConnectionState) {
    switch (connectionState) {
        case "connecting":
            return "Connecting";
        case "open":
            return "Live";
        case "closed":
            return "Closed";
        case "error":
            return "Error";
        default:
            return "Connecting";
    }
}

function formatRelativeTimestamp(timestamp: number | null) {
    if (timestamp === null) {
        return "Waiting";
    }

    return DATE_TIME_FORMATTER.format(new Date(timestamp * 1000));
}

function emptyStateHeading(connectionState: ConnectionState) {
    switch (connectionState) {
        case "connecting":
            return "Opening the transcript stream";
        case "open":
            return "The socket is live, waiting for the first line";
        case "closed":
            return "The stream is offline";
        case "error":
            return "The stream needs attention";
        default:
            return "Opening the transcript stream";
    }
}

function describeEmptyState(connectionState: ConnectionState) {
    switch (connectionState) {
        case "connecting":
            return "Connecting to the transcript server";
        case "open":
            return "Listening for transcript messages";
        case "closed":
            return "Connection closed";
        case "error":
            return "Connection issue detected";
        default:
            return "Preparing transcript view";
    }
}

export default TranscriptDemoPage;
