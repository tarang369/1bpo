import { useSyncExternalStore } from "react";

export const MAX_TRANSCRIPT_MESSAGES = 300;

export type ConnectionState = "connecting" | "open" | "closed" | "error";

export type TranscriptSocketMessage = {
    type: "transcript";
    agentId: string;
    text: string;
    timestamp: number;
};

export type TranscriptEntry = TranscriptSocketMessage & {
    id: string;
};

export type TranscriptConnectionSnapshot = {
    connectionState: ConnectionState;
    errorMessage: string | null;
};

export type TranscriptStatsSnapshot = {
    lastMessageAt: number | null;
    messageCount: number;
    uniqueAgentCount: number;
};

type TranscriptStoreState = {
    messages: TranscriptEntry[];
    connection: TranscriptConnectionSnapshot;
    stats: TranscriptStatsSnapshot;
};

const EMPTY_MESSAGES: TranscriptEntry[] = [];

let storeState: TranscriptStoreState = {
    messages: EMPTY_MESSAGES,
    connection: {
        connectionState: "connecting",
        errorMessage: null,
    },
    stats: {
        lastMessageAt: null,
        messageCount: 0,
        uniqueAgentCount: 0,
    },
};

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
    };
}

function emitChange() {
    listeners.forEach((listener) => listener());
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

function countUniqueAgents(messages: TranscriptEntry[]) {
    return new Set(messages.map((message) => message.agentId)).size;
}

function buildStatsSnapshot(
    messages: TranscriptEntry[],
    lastMessageAt: number | null,
): TranscriptStatsSnapshot {
    return {
        lastMessageAt,
        messageCount: messages.length,
        uniqueAgentCount: countUniqueAgents(messages),
    };
}

function setStoreState(nextState: TranscriptStoreState) {
    if (
        nextState.messages === storeState.messages &&
        nextState.connection === storeState.connection &&
        nextState.stats === storeState.stats
    ) {
        return;
    }

    storeState = nextState;
    emitChange();
}

export function resetTranscriptSession() {
    setStoreState({
        messages: EMPTY_MESSAGES,
        connection: {
            connectionState: "connecting",
            errorMessage: null,
        },
        stats: {
            lastMessageAt: null,
            messageCount: 0,
            uniqueAgentCount: 0,
        },
    });
}

export function clearTranscriptMessages() {
    if (
        storeState.messages.length === 0 &&
        storeState.stats.lastMessageAt === null &&
        storeState.stats.messageCount === 0 &&
        storeState.stats.uniqueAgentCount === 0
    ) {
        return;
    }

    setStoreState({
        messages: EMPTY_MESSAGES,
        connection: storeState.connection,
        stats: {
            lastMessageAt: null,
            messageCount: 0,
            uniqueAgentCount: 0,
        },
    });
}

export function appendTranscriptBatch(batch: TranscriptEntry[]) {
    if (batch.length === 0) {
        return;
    }

    const nextMessages = appendMessages(storeState.messages, batch);
    const lastMessageAt = batch[batch.length - 1]?.timestamp ?? null;

    setStoreState({
        messages: nextMessages,
        connection: storeState.connection,
        stats: buildStatsSnapshot(nextMessages, lastMessageAt),
    });
}

export function setTranscriptConnection(
    connectionState: ConnectionState,
    errorMessage: string | null,
) {
    const currentConnection = storeState.connection;

    if (
        currentConnection.connectionState === connectionState &&
        currentConnection.errorMessage === errorMessage
    ) {
        return;
    }

    setStoreState({
        messages: storeState.messages,
        connection: {
            connectionState,
            errorMessage,
        },
        stats: storeState.stats,
    });
}

function getMessagesSnapshot() {
    return storeState.messages;
}

function getConnectionSnapshot() {
    return storeState.connection;
}

function getStatsSnapshot() {
    return storeState.stats;
}

export function useTranscriptMessages() {
    return useSyncExternalStore(
        subscribe,
        getMessagesSnapshot,
        getMessagesSnapshot,
    );
}

export function useTranscriptConnection() {
    return useSyncExternalStore(
        subscribe,
        getConnectionSnapshot,
        getConnectionSnapshot,
    );
}

export function useTranscriptStats() {
    return useSyncExternalStore(subscribe, getStatsSnapshot, getStatsSnapshot);
}
