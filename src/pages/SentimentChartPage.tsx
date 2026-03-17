import { useEffect, useState } from "react";
import {
    CartesianGrid,
    Line,
    LineChart,
    ReferenceLine,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";

const INITIAL_SENTIMENT_DATA = [
    { time: "10:01", sentiment: 0.3 },
    { time: "10:02", sentiment: 0.6 },
    { time: "10:03", sentiment: -0.2 },
];

const SENTIMENT_SEQUENCE = [0.42, 0.18, -0.14, 0.58, 0.24, -0.36, 0.67, 0.11];
const MAX_VISIBLE_POINTS = 18;
const SOCKET_INTERVAL_MS = 2200;

const EXAMPLE_SENTIMENT_MESSAGE = `{
  "type": "sentiment",
  "time": "10:04",
  "sentiment": 0.42
}`;

const EVENT_TIME_FORMATTER = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
});

type ChartConnectionState = "connecting" | "open";

type SentimentPoint = {
    time: string;
    sentiment: number;
};

function SentimentChartPage() {
    const { connectionState, lastUpdatedAt, points } = useSentimentSocketDemo();
    const latestPoint = points[points.length - 1];

    return (
        <main className="sentiment-page">
            <section className="page-hero">
                <div className="hero-copy panel">
                    <p className="eyebrow">Question 6</p>
                    <h2>Real-Time Chart Visualization for live calls.</h2>
                    <p className="hero-body">
                        This page assumes sentiment packets arrive from a
                        websocket and keeps a rolling line chart in sync as each
                        new event comes in.
                    </p>
                    <div className="hero-chips">
                        <span>Recharts line chart</span>
                        <span>WebSocket-style updates</span>
                        <span>Responsive layout</span>
                    </div>
                </div>

                <aside
                    className="example-card panel"
                    aria-label="Example sentiment socket payload"
                >
                    <p className="eyebrow">Socket payload</p>
                    <pre>{EXAMPLE_SENTIMENT_MESSAGE}</pre>
                    <p className="helper-text">
                        The hook below simulates this payload shape so the chart
                        behaves like a live dashboard widget.
                    </p>
                </aside>
            </section>

            <section className="chart-panel panel">
                <div className="panel-heading-row">
                    <div>
                        <p className="eyebrow">Live sentiment</p>
                        <h3>Call sentiment over time</h3>
                    </div>
                    <span className={`status-pill status-pill--${connectionState}`}>
                        {connectionState === "open" ? "Live" : "Connecting"}
                    </span>
                </div>

                <div className="sentiment-stats" aria-label="Sentiment stats">
                    <div className="stat-card">
                        <span className="stat-label">Latest score</span>
                        <strong
                            className={`sentiment-value ${sentimentToneClassName(latestPoint.sentiment)}`}
                        >
                            {latestPoint.sentiment.toFixed(2)}
                        </strong>
                    </div>
                    <div className="stat-card">
                        <span className="stat-label">Visible points</span>
                        <strong>{points.length}</strong>
                    </div>
                    <div className="stat-card">
                        <span className="stat-label">Last socket event</span>
                        <strong>{formatLastUpdate(lastUpdatedAt)}</strong>
                    </div>
                </div>

                <div className="sentiment-chart-wrap">
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                            data={points}
                            margin={{ top: 12, right: 12, bottom: 8, left: 0 }}
                        >
                            <CartesianGrid
                                stroke="rgba(81, 60, 44, 0.12)"
                                strokeDasharray="4 4"
                            />
                            <XAxis
                                dataKey="time"
                                tickLine={false}
                                axisLine={false}
                                tick={{ fill: "#62574b", fontSize: 12 }}
                            />
                            <YAxis
                                domain={[-1, 1]}
                                ticks={[-1, -0.5, 0, 0.5, 1]}
                                tickLine={false}
                                axisLine={false}
                                tick={{ fill: "#62574b", fontSize: 12 }}
                            />
                            <Tooltip
                                formatter={(value: number | string) =>
                                    typeof value === "number"
                                        ? value.toFixed(2)
                                        : value
                                }
                                contentStyle={{
                                    borderRadius: "16px",
                                    border: "1px solid rgba(81, 60, 44, 0.12)",
                                    backgroundColor: "rgba(255, 251, 246, 0.96)",
                                }}
                            />
                            <ReferenceLine
                                y={0}
                                stroke="rgba(81, 60, 44, 0.25)"
                                strokeDasharray="3 3"
                            />
                            <Line
                                type="monotone"
                                dataKey="sentiment"
                                stroke="#c45f2d"
                                strokeWidth={3}
                                dot={false}
                                activeDot={{ r: 5, fill: "#96461f" }}
                            />
                        </LineChart>
                    </ResponsiveContainer>
                </div>

                <p className="helper-text">
                    A new mock websocket event is pushed every{" "}
                    {SOCKET_INTERVAL_MS / 1000} seconds, and the chart keeps the
                    latest {MAX_VISIBLE_POINTS} points so updates stay simple
                    and efficient.
                </p>
            </section>
        </main>
    );
}

function useSentimentSocketDemo() {
    const [points, setPoints] = useState<SentimentPoint[]>(INITIAL_SENTIMENT_DATA);
    const [connectionState, setConnectionState] =
        useState<ChartConnectionState>("connecting");
    const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);

    useEffect(() => {
        const openTimerId = window.setTimeout(() => {
            setConnectionState("open");
        }, 500);

        // This simulates receiving fresh sentiment events from a websocket.
        const socket = createMockSentimentSocket((nextPoint) => {
            setPoints((current) =>
                current.concat(nextPoint).slice(-MAX_VISIBLE_POINTS),
            );
            setLastUpdatedAt(Date.now());
        });

        return () => {
            window.clearTimeout(openTimerId);
            socket.close();
        };
    }, []);

    return {
        connectionState,
        lastUpdatedAt,
        points,
    };
}

function createMockSentimentSocket(
    onMessage: (nextPoint: SentimentPoint) => void,
) {
    let nextSequence = INITIAL_SENTIMENT_DATA.length;
    let nextSentimentIndex = 0;

    const intervalId = window.setInterval(() => {
        onMessage({
            time: formatTimeLabel(nextSequence),
            sentiment: SENTIMENT_SEQUENCE[
                nextSentimentIndex % SENTIMENT_SEQUENCE.length
            ],
        });

        nextSequence += 1;
        nextSentimentIndex += 1;
    }, SOCKET_INTERVAL_MS);

    return {
        close() {
            window.clearInterval(intervalId);
        },
    };
}

function formatTimeLabel(sequence: number) {
    const baseHour = 10;
    const baseMinute = 1;
    const totalMinutes = baseHour * 60 + baseMinute + sequence;
    const hours = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
    const minutes = String(totalMinutes % 60).padStart(2, "0");

    return `${hours}:${minutes}`;
}

function formatLastUpdate(timestamp: number | null) {
    if (timestamp === null) {
        return "Waiting";
    }

    return EVENT_TIME_FORMATTER.format(new Date(timestamp));
}

function sentimentToneClassName(sentiment: number) {
    if (sentiment > 0.15) {
        return "sentiment-value--positive";
    }

    if (sentiment < -0.15) {
        return "sentiment-value--negative";
    }

    return "sentiment-value--neutral";
}

export default SentimentChartPage;
