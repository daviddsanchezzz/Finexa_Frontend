// Textos de Bancos: lo que llega del banco se propone, nunca se da por apuntado.
export type BankProposal = {
  id: number; also: number | null; type: "expense" | "income" | "transfer";
  amount: number; currency: string; date: string; title: string; text: string; bank: string;
  walletId: number | null; fromWalletId: number | null; toWalletId: number | null;
  categoryId: number | null; subcategoryId: number | null;
};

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

export type BankCategory = { id: number; name: string; type: string; emoji?: string | null; };
export function byDay(list: BankProposal[]): { day: string; items: BankProposal[] }[] {
  const days = new Map<string, BankProposal[]>();
  for (const p of list) days.set(p.date, [...(days.get(p.date) ?? []), p]);
  return [...days].map(([day, items]) => ({ day, items }));
}
/** «33,30 € en gastos y 200,00 € en traspasos», por moneda. */
export function totalsText(list: BankProposal[]): string {
  const names = { expense: "en gastos", income: "en ingresos", transfer: "en traspasos" } as const;
  const parts = (Object.keys(names) as (keyof typeof names)[]).flatMap((type) => {
    const sums = new Map<string, number>();
    for (const p of list) if (p.type === type) sums.set(p.currency, (sums.get(p.currency) ?? 0) + p.amount);
    return sums.size ? [`${[...sums].map(([cur, n]) => bankMoney(n, cur)).join(" + ")} ${names[type]}`] : [];
  });
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} y ${parts[parts.length - 1]}` : parts[0] ?? "";
}
