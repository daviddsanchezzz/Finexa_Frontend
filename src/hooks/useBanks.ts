import { useQuery } from "@tanstack/react-query";
import api from "../api/api";
import { queryClient } from "../lib/queryClient";
import { BankProposal } from "../utils/bankFormat";

export type BankAccount = {
  id: number; name: string; last4: string; currency: string; balance: number | null; balanceAt: string | null;
  wallet: { id: number; name: string; balance: number } | null; difference: number | null;
};
export type BankConnection = { id: number; bank: string; status: "active" | "expired"; validUntil: string; syncedAt: string | null; error: string | null; accounts: BankAccount[] };
export type BankStatus = { enabled: boolean; connections: BankConnection[]; missing?: number };
export type BankProposals = {
  proposals: BankProposal[];
  dismissed: { id: number; also: number | null; type: string; amount: number; currency: string; date: string; title: string }[];
  unlinked: { id: number; bank: string; name: string; last4: string }[];
};

const KEY = ["banks"] as const;
export const refreshBanks = () => queryClient.invalidateQueries({ queryKey: KEY });

/** Si el servidor no tiene los bancos activados para ti, `enabled` es falso y no se enseña nada. */
export function useBankStatus() {
  return useQuery({
    queryKey: [...KEY, "status"],
    queryFn: async () => (await api.get("/bank")).data as BankStatus,
    staleTime: 60_000,
    retry: false,
  });
}
export function useBankProposals(enabled: boolean) {
  return useQuery({ queryKey: [...KEY, "proposals"], queryFn: async () => (await api.get("/bank/proposals")).data as BankProposals, staleTime: 30_000, enabled });
}
export function useBankList(enabled: boolean) {
  return useQuery({ queryKey: ["bankList"], queryFn: async () => ((await api.get("/bank/list")).data.banks ?? []) as { name: string; beta: boolean }[], staleTime: 60 * 60_000, enabled });
}
/** El mensaje del servidor ya viene en claro. */
export const bankError = (error: any): string => {
  const m = error?.response?.data?.message;
  return typeof m === "string" && error.response.status !== 500 ? m : "No se ha podido hacer. Inténtalo de nuevo.";
};
