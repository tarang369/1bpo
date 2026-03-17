import { create } from "zustand";

const MAX_TRANSCRIPTS = 50;

export type ConnectionStatus =
    | "disconnected"
    | "connecting"
    | "connected"
    | "error";

export type TranscriptEntry = {
    id: string;
    message: string;
    receivedAt: string;
};

type CallSessionState = {
    activeCall: string | null;
    transcripts: TranscriptEntry[];
    connectionStatus: ConnectionStatus;
    setActiveCall: (callId: string) => void;
    addTranscript: (message: string) => void;
    setConnectionStatus: (status: ConnectionStatus) => void;
    clearCall: () => void;
};

export const useCallSessionStore = create<CallSessionState>((set) => ({
    activeCall: null,
    transcripts: [],
    connectionStatus: "disconnected",
    setActiveCall: (callId) =>
        set((state) => ({
            activeCall: callId,
            transcripts: state.activeCall === callId ? state.transcripts : [],
        })),
    addTranscript: (message) =>
        set((state) => {
            if (state.activeCall === null) {
                return {};
            }

            const nextTranscript: TranscriptEntry = {
                id: createTranscriptId(state.activeCall),
                message,
                receivedAt: new Date().toISOString(),
            };

            return {
                transcripts: [...state.transcripts, nextTranscript].slice(
                    -MAX_TRANSCRIPTS,
                ),
            };
        }),
    setConnectionStatus: (status) => set({ connectionStatus: status }),
    clearCall: () =>
        set({
            activeCall: null,
            transcripts: [],
            connectionStatus: "disconnected",
        }),
}));

function createTranscriptId(callId: string) {
    if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
        return `${callId}-${crypto.randomUUID()}`;
    }

    return `${callId}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
