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
