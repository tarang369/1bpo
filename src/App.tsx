import {
    memo,
    startTransition,
    useDeferredValue,
    useEffect,
    useEffectEvent,
    useId,
    useRef,
    useState,
    type FormEvent,
    type UIEvent,
} from "react";
import "./App.css";

const DEFAULT_SOCKET_URL = "wss://echo.websocket.org";
const MAX_TRANSCRIPT_MESSAGES = 300;
const MAX_MESSAGE_TEXT_LENGTH = 2000;
const AUTO_SCROLL_THRESHOLD = 72;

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

type ConnectionState = "connecting" | "open" | "closed" | "error";

type TranscriptSocketMessage = {
    type: "transcript";
    agentId: string;
    text: string;
    timestamp: number;
};

type TranscriptEntry = TranscriptSocketMessage & {
    id: string;
};

function App() {
    const [socketUrl, setSocketUrl] = useState(DEFAULT_SOCKET_URL);
    const [sessionKey, setSessionKey] = useState(0);

    const {
        connectionState,
        errorMessage,
        lastMessageAt,
        messages,
        clearMessages,
    } = useTranscriptStream(socketUrl, sessionKey);

    const visibleMessages = useDeferredValue(messages);
    const uniqueAgentCount = countUniqueAgents(messages);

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
                    <p className="eyebrow">Single-page demo</p>
                    <h1>
                        Live call transcript built for continuous WebSocket
                        updates.
                    </h1>
                    <p className="hero-body">
                        Incoming transcript events are validated, buffered into
                        animation frames, and committed with low-priority React
                        updates so the UI stays smooth while text keeps flowing.
                    </p>
                    <div className="hero-chips">
                        <span>Native WebSocket client</span>
                        <span>Typed transcript contract</span>
                        <span>Memoized transcript rows</span>
                        <span>Buffered render batches</span>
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
                    connectionState={connectionState}
                    currentUrl={socketUrl}
                    errorMessage={errorMessage}
                    lastMessageAt={lastMessageAt}
                    messageCount={messages.length}
                    onClear={clearMessages}
                    onConnect={handleConnect}
                    onReconnect={handleReconnect}
                    uniqueAgentCount={uniqueAgentCount}
                />

                <TranscriptPanel
                    connectionState={connectionState}
                    messages={visibleMessages}
                    totalMessages={messages.length}
                />
            </section>
        </main>
    );
}

function useTranscriptStream(socketUrl: string, sessionKey: number) {
    const [messages, setMessages] = useState<TranscriptEntry[]>([]);
    const [connectionState, setConnectionState] =
        useState<ConnectionState>("connecting");
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [lastMessageAt, setLastMessageAt] = useState<number | null>(null);

    const pendingMessagesRef = useRef<TranscriptEntry[]>([]);
    const animationFrameRef = useRef<number | null>(null);
    const nextMessageIdRef = useRef(0);

    const flushPendingMessages = useEffectEvent(() => {
        animationFrameRef.current = null;

        if (pendingMessagesRef.current.length === 0) {
            return;
        }

        const batch = pendingMessagesRef.current;
        pendingMessagesRef.current = [];

        startTransition(() => {
            setMessages((current) => appendMessages(current, batch));
            setLastMessageAt(batch[batch.length - 1]?.timestamp ?? null);
        });
    });

    const enqueueMessage = useEffectEvent(
        (message: TranscriptSocketMessage) => {
            pendingMessagesRef.current.push({
                ...message,
                id: `${message.agentId}-${message.timestamp}-${nextMessageIdRef.current}`,
            });

            nextMessageIdRef.current += 1;

            if (animationFrameRef.current === null) {
                animationFrameRef.current = window.requestAnimationFrame(() => {
                    flushPendingMessages();
                });
            }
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
            setErrorMessage(null);
        },
    );

    useEffect(() => {
        pendingMessagesRef.current = [];
        nextMessageIdRef.current = 0;

        if (animationFrameRef.current !== null) {
            window.cancelAnimationFrame(animationFrameRef.current);
            animationFrameRef.current = null;
        }

        setMessages([]);
        setLastMessageAt(null);
        setErrorMessage(null);
        setConnectionState("connecting");

        const normalizedUrl = socketUrl.trim();

        if (normalizedUrl.length === 0) {
            setConnectionState("error");
            setErrorMessage("Enter a WebSocket URL to start streaming.");
            return;
        }

        let isCurrentConnection = true;
        let socket: WebSocket;

        try {
            socket = new WebSocket(normalizedUrl);
        } catch {
            setConnectionState("error");
            setErrorMessage(
                "Invalid WebSocket URL. Use a ws:// or wss:// address.",
            );
            return;
        }

        socket.addEventListener("open", () => {
            if (!isCurrentConnection) {
                return;
            }
            // Send an example message to the server on connect so users can see how to format their transcript events. This is optional and can be removed
            // if the server doesn't expect any client messages.
            socket.send(EXAMPLE_MESSAGE);

            setConnectionState("open");
            setErrorMessage(null);
        });

        socket.addEventListener("message", handleSocketMessage);

        socket.addEventListener("close", (event) => {
            if (!isCurrentConnection) {
                return;
            }

            setConnectionState("closed");

            if (!event.wasClean && event.code !== 1000) {
                setErrorMessage(
                    "The transcript stream closed unexpectedly. Verify the server and URL.",
                );
            }
        });

        socket.addEventListener("error", () => {
            if (!isCurrentConnection) {
                return;
            }

            setConnectionState("error");
            setErrorMessage(
                "WebSocket error. Verify the server is reachable and sending transcript JSON.",
            );
        });

        return () => {
            isCurrentConnection = false;

            if (animationFrameRef.current !== null) {
                window.cancelAnimationFrame(animationFrameRef.current);
                animationFrameRef.current = null;
            }

            pendingMessagesRef.current = [];
            socket.close(1000, "Closing transcript demo connection");
        };
    }, [sessionKey, socketUrl]);

    function clearMessages() {
        pendingMessagesRef.current = [];

        if (animationFrameRef.current !== null) {
            window.cancelAnimationFrame(animationFrameRef.current);
            animationFrameRef.current = null;
        }

        setMessages([]);
        setLastMessageAt(null);
    }

    return {
        clearMessages,
        connectionState,
        errorMessage,
        lastMessageAt,
        messages,
    };
}

type ConnectionPanelProps = {
    connectionState: ConnectionState;
    currentUrl: string;
    errorMessage: string | null;
    lastMessageAt: number | null;
    messageCount: number;
    onClear: () => void;
    onConnect: (nextUrl: string) => void;
    onReconnect: () => void;
    uniqueAgentCount: number;
};

function ConnectionPanel({
    connectionState,
    currentUrl,
    errorMessage,
    lastMessageAt,
    messageCount,
    onClear,
    onConnect,
    onReconnect,
    uniqueAgentCount,
}: ConnectionPanelProps) {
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
                    <h2>Transcript stream</h2>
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

            <p className="helper-text">
                The feed batches incoming events per animation frame, trims
                oversized text payloads, and keeps only the newest transcript
                lines to control memory growth during long calls.
            </p>
        </aside>
    );
}

type TranscriptPanelProps = {
    connectionState: ConnectionState;
    messages: TranscriptEntry[];
    totalMessages: number;
};

const TranscriptPanel = memo(function TranscriptPanel({
    connectionState,
    messages,
    totalMessages,
}: TranscriptPanelProps) {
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
        <section className="transcript-panel panel">
            <div className="panel-heading-row">
                <div>
                    <p className="eyebrow">Live transcript</p>
                    <h2>Incoming call text</h2>
                </div>
                <p className="panel-summary">
                    {totalMessages > 0
                        ? `${totalMessages} transcript lines captured`
                        : describeEmptyState(connectionState)}
                </p>
            </div>

            <div
                ref={scrollerRef}
                className="transcript-scroll-region"
                onScroll={handleScroll}
                role="log"
                aria-live="polite"
                aria-relevant="additions text"
            >
                {messages.length === 0 ? (
                    <EmptyTranscriptState connectionState={connectionState} />
                ) : (
                    <div className="transcript-list">
                        {messages.map((message) => (
                            <TranscriptLine
                                key={message.id}
                                message={message}
                            />
                        ))}
                    </div>
                )}
            </div>

            <p className="helper-text transcript-footer">
                Older rows stay memoized while new rows append, so the log keeps
                moving without repainting the full transcript on every message.
            </p>
        </section>
    );
});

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

function appendMessages(
    current: TranscriptEntry[],
    incoming: TranscriptEntry[],
) {
    const nextMessages = current.concat(incoming);

    if (nextMessages.length <= MAX_TRANSCRIPT_MESSAGES) {
        return nextMessages;
    }

    return nextMessages.slice(nextMessages.length - MAX_TRANSCRIPT_MESSAGES);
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

function countUniqueAgents(messages: TranscriptEntry[]) {
    return new Set(messages.map((message) => message.agentId)).size;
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

export default App;
