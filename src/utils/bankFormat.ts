// Textos de Bancos: lo que llega del banco se propone, nunca se da por apuntado.
export type BankProposal = {
  id: number; also: number | null; type: "expense" | "income" | "transfer";
  amount: number; currency: string; date: string; title: string; text: string; bank: string;
  /** Fecha y hora exactas, cuando se pueden saber. */
  at?: string | null;
  walletId: number | null; fromWalletId: number | null; toWalletId: number | null;
  categoryId: number | null; subcategoryId: number | null;
  /** Pista de que ya está apuntado de otra forma. `with`: otros movimientos del banco que van con este. */
  already?: BankAlready | null;
};
export type BankEntry = { id: number; type: string; amount: number; date: string; description: string | null; categoryId: number | null; walletId: number | null };
export type BankAlready = { kind: "late" | "wallet" | "sum" | "split" | "net" | "close"; with: number[]; entries: BankEntry[] };

export function bankMoney(value: number, currency = "EUR"): string {
  return new Intl.NumberFormat("es-ES", { style: "currency", currency, useGrouping: true }).format(value).replace(/\u00A0/g, " ");
}
export function bankDay(day: string, today = new Date()): string {
  const date = new Date(`${day}T12:00:00`);
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const gap = Math.round((start(today) - start(date)) / 86_400_000);
  if (gap === 0) return "Hoy";
  if (gap === 1) return "Ayer";
  return date.toLocaleDateString("es-ES", { day: "numeric", month: "short", ...(date.getFullYear() === today.getFullYear() ? {} : { year: "numeric" }) });
}
export const bankTime = (at?: string | null): string => (at ? new Date(at).toLocaleTimeString("es-ES", { hour: "numeric", minute: "2-digit" }) : "");
/** Lo que se lleva al formulario normal de movimientos. Guardar lo sigue haciendo la persona. */
export function proposalPrefill(p: BankProposal) {
  return {
    type: p.type, amount: p.amount, currency: p.currency, description: p.type === "transfer" ? "" : p.title,
    date: p.at ?? new Date(`${p.date}T12:00:00`).toISOString(),
    walletId: p.walletId ?? undefined, fromWalletId: p.fromWalletId ?? undefined, toWalletId: p.toWalletId ?? undefined,
    categoryId: p.categoryId ?? undefined, subcategoryId: p.subcategoryId ?? undefined,
  };
}
export type BankCategory = { id: number; name: string; type: string; emoji?: string | null; };
export function byDay(list: BankProposal[]): { day: string; items: BankProposal[] }[] {
  const days = new Map<string, BankProposal[]>();
  for (const p of list) days.set(p.date, [...(days.get(p.date) ?? []), p]);
  return [...days].map(([day, items]) => ({ day, items }));
}
const dayOf = (iso: string) => new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
/** Los movimientos que explica un mismo apunte van juntos: se quitan juntos. */
export function alreadyGroups(list: BankProposal[]): BankProposal[][] {
  const byId = new Map(list.map((p) => [p.id, p]));
  const done = new Set<number>();
  return list.flatMap((p) => {
    if (!p.already || done.has(p.id)) return [];
    const group = [p, ...p.already.with.map((id) => byId.get(id)).filter((x): x is BankProposal => Boolean(x))];
    group.forEach((x) => done.add(x.id));
    return [group];
  });
}
/** Con qué apunte tuyo se corresponde, en claro. */
export function alreadyText(a: BankAlready, currency: string, categories: BankCategory[], wallets: { id: number; name: string }[]): string {
  const name = (e: BankEntry) => e.description?.trim() || (e.type === "transfer" ? "Traspaso" : categories.find((c) => c.id === e.categoryId)?.name) || "Sin nombre";
  const [e] = a.entries;
  if (!e) return "";
  const one = `${name(e)}, ${bankMoney(e.amount, currency)}, ${bankDay(dayOf(e.date)).toLowerCase()}`;
  if (a.kind === "sum") return `Apuntado junto: ${one}`;
  if (a.kind === "split") return `Apuntado por partes: ${a.entries.map((x) => `${name(x)} ${bankMoney(x.amount, currency)}`).join(" y ")}`;
  if (a.kind === "net") return `Apuntaste solo tu parte: ${one}`;
  if (a.kind === "close") return `Quizá redondeado: ${one}`;
  if (a.kind === "wallet") return `Apuntado en ${wallets.find((w) => w.id === e.walletId)?.name ?? "otra cuenta"}: ${one}`;
  return `Apuntado otro día: ${one}`;
}
const CURRENCIES: Record<string, string> = { EUR: "euros", GBP: "libras", USD: "dólares", CHF: "francos suizos", PLN: "eslotis", SEK: "coronas suecas", NOK: "coronas noruegas", DKK: "coronas danesas", JPY: "yenes" };
/** Muchos bancos dan tu nombre como nombre de la cuenta. Entonces dice más la moneda. */
export function accountLabel(a: { name: string; currency: string }, siblings: { name: string }[], owner?: string | null): string {
  const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const parts = plain(owner ?? "").split(/\s+/).filter((w) => w.length > 2);
  const mine = parts.length > 0 && plain(a.name).split(/\s+/).includes(parts[0]);
  const repeated = siblings.filter((s) => plain(s.name) === plain(a.name)).length > 1;
  return !a.name || mine || repeated ? `Cuenta en ${CURRENCIES[a.currency] ?? a.currency}` : a.name;
}
