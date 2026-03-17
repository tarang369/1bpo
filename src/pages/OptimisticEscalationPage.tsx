import { useState } from "react";
import {
    useMutation,
    useQuery,
    useQueryClient,
} from "@tanstack/react-query";

type CallStatus = "Open" | "Escalated";
type FeedbackTone = "neutral" | "success" | "error";

type CallRecord = {
    id: string;
    caller: string;
    issue: string;
    owner: string;
    priority: string;
    status: CallStatus;
    demoOutcome: "success" | "error";
};

type EscalateContext = {
    previousCalls: CallRecord[];
};

const CALLS_QUERY_KEY = ["calls", "optimistic-demo"];

const DEMO_CALLS: CallRecord[] = [
    {
        id: "call_301",
        caller: "Aisha Patel",
        issue: "Billing dispute on annual renewal",
        owner: "Priya",
        priority: "High",
        status: "Open",
        demoOutcome: "success",
    },
    {
        id: "call_302",
        caller: "Marcus Reed",
        issue: "Payment gateway keeps timing out",
        owner: "Jordan",
        priority: "Medium",
        status: "Open",
        demoOutcome: "error",
    },
    {
        id: "call_303",
        caller: "Lina Gomez",
        issue: "Account lockout before product demo",
        owner: "Sam",
        priority: "Urgent",
        status: "Open",
        demoOutcome: "error",
    },
];

async function fetchCalls() {
    return DEMO_CALLS;
}

function wait(ms: number) {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function escalateCall(callId: string) {
    const matchingCall = DEMO_CALLS.find((call) => call.id === callId);

    await wait(700);

    if (matchingCall?.demoOutcome === "success") {
        return null;
    }

    throw new Error("Failed to escalate the call.");
}

function OptimisticEscalationPage() {
    const queryClient = useQueryClient();
    const [feedbackTone, setFeedbackTone] = useState<FeedbackTone>("neutral");
    const [feedbackMessage, setFeedbackMessage] = useState(
        "Click a button to see the optimistic update flow.",
    );

    const { data: calls = [] } = useQuery({
        queryKey: CALLS_QUERY_KEY,
        queryFn: fetchCalls,
        staleTime: Number.POSITIVE_INFINITY,
        gcTime: Number.POSITIVE_INFINITY,
        refetchOnMount: false,
        refetchOnWindowFocus: false,
    });

    const escalateMutation = useMutation<null, Error, string, EscalateContext>({
        mutationFn: escalateCall,
        onMutate: async (callId) => {
            setFeedbackTone("neutral");
            setFeedbackMessage(
                "The UI updated immediately. Saving the escalation in the background.",
            );

            await queryClient.cancelQueries({ queryKey: CALLS_QUERY_KEY });

            const previousCalls =
                queryClient.getQueryData<CallRecord[]>(CALLS_QUERY_KEY) ??
                DEMO_CALLS;

            // Keep a snapshot so the list can roll back if the POST request fails.
            queryClient.setQueryData<CallRecord[]>(
                CALLS_QUERY_KEY,
                previousCalls.map((call) =>
                    call.id === callId
                        ? { ...call, status: "Escalated" }
                        : call,
                ),
            );

            return { previousCalls };
        },
        onError: (_error, _callId, context) => {
            queryClient.setQueryData(
                CALLS_QUERY_KEY,
                context?.previousCalls ?? DEMO_CALLS,
            );

            setFeedbackTone("error");
            setFeedbackMessage(
                "The API request failed, so the status was reverted.",
            );
        },
        onSuccess: () => {
            setFeedbackTone("success");
            setFeedbackMessage(
                "The API confirmed the escalation, so the optimistic state stays.",
            );
        },
    });

    function handleEscalate(callId: string) {
        if (escalateMutation.isPending) {
            return;
        }

        escalateMutation.mutate(callId);
    }

    return (
        <main className="optimistic-page">
            <section className="optimistic-hero">
                <div className="panel optimistic-copy">
                    <p className="eyebrow">Question 3</p>
                    <h1>Escalation with TanStack Query.</h1>
                    <p className="hero-body">
                        This page marks a call as <strong>Escalated</strong>{" "}
                        right away, fires the API request in the background, and
                        restores the previous cache if the request fails.
                    </p>
                    <div className="hero-chips">
                        <span>Immediate UI update</span>
                        <span>Background mutation</span>
                        <span>Rollback on error</span>
                    </div>
                </div>

                <aside className="example-card panel optimistic-notes">
                    <p className="eyebrow">Mutation steps</p>
                    <pre>{`onMutate  -> cache snapshot + set status
mutationFn -> POST /api/calls/{id}/escalate
onError   -> restore previous calls`}</pre>
                    <p className="helper-text">
                        <code>call_301</code> is set to succeed so you can
                        compare a kept optimistic state against the rollback
                        cases.
                    </p>
                </aside>
            </section>

            <p className={`feedback-banner feedback-banner--${feedbackTone}`}>
                {feedbackMessage}
            </p>

            <section className="call-grid" aria-label="Calls available to escalate">
                {calls.map((call) => {
                    const isSavingThisCall =
                        escalateMutation.isPending &&
                        escalateMutation.variables === call.id;

                    return (
                        <article key={call.id} className="panel call-card">
                            <div className="call-card-heading">
                                <div>
                                    <p className="eyebrow">{call.id}</p>
                                    <h2>{call.caller}</h2>
                                </div>

                                <span
                                    className={`status-tag status-tag--${call.status.toLowerCase()}`}
                                >
                                    {isSavingThisCall ? "Saving..." : call.status}
                                </span>
                            </div>

                            <p className="call-summary">{call.issue}</p>

                            <dl className="call-meta">
                                <div>
                                    <dt>Owner</dt>
                                    <dd>{call.owner}</dd>
                                </div>
                                <div>
                                    <dt>Priority</dt>
                                    <dd>{call.priority}</dd>
                                </div>
                            </dl>

                            <button
                                type="button"
                                className="call-action-button"
                                disabled={
                                    call.status === "Escalated" ||
                                    escalateMutation.isPending
                                }
                                onClick={() => handleEscalate(call.id)}
                            >
                                {isSavingThisCall
                                    ? "Saving..."
                                    : call.status === "Escalated"
                                      ? "Escalated"
                                      : "Mark as Escalated"}
                            </button>
                        </article>
                    );
                })}
            </section>
        </main>
    );
}

export default OptimisticEscalationPage;
