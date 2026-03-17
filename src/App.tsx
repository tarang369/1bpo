import { Link } from "react-router-dom";
import { QUESTION_ROUTES } from "./questionRoutes";

function App() {
    return (
        <main className="overview-page">
            <section className="page-hero">
                <div className="hero-copy panel">
                    <p className="eyebrow">Project overview</p>
                    <h2>Each question now lives on its own page.</h2>
                    <p className="hero-body">
                        Use the shared router to jump directly into any demo.
                        Each route is isolated so the transcript flow, Zustand
                        state, TanStack Query mutation, buffered socket demo,
                        tenant switcher, and chart visualization can be
                        reviewed independently.
                    </p>
                    <div className="hero-chips">
                        <span>Isolated question routes</span>
                        <span>Shared app shell</span>
                        <span>Focused demos</span>
                    </div>
                </div>

                <aside className="example-card panel">
                    <p className="eyebrow">What changed</p>
                    <pre>{`/question-1 -> Transcript demo
/question-2 -> Zustand + live transcript
/question-3 -> TanStack Query escalation
/question-4 -> Buffered WebSocket dashboard
/question-5 -> Account switcher dashboard
/question-6 -> Real-time chart`}</pre>
                    <p className="helper-text">
                        The overview stays lightweight so the actual demos remain
                        the primary pages.
                    </p>
                </aside>
            </section>

            <section className="call-grid" aria-label="Question pages">
                {QUESTION_ROUTES.map((route) => (
                    <article key={route.path} className="panel call-card">
                        <div className="call-card-heading">
                            <div>
                                <p className="eyebrow">{route.question}</p>
                                <h2>{route.title}</h2>
                            </div>
                            <span
                                className={`status-tag ${
                                    route.status === "Pending"
                                        ? "status-pill--connecting"
                                        : "status-tag--open"
                                }`}
                            >
                                {route.status}
                            </span>
                        </div>

                        <p className="call-summary">{route.description}</p>

                        <Link className="call-action-button" to={route.path}>
                            {route.status === "Pending"
                                ? "Open placeholder"
                                : "Open page"}
                        </Link>
                    </article>
                ))}
            </section>
        </main>
    );
}

export default App;
