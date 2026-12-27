// Lo que ha llegado del banco y no está en Finexa. Tocar uno abre la pantalla de transacción con sus datos; guardar se hace allí.
import React from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../../../context/ThemeContext";
import { alreadyGroups, alreadyText, bankDay, bankMoney, bankTime, BankCategory, BankProposal, byDay } from "../../../../utils/bankFormat";

export function BankBtn({ label, onPress, main = false, danger = false, wide = false, disabled = false, loading = false }: { label: string; onPress: () => void; main?: boolean; danger?: boolean; wide?: boolean; disabled?: boolean; loading?: boolean }) {
  const { colors, isDark } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled || loading}
      style={({ pressed }) => ({ minHeight: 44, flexGrow: wide ? 1 : 0, paddingHorizontal: 16, borderRadius: 12, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: main ? colors.primary : colors.border, backgroundColor: main ? colors.primary : colors.card, opacity: disabled ? 0.45 : pressed ? 0.75 : 1 })}>
      {loading ? <ActivityIndicator size="small" color={main ? "white" : colors.primary} /> : <Text style={{ fontSize: 14, fontWeight: "600", color: main ? "white" : danger ? (isDark ? "#FCA5A5" : "#B91C1C") : colors.text }}>{label}</Text>}
    </Pressable>
  );
}

type Gap = { name: string; difference: number; currency: string };
type Props = {
  list: BankProposal[]; categories: BankCategory[]; wallets: { id: number; name: string }[]; gaps: Gap[];
  keep: Set<number> | null; onKeep: (keep: Set<number> | null) => void;
  onOpen: (p: BankProposal) => void;
  onDismiss: (items: BankProposal[]) => void;
};

export default function BankSuggestions({ list, categories, wallets, gaps, keep, onKeep, onOpen, onDismiss }: Props) {
  const { colors, isDark } = useTheme();
  const good = isDark ? "#4ADE80" : "#15803D";
  const muted = colors.textSecondary;
  const wallet = (id: number | null) => wallets.find((w) => w.id === id)?.name ?? "otra cuenta";
  // La cuenta solo se dice si hay más de una entre lo que falta.
  const several = new Set(list.filter((p) => p.type !== "transfer").map((p) => p.walletId)).size > 1;
  const groups = alreadyGroups(list);
  const known = groups.flat();
  const rest = list.filter((p) => !p.already);
  const open = gaps.filter((g) => Math.abs(g.difference) >= 0.005);
  const even = gaps.length > 0 && !open.length;

  const toggle = (id: number) => { const s = new Set(keep); if (!s.delete(id)) s.add(id); onKeep(s); };
  const box = { backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border, overflow: "hidden" as const };
  const Quick = ({ label, onPress }: { label: string; onPress: () => void }) => (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={6} style={({ pressed }) => ({ minHeight: 40, justifyContent: "center", opacity: pressed ? 0.5 : 1 })}>
      <Text style={{ fontSize: 14, fontWeight: "600", color: colors.primary }}>{label}</Text>
    </Pressable>
  );

  const row = (p: BankProposal, first: boolean, note?: string, onX?: () => void) => {
    const category = categories.find((x) => x.id === p.categoryId && x.type === p.type);
    const name = p.type === "transfer" ? "Traspaso" : p.title || p.bank;
    const goes = keep !== null && !keep.has(p.id);
    const text = note ?? (p.type === "transfer" ? `De ${wallet(p.fromWalletId)} a ${wallet(p.toWalletId)}` : `${category?.name ?? "Sin categoría"}${several ? `, ${wallet(p.walletId)}` : ""}${p.at ? `, ${bankTime(p.at)}` : ""}`);
    return (
      <View key={p.id} style={{ borderTopWidth: first ? 0 : 1, borderTopColor: colors.border, flexDirection: "row", alignItems: "center" }}>
        <Pressable accessibilityRole={keep ? "checkbox" : "button"} aria-checked={keep ? goes : undefined} accessibilityLabel={`${name}, ${bankMoney(p.amount, p.currency)}, ${text}`}
          onPress={() => (keep ? toggle(p.id) : onOpen(p))}
          style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: 60, paddingLeft: 14, paddingRight: keep ? 14 : 2, paddingVertical: 9, flexDirection: "row", alignItems: "center", gap: 12, opacity: pressed ? 0.6 : 1 })}>
          {keep ? <Ionicons name={goes ? "checkmark-circle" : "ellipse-outline"} size={26} color={goes ? colors.primary : muted} style={{ width: 36, textAlign: "center" }} /> : (
            <View style={{ width: 36, height: 36, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: colors.card }}>
              {p.type === "transfer" ? <Ionicons name="swap-horizontal" size={18} color={colors.text} /> : category?.emoji ? <Text style={{ fontSize: 18 }}>{category.emoji}</Text> : <Ionicons name="help" size={18} color={muted} />}
            </View>
          )}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: "600", color: colors.text }}>{name}</Text>
            {text ? <Text numberOfLines={2} style={{ fontSize: 13, lineHeight: 17, color: muted, marginTop: 1 }}>{text}</Text> : null}
          </View>
          <Text style={{ fontSize: 15, fontWeight: "700", color: p.type === "income" ? good : colors.text, fontVariant: ["tabular-nums"] }}>{p.type === "income" ? "+" : p.type === "expense" ? "−" : ""}{bankMoney(p.amount, p.currency)}</Text>
        </Pressable>
        {!keep && (onX ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Quitar ${name}, ${bankMoney(p.amount, p.currency)}`} onPress={onX}
            style={({ pressed }) => ({ width: 48, height: 48, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.4 : 1 })}>
            <Ionicons name="close-circle" size={24} color={muted} />
          </Pressable>
        ) : <View style={{ width: 48 }} />)}
      </View>
    );
  };

  const gapText = even
    ? "Tus saldos ya cuadran con el banco, así que lo normal es que todo esto esté apuntado."
    : open.map((g) => `${gaps.length > 1 ? `${g.name}: para` : "Para"} cuadrar con el banco faltan ${bankMoney(Math.abs(g.difference), g.currency)} de ${g.difference < 0 ? "gastos" : "ingresos"}.`).join(" ");

  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 6 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text accessibilityRole="header" style={{ fontSize: 20, fontWeight: "700", color: colors.text }}>{keep ? "Toca los que quieres dejar" : list.length === 1 ? "1 por revisar" : `${list.length} por revisar`}</Text>
          {!keep && gapText ? <Text style={{ fontSize: 14, lineHeight: 20, color: muted, marginTop: 3 }}>{gapText}</Text> : null}
        </View>
        {!keep && list.length > 1 && <Quick label="Quitar varios" onPress={() => onKeep(new Set())} />}
      </View>
      {even && !keep && list.length > 1 && <View style={{ marginTop: 6, marginBottom: 8, flexDirection: "row" }}><BankBtn main label="Quitar todo" onPress={() => onDismiss(list)} /></View>}

      {known.length > 0 && (
        <View style={{ marginTop: 10, marginBottom: 20 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 6 }}>
            <Ionicons name="checkmark-done" size={18} color={good} />
            <Text accessibilityRole="header" style={{ flex: 1, fontSize: 15, fontWeight: "700", color: colors.text }}>Parece que ya están</Text>
            {!keep && <Quick label={known.length === 1 ? "Quitar" : `Quitar los ${known.length}`} onPress={() => onDismiss(known)} />}
          </View>
          <View style={{ gap: 8 }}>
            {groups.map((g) => (
              <View key={g[0].id} style={box}>
                {g.map((p, i) => row(p, i === 0, `${bankDay(p.date)}${p.at ? `, ${bankTime(p.at)}` : ""}`, i === 0 ? () => onDismiss(g) : undefined))}
                <View style={{ paddingHorizontal: 14, paddingVertical: 9, backgroundColor: colors.card, flexDirection: "row", gap: 8 }}>
                  <Ionicons name="return-down-forward" size={15} color={muted} style={{ marginTop: 1 }} />
                  <Text style={{ flex: 1, fontSize: 13, lineHeight: 18, color: colors.text }}>{alreadyText(g[0].already!, g[0].currency, categories, wallets)}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>
      )}

      {rest.length > 0 && (
        <>
          {known.length > 0 && <Text accessibilityRole="header" style={{ fontSize: 15, fontWeight: "700", color: colors.text }}>No los encuentro en Finexa</Text>}
          {!keep && <Text style={{ fontSize: 14, lineHeight: 20, color: muted, marginTop: known.length ? 2 : 4 }}>Toca uno para apuntarlo o quítalo si ya está.</Text>}
          {byDay(rest).map(({ day, items }) => (
            <View key={day} style={{ marginTop: 6 }}>
              <View style={{ flexDirection: "row", alignItems: "center", minHeight: 40, marginHorizontal: 2 }}>
                <Text style={{ flex: 1, fontSize: 13, fontWeight: "600", color: muted }}>{bankDay(day)}</Text>
                {!keep && items.length > 1 && <Quick label={`Quitar los ${items.length}`} onPress={() => onDismiss(items)} />}
              </View>
              <View style={box}>{items.map((p, i) => row(p, i === 0, undefined, () => onDismiss([p])))}</View>
            </View>
          ))}
        </>
      )}
      <View style={{ height: 14 }} />
    </View>
  );
}
