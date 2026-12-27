import { Platform } from "react-native";
import { useQuery } from "@tanstack/react-query";
import api from "../api/api";
import { queryClient } from "../lib/queryClient";
import { BankProposal } from "../utils/bankFormat";

export type BankAccount = {
  id: number; name: string; last4: string; currency: string; balance: number | null; balanceAt: string | null;
  wallet: { id: number; name: string; balance: number } | null; difference: number | null; idle?: boolean;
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
    queryFn: async () => rememberBanks((await api.get("/bank")).data as BankStatus),
    staleTime: 60_000,
    retry: false,
  });
}
// Si ya se sabe que tienes bancos, «Bancos» sale en el menú desde el primer momento y no aparece tarde.
const SEEN = "finexa.banks.seen";
let seen: string | null = null;
const readSeen = () => (Platform.OS === "web" && typeof localStorage !== "undefined" ? localStorage.getItem(SEEN) : seen);
export function forgetBanks() {
  seen = null;
  if (Platform.OS === "web" && typeof localStorage !== "undefined") localStorage.removeItem(SEEN);
}
function rememberBanks(status: BankStatus): BankStatus {
  if (!status.enabled) forgetBanks();
  else {
    seen = String(status.missing ?? 0);
    if (Platform.OS === "web" && typeof localStorage !== "undefined") localStorage.setItem(SEEN, seen);
  }
  return status;
}
/** Para los menús: si se enseña Bancos y cuántos quedan por revisar. */
export function useBankShortcut(): { show: boolean; missing: number } {
  const { data } = useBankStatus();
  if (data) return { show: data.enabled, missing: data.missing ?? 0 };
  const last = readSeen();
  return { show: last !== null, missing: Number(last) || 0 };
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

// Quitar y recuperar se ve al momento; el servidor va detrás, en orden, y al acabar se vuelve a comparar.
let queue: Promise<unknown> = Promise.resolve();
let waiting = 0;
const idsOf = (items: { id: number; also?: number | null }[]) => items.flatMap((p) => (p.also ? [p.id, p.also] : [p.id]));
export function markProposals(items: BankProposal[], status: "dismissed" | "pending"): Promise<void> {
  const ids = new Set(items.map((p) => p.id));
  void queryClient.cancelQueries({ queryKey: KEY });
  queryClient.setQueryData<BankProposals>([...KEY, "proposals"], (old) => old && (status === "dismissed"
    ? { ...old, proposals: old.proposals.filter((p) => !ids.has(p.id)), dismissed: [...items, ...old.dismissed] }
    : { ...old, proposals: [...old.proposals.filter((p) => !ids.has(p.id)), ...items].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id), dismissed: old.dismissed.filter((p) => !ids.has(p.id)) }));
  queryClient.setQueryData<BankStatus>([...KEY, "status"], (old) => old && { ...old, missing: Math.max(0, (old.missing ?? 0) + (status === "dismissed" ? -items.length : items.length)) });
  waiting++;
  const job = queue.then(() => api.patch("/bank/proposals", { ids: idsOf(items), status }));
  queue = job.catch(() => undefined).then(() => { if (--waiting === 0) void refreshBanks(); });
  return job.then(() => undefined);
}
