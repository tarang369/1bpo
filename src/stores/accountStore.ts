import { create } from "zustand";

export type Account = {
    id: string;
    name: string;
    plan: string;
    region: string;
    members: number;
    projects: number;
};

const AVAILABLE_ACCOUNTS: Account[] = [
    {
        id: "company-a",
        name: "Company A",
        plan: "Enterprise",
        region: "US East",
        members: 42,
        projects: 18,
    },
    {
        id: "company-b",
        name: "Company B",
        plan: "Growth",
        region: "Europe West",
        members: 18,
        projects: 9,
    },
    {
        id: "company-c",
        name: "Company C",
        plan: "Starter",
        region: "Asia South",
        members: 7,
        projects: 3,
    },
];

type AccountState = {
    availableAccounts: Account[];
    currentAccountId: string;
    switchAccount: (accountId: string) => void;
};

export const useAccountStore = create<AccountState>((set) => ({
    availableAccounts: AVAILABLE_ACCOUNTS,
    currentAccountId: AVAILABLE_ACCOUNTS[0]?.id ?? "",
    switchAccount: (accountId) =>
        set((state) => {
            const accountExists = state.availableAccounts.some(
                (account) => account.id === accountId,
            );

            if (!accountExists) {
                return {};
            }

            return { currentAccountId: accountId };
        }),
}));

export function useCurrentAccount() {
    return useAccountStore((state) => {
        return (
            state.availableAccounts.find(
                (account) => account.id === state.currentAccountId,
            ) ?? null
        );
    });
}
