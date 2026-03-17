import { useId } from "react";
import { useAccountStore } from "../stores/accountStore";

export function AccountSwitcher() {
    const selectId = useId();
    const availableAccounts = useAccountStore(
        (state) => state.availableAccounts,
    );
    const currentAccountId = useAccountStore((state) => state.currentAccountId);
    const switchAccount = useAccountStore((state) => state.switchAccount);

    return (
        <div className="account-switcher">
            <label className="field-label" htmlFor={selectId}>
                Switch tenant
            </label>
            <select
                id={selectId}
                className="select-input"
                value={currentAccountId}
                onChange={(event) => switchAccount(event.target.value)}
            >
                {availableAccounts.map((account) => (
                    <option key={account.id} value={account.id}>
                        {account.name}
                    </option>
                ))}
            </select>
        </div>
    );
}
