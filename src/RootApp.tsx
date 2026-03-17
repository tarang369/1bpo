import "./App.css";

import { NavLink, Navigate, Route, Routes } from "react-router-dom";

import App from "./App";
import { QUESTION_ROUTES } from "./questionRoutes";
import AccountSwitcherPage from "./pages/AccountSwitcherPage";
import CallSessionPage from "./pages/CallSessionPage";
import OptimisticEscalationPage from "./pages/OptimisticEscalationPage";
import QuestionPlaceholderPage from "./pages/QuestionPlaceholderPage";
import SentimentChartPage from "./pages/SentimentChartPage";
import TranscriptDemoPage from "./pages/TranscriptDemoPage";

function getRouteLinkClassName({
    isActive,
}: {
    isActive: boolean;
}) {
    return isActive ? "route-link route-link--active" : "route-link";
}

function RootApp() {
    return (
        <div className="app-shell">
            <header className="app-header panel">
                <div className="app-header-copy">
                    <p className="eyebrow">React scenarios</p>
                    <h1>Support dashboard exercises</h1>
                    <p className="hero-body">
                        Every question is separated into its own route so the
                        demos can be reviewed independently without nested page
                        routing.
                    </p>
                </div>

                <nav className="route-nav" aria-label="Question pages">
                    <NavLink to="/" end className={getRouteLinkClassName}>
                        <span>Overview</span>
                        <small>All questions</small>
                    </NavLink>

                    {QUESTION_ROUTES.map((route) => (
                        <NavLink
                            key={route.path}
                            to={route.path}
                            className={getRouteLinkClassName}
                        >
                            <span>{route.question}</span>
                            <small>{route.title}</small>
                        </NavLink>
                    ))}
                </nav>
            </header>

            <Routes>
                <Route path="/" element={<App />} />
                <Route path="/question-1" element={<TranscriptDemoPage />} />
                <Route path="/question-2" element={<CallSessionPage />} />
                <Route
                    path="/question-3"
                    element={<OptimisticEscalationPage />}
                />
                <Route
                    path="/question-4"
                    element={<QuestionPlaceholderPage />}
                />
                <Route path="/question-5" element={<AccountSwitcherPage />} />
                <Route path="/question-6" element={<SentimentChartPage />} />
                <Route path="*" element={<Navigate replace to="/" />} />
            </Routes>
        </div>
    );
}

export default RootApp;
