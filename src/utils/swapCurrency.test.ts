import { describe, it, expect } from 'vitest';
import { currencySymbol, formatImpliedRate, formatPlainDecimal, impliedRate, resolveSwapAmountIn, shortDate, swapNeedsSeparateAmounts, transferAllFields } from './swapCurrency';

describe('swapNeedsSeparateAmounts', () => {
  it('USD -> EUR pide dos importes; misma moneda o moneda desconocida, no', () => {
    expect(swapNeedsSeparateAmounts('USD', 'EUR')).toBe(true);
    expect(swapNeedsSeparateAmounts('usd', 'EUR')).toBe(true);
    expect(swapNeedsSeparateAmounts('EUR', 'EUR')).toBe(false);
    expect(swapNeedsSeparateAmounts(undefined, 'EUR')).toBe(false);
    expect(swapNeedsSeparateAmounts('USD', null)).toBe(false);
  });
});

describe('impliedRate / formatImpliedRate', () => {
  it('1.000 $ -> 940 € da 1 USD = 0,9400 EUR', () => {
    expect(impliedRate(1000, 940)).toBeCloseTo(0.94, 6);
    expect(formatImpliedRate(1000, 940, 'USD', 'EUR')).toBe('1 USD = 0,9400 EUR');
  });
  it('sin datos válidos no hay cotización', () => {
    expect(impliedRate(0, 10)).toBeNull();
    expect(impliedRate(10, NaN)).toBeNull();
    expect(formatImpliedRate(0, 10, 'USD', 'EUR')).toBe('');
  });
  it('cotizaciones grandes (JPY) usan 2 decimales', () => {
    expect(formatImpliedRate(1, 160.5, 'EUR', 'JPY')).toBe('1 EUR = 160,50 JPY');
  });
});

describe('resolveSwapAmountIn', () => {
  it('misma moneda: el importe de entrada es el de salida', () => {
    expect(resolveSwapAmountIn({ amountOut: 500, amountInInput: null, separate: false })).toBe(500);
    // aunque haya un valor escrito de antes, no se usa
    expect(resolveSwapAmountIn({ amountOut: 500, amountInInput: 123, separate: false })).toBe(500);
  });
  it('monedas distintas: se usa el importe escrito; sin él o inválido es NaN (no se guarda 1:1 por error)', () => {
    expect(resolveSwapAmountIn({ amountOut: 1000, amountInInput: 940, separate: true })).toBe(940);
    expect(resolveSwapAmountIn({ amountOut: 1000, amountInInput: null, separate: true })).toBeNaN();
    expect(resolveSwapAmountIn({ amountOut: 1000, amountInInput: 0, separate: true })).toBeNaN();
  });
});

describe('currencySymbol', () => {
  it('símbolos conocidos y código como respaldo', () => {
    expect(currencySymbol('USD')).toBe('$');
    expect(currencySymbol('eur')).toBe('€');
    expect(currencySymbol('XYZ')).toBe('XYZ');
    expect(currencySymbol(undefined)).toBe('€');
  });
});

describe('transferAllFields ("Transferir todo")', () => {
  it('importe = valor de la última valoración y participaciones = todas', () => {
    expect(transferAllFields({ value: 6313.64, quantity: 120.5 })).toEqual({ amount: '6313,64', quantity: '120,5' });
  });
  it('redondea el importe a 2 decimales y conserva hasta 8 en las participaciones', () => {
    expect(transferAllFields({ value: 100.005, quantity: 0.123456789 })).toEqual({ amount: '100,01', quantity: '0,12345679' });
  });
  it('si falta una de las dos, devuelve la otra vacía', () => {
    expect(transferAllFields({ value: 500, quantity: 0 })).toEqual({ amount: '500', quantity: '' });
    expect(transferAllFields({ value: 0, quantity: 3 })).toEqual({ amount: '', quantity: '3' });
  });
  it('sin nada que transferir, null', () => {
    expect(transferAllFields({ value: 0, quantity: 0 })).toBeNull();
    expect(transferAllFields(null)).toBeNull();
  });
});

describe('formatPlainDecimal / shortDate', () => {
  it('coma decimal sin ceros sobrantes', () => {
    expect(formatPlainDecimal(12.5, 8)).toBe('12,5');
    expect(formatPlainDecimal(3, 8)).toBe('3');
    expect(formatPlainDecimal(Number.NaN, 2)).toBe('');
  });
  it('fecha corta en español', () => {
    expect(shortDate('2026-12-12T00:00:00.000Z')).toBe('12 dic');
    expect(shortDate(null)).toBe('');
    expect(shortDate('basura')).toBe('');
  });
});
