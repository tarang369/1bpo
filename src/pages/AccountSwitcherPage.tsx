import { AccountSwitcher } from "../components/AccountSwitcher";
import { useAccountStore, useCurrentAccount } from "../stores/accountStore";

function AccountSwitcherPage() {
    const availableAccounts = useAccountStore(
        (state) => state.availableAccounts,
    );
    const currentAccountId = useAccountStore((state) => state.currentAccountId);
    const currentAccount = useCurrentAccount();

    if (currentAccount === null) {
        return null;
    }

    const utilizationShare = Math.min(
        96,
        Math.round((currentAccount.projects / currentAccount.members) * 100),
    );
    const workflowCoverage = Math.min(99, currentAccount.projects * 9);
    const monthlyTickets = currentAccount.members * 6;

    return (
        <main className="tenant-page">
            <header className="panel tenant-navbar">
                <div className="tenant-brand">
                    <p className="eyebrow">Question 5</p>
                    <h2>Multi-Tenant Account Switcher</h2>
                    <p className="page-copy">
                        The navbar switcher updates the active tenant in
                        Zustand, and the dashboard below reacts immediately to
                        the shared account context.
                    </p>
                </div>

                <div className="tenant-toolbar">
                    <div className="tenant-context">
                        <span className="status-badge status-badge--connected">
                            Active tenant
                        </span>
                        <p className="status-copy">{currentAccount.name}</p>
                    </div>
                    <AccountSwitcher />
                </div>
            </header>

            <section className="tenant-summary">
                <article className="panel tenant-summary-card tenant-summary-card--primary">
                    <p className="eyebrow">Workspace snapshot</p>
                    <h3>{currentAccount.name}</h3>
                    <p className="metric-copy">
                        Switching tenants changes the entire dashboard context
                        without prop drilling or duplicated local state.
                    </p>
                    <div className="hero-chips">
                        <span>{currentAccount.plan} plan</span>
                        <span>{currentAccount.region}</span>
                        <span>{currentAccount.members} team members</span>
                    </div>
                </article>

                <article className="panel tenant-summary-card">
                    <p className="eyebrow">Quick stats</p>
                    <div className="tenant-kpi-grid">
                        <div className="stat-card">
                            <span className="stat-label">Projects</span>
                            <strong>{currentAccount.projects}</strong>
                        </div>
                        <div className="stat-card">
                            <span className="stat-label">Usage</span>
                            <strong>{utilizationShare}%</strong>
                        </div>
                        <div className="stat-card">
                            <span className="stat-label">Coverage</span>
                            <strong>{workflowCoverage}%</strong>
                        </div>
                        <div className="stat-card">
                            <span className="stat-label">Tickets / mo</span>
                            <strong>{monthlyTickets}</strong>
                        </div>
                    </div>
                </article>
            </section>

            <section className="dashboard-grid" aria-label="Tenant dashboard">
                <article className="panel metric-card">
                    <p className="metric-label">Current workspace</p>
                    <h3>{currentAccount.name}</h3>
                    <p className="metric-copy">
                        Every card below is reading directly from the active
                        tenant in Zustand.
                    </p>
                </article>

                <article className="panel metric-card">
                    <p className="metric-label">Plan</p>
                    <p className="metric-value">{currentAccount.plan}</p>
                    <p className="metric-copy">
                        Billing, permissions, and support entitlements are all
                        scoped to this tenant.
                    </p>
                </article>

                <article className="panel metric-card">
                    <p className="metric-label">Region</p>
                    <p className="metric-value">{currentAccount.region}</p>
                    <p className="metric-copy">
                        Useful when the dashboard needs tenant-specific data
                        residency and operations context.
                    </p>
                </article>

                <article className="panel metric-card">
                    <p className="metric-label">Team members</p>
                    <p className="metric-value">{currentAccount.members}</p>
                    <p className="metric-copy">
                        The selected tenant controls which people, queues, and
                        operational data should be shown.
                    </p>
                </article>

                <article className="panel tenant-account-panel">
                    <div className="panel-heading-row">
                        <div>
                            <p className="eyebrow">Available accounts</p>
                            <h3>Tenant roster</h3>
                        </div>
                        <p className="panel-summary">
                            {availableAccounts.length} accounts connected
                        </p>
                    </div>

                    <div className="account-list">
                        {availableAccounts.map((account) => (
                            <article
                                key={account.id}
                                className={`account-list-item ${
                                    currentAccountId === account.id
                                        ? "is-active"
                                        : ""
                                }`}
                            >
                                <div className="account-header">
                                    <p className="account-name">{account.name}</p>
                                    <span>{account.plan}</span>
                                </div>
                                <p className="account-meta">
                                    {account.region} - {account.members} team
                                    members - {account.projects} projects
                                </p>
                            </article>
                        ))}
                    </div>
                </article>

                <article className="panel tenant-account-panel">
                    <div className="panel-heading-row">
                        <div>
                            <p className="eyebrow">Dashboard notes</p>
                            <h3>Shared store behavior</h3>
                        </div>
                    </div>

                    <div className="tenant-insight-list">
                        <p>
                            The navbar dropdown is the single source of truth
                            for the active tenant.
                        </p>
                        <p>
                            Cards, summary metrics, and the tenant roster all
                            rerender from the same Zustand state.
                        </p>
                        <p>
                            This structure is ready for tenant-specific API
                            queries, billing views, or per-account analytics.
                        </p>
                    </div>
                </article>
            </section>
        </main>
    );
}

export default AccountSwitcherPage;
