import { describe, expect, it } from "vitest";
import { bankDay, BankProposal, byDay, totalsText, differenceText, proposalPrefill } from "./bankFormat";

const p: BankProposal = { id: 1, also: null, type: "expense", amount: 23.4, currency: "EUR", date: "2026-03-10", title: "Super Muestra", text: "", bank: "Banco Muestra", walletId: 1, fromWalletId: null, toWalletId: null, categoryId: 7, subcategoryId: null };

describe("bancos", () => {
  it("rellena el formulario con el mismo día y la misma cuenta", () => {
    const f = proposalPrefill(p);
    expect(f).toMatchObject({ type: "expense", amount: 23.4, walletId: 1, categoryId: 7, description: "Super Muestra", fromWalletId: undefined });
    expect(new Date(f.date).getDate()).toBe(10);
  });
  it("dice la fecha y la diferencia en claro", () => {
    expect(bankDay("2026-03-10", new Date(2026, 2, 11, 1))).toBe("Ayer");
    expect(bankDay("2026-03-10", new Date(2026, 2, 10, 23))).toBe("Hoy");
    expect(differenceText(0, "EUR")).toBe("Cuadra con Finexa");
    expect(differenceText(-5, "EUR")).toContain("5,00 € menos");
    expect(differenceText(null, "EUR")).toBe("");
  });
  it("agrupa por día y suma cada tipo por separado", () => {
    const list = [p, { ...p, id: 2, amount: 9.9 }, { ...p, id: 3, type: "transfer" as const, amount: 200, date: "2026-03-09" }];
    expect(byDay(list).map((d) => [d.day, d.items.length])).toEqual([["2026-03-10", 2], ["2026-03-09", 1]]);
    expect(totalsText(list)).toBe("33,30 € en gastos y 200,00 € en traspasos");
  });
});
