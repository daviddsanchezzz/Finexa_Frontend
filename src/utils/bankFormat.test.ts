import { describe, expect, it } from "vitest";
import { bankDay, BankProposal, differenceText, proposalNote, proposalPrefill } from "./bankFormat";

const p: BankProposal = { id: 1, also: null, type: "expense", amount: 23.4, currency: "EUR", date: "2026-03-10", title: "Super Muestra", text: "", bank: "Banco Muestra", walletId: 1, fromWalletId: null, toWalletId: null, categoryId: 7, subcategoryId: null };
const wallets = [{ id: 1, name: "Nómina" }, { id: 2, name: "Ahorro" }];

describe("bancos", () => {
  it("explica la propuesta sin inventar categoría", () => {
    expect(proposalNote(p, wallets, [{ id: 7, name: "Comida" }])).toBe("Gasto, quizá Comida, Nómina");
    expect(proposalNote({ ...p, categoryId: null }, wallets, [])).toBe("Gasto, Nómina");
    expect(proposalNote({ ...p, type: "transfer", walletId: null, fromWalletId: 1, toWalletId: 2 }, wallets, [])).toBe("Traspaso de Nómina a Ahorro");
  });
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
});
