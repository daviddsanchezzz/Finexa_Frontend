import { COMMON_CURRENCIES } from "./exchangeRate";

/**
 * Traspaso (swap) entre dos inversiones. Cada inversión tiene su moneda, y la operación guarda el importe de cada pata
 * en la moneda de SU activo: salida en la del origen, entrada en la del destino. Si las monedas coinciden, el importe
 * es el mismo; si no, hay que pedir los dos (el tipo de cambio y las comisiones hacen que no sean iguales).
 */

const norm = (c?: string | null) => (c ? String(c).trim().toUpperCase() : "");

/** ¿Las dos monedas se conocen y son distintas? (si falta alguna se trata como misma moneda: comportamiento de siempre) */
export function swapNeedsSeparateAmounts(fromCurrency?: string | null, toCurrency?: string | null): boolean {
  const a = norm(fromCurrency);
  const b = norm(toCurrency);
  return !!a && !!b && a !== b;
}

export function currencySymbol(code?: string | null): string {
  const c = norm(code) || "EUR";
  return COMMON_CURRENCIES.find((x) => x.code === c)?.symbol ?? c;
}

/** Cuántas unidades de la moneda de entrada se reciben por 1 unidad de la de salida; null si no es calculable. */
export function impliedRate(amountOut: number, amountIn: number): number | null {
  if (!Number.isFinite(amountOut) || !Number.isFinite(amountIn) || amountOut <= 0 || amountIn <= 0) return null;
  return amountIn / amountOut;
}

/** "1 USD = 0,9412 EUR" (4 decimales, coma decimal); cadena vacía si no hay datos. */
export function formatImpliedRate(amountOut: number, amountIn: number, fromCurrency: string, toCurrency: string): string {
  const rate = impliedRate(amountOut, amountIn);
  if (rate === null) return "";
  const digits = rate >= 100 ? 2 : 4;
  return `1 ${norm(fromCurrency)} = ${rate.toFixed(digits).replace(".", ",")} ${norm(toCurrency)}`;
}

/**
 * Importe de entrada que se envía al servidor.
 *  - misma moneda: igual que el de salida (1:1, como siempre);
 *  - monedas distintas: el que haya escrito el usuario (NaN si falta o no es válido).
 */
export function resolveSwapAmountIn(params: { amountOut: number; amountInInput: number | null; separate: boolean }): number {
  const { amountOut, amountInInput, separate } = params;
  if (!separate) return amountOut;
  if (amountInInput === null || !Number.isFinite(amountInInput) || amountInInput <= 0) return NaN;
  return amountInInput;
}

// ── Valor actual y participaciones de una inversión (para el traspaso) ──────────────────────────────

/** Lo que se sabe de una inversión hoy: valor de su última valoración, participaciones y fecha de esa valoración. */
export interface Holding {
  value: number;
  quantity: number;
  currency?: string | null;
  lastValuationDate?: string | null;
}

/** Número con coma decimal y sin ceros sobrantes: 12.5 -> "12,5"; 3 -> "3"; 0.123456789 -> "0,12345679". */
export function formatPlainDecimal(n: number, maxDecimals: number): string {
  if (!Number.isFinite(n)) return "";
  const fixed = n.toFixed(maxDecimals);
  const trimmed = fixed.includes(".") ? fixed.replace(/0+$/, "").replace(/\.$/, "") : fixed;
  return trimmed.replace(".", ",");
}

/**
 * Datos para "Transferir todo": el importe es el valor de la última valoración (2 decimales) y las participaciones,
 * todas las que hay. Null si no hay nada que transferir (valor y participaciones a 0).
 */
export function transferAllFields(h?: Holding | null): { amount: string; quantity: string } | null {
  if (!h) return null;
  const value = Number(h.value);
  const qty = Number(h.quantity);
  const hasValue = Number.isFinite(value) && value > 0;
  const hasQty = Number.isFinite(qty) && qty > 0;
  if (!hasValue && !hasQty) return null;
  return {
    amount: hasValue ? formatPlainDecimal(Math.round(value * 100) / 100, 2) : "",
    quantity: hasQty ? formatPlainDecimal(qty, 8) : "",
  };
}

/** "12 dic" a partir de una fecha ISO; cadena vacía si no hay o no es válida. */
export function shortDate(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const months = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  return `${d.getUTCDate()} ${months[d.getUTCMonth()]}`;
}
