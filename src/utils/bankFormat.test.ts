import { describe, expect, it } from "vitest";
import { accountLabel, alreadyGroups, alreadyText, bankDay, BankProposal, byDay, proposalPrefill } from "./bankFormat";

const p: BankProposal = { id: 1, also: null, type: "expense", amount: 23.4, currency: "EUR", date: "2026-03-10", title: "Super Muestra", text: "", bank: "Banco Muestra", walletId: 1, fromWalletId: null, toWalletId: null, categoryId: 7, subcategoryId: null };

describe("bancos", () => {
  it("rellena el formulario con el mismo día y la misma cuenta", () => {
    const f = proposalPrefill(p);
    expect(f).toMatchObject({ type: "expense", amount: 23.4, walletId: 1, categoryId: 7, description: "Super Muestra", fromWalletId: undefined });
    expect(new Date(f.date).getDate()).toBe(10);
    expect(proposalPrefill({ ...p, at: "2026-03-10T00:10:07.000Z" }).date).toBe("2026-03-10T00:10:07.000Z");
  });
  it("dice la fecha en claro", () => {
    expect(bankDay("2026-03-10", new Date(2026, 2, 11, 1))).toBe("Ayer");
    expect(bankDay("2026-03-10", new Date(2026, 2, 10, 23))).toBe("Hoy");
  });
  it("agrupa por día", () => {
    const list = [p, { ...p, id: 2, amount: 9.9 }, { ...p, id: 3, type: "transfer" as const, amount: 200, date: "2026-03-09" }];
    expect(byDay(list).map((d) => [d.day, d.items.length])).toEqual([["2026-03-10", 2], ["2026-03-09", 1]]);
  });
  it("junta lo que explica un mismo apunte y dice cuál es", () => {
    const entry = { id: 9, type: "expense", amount: 5.02, date: "2026-03-10T18:00:00Z", description: "", categoryId: 7, walletId: 1 };
    const a = { ...p, id: 1, already: { kind: "sum" as const, with: [2], entries: [entry] } };
    const b = { ...p, id: 2, already: { kind: "sum" as const, with: [1], entries: [entry] } };
    expect(alreadyGroups([a, p, b]).map((g) => g.map((x) => x.id))).toEqual([[1, 2]]);
    expect(alreadyText(a.already, "EUR", [{ id: 7, name: "Comida", type: "expense" }], [])).toMatch(/^Apuntado junto: Comida, 5,02 €/);
  });
  it("no repite tu nombre como nombre de la cuenta", () => {
    const x = { name: "Persona Muestra", currency: "GBP" };
    expect(accountLabel(x, [x, x])).toBe("Cuenta en libras");
    expect(accountLabel(x, [x], "Persona")).toBe("Cuenta en libras");
    expect(accountLabel({ name: "Nómina", currency: "EUR" }, [], "Persona")).toBe("Nómina");
  });
});
