// Textos de Bancos: lo que llega del banco se propone, nunca se da por apuntado.
export type BankProposal = {
  id: number; also: number | null; type: "expense" | "income" | "transfer";
  amount: number; currency: string; date: string; title: string; text: string; bank: string;
  walletId: number | null; fromWalletId: number | null; toWalletId: number | null;
  categoryId: number | null; subcategoryId: number | null;
};
type Named = { id: number; name: string };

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
/** «Gasto en Comida, desde Banco». Sin categoría clara no se inventa una. */
export function proposalNote(p: BankProposal, wallets: Named[], categories: Named[]): string {
  const wallet = (id: number | null) => wallets.find((w) => w.id === id)?.name;
  if (p.type === "transfer") return `Traspaso de ${wallet(p.fromWalletId) ?? "una cuenta"} a ${wallet(p.toWalletId) ?? "otra"}`;
  const category = categories.find((c) => c.id === p.categoryId)?.name;
  return `${p.type === "income" ? "Ingreso" : "Gasto"}${category ? `, quizá ${category}` : ""}, ${wallet(p.walletId) ?? p.bank}`;
}
/** Lo que se lleva al formulario normal de movimientos. Guardar lo sigue haciendo la persona. */
export function proposalPrefill(p: BankProposal) {
  return {
    type: p.type, amount: p.amount, currency: p.currency, description: p.type === "transfer" ? "" : p.title,
    date: new Date(`${p.date}T12:00:00`).toISOString(),
    walletId: p.walletId ?? undefined, fromWalletId: p.fromWalletId ?? undefined, toWalletId: p.toWalletId ?? undefined,
    categoryId: p.categoryId ?? undefined, subcategoryId: p.subcategoryId ?? undefined,
  };
}
export function differenceText(diff: number | null, currency: string): string {
  if (diff === null) return "";
  if (Math.abs(diff) < 0.005) return "Cuadra con Finexa";
  return diff > 0 ? `En el banco hay ${bankMoney(diff, currency)} más que en Finexa` : `En el banco hay ${bankMoney(-diff, currency)} menos que en Finexa`;
}
