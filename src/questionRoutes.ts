export type QuestionRoute = {
    path: string;
    question: string;
    title: string;
    description: string;
    status: "Ready" | "Pending";
};

export const QUESTION_ROUTES: QuestionRoute[] = [
    {
        path: "/question-1",
        question: "Question 1",
        title: "Transcript Demo",
        description:
            "A dedicated live transcript page driven by a WebSocket stream.",
        status: "Ready",
    },
    {
        path: "/question-2",
        question: "Question 2",
        title: "Zustand State Management",
        description:
            "A live transcript session powered by a shared Zustand store.",
        status: "Ready",
    },
    {
        path: "/question-3",
        question: "Question 3",
        title: "Escalation with TanStack Query",
        description:
            "An optimistic escalation flow with rollback behavior on errors.",
        status: "Ready",
    },
    {
        path: "/question-4",
        question: "Question 4",
        title: "Buffered WebSocket Dashboard",
        description:
            "A high-throughput transcript dashboard with buffered WebSocket flushes.",
        status: "Ready",
    },
    {
        path: "/question-5",
        question: "Question 5",
        title: "Multi-Tenant Account Switcher",
        description:
            "A tenant-aware dashboard with a navbar switcher on top.",
        status: "Ready",
    },
    {
        path: "/question-6",
        question: "Question 6",
        title: "Real-Time Chart Visualization",
        description:
            "A live sentiment chart that updates like a streaming dashboard widget.",
        status: "Ready",
    },
];
