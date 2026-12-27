// Lo que ha llegado del banco y no está en Finexa. Tocar uno abre la pantalla de transacción con sus datos; guardar se hace allí.
import React, { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../../../context/ThemeContext";
import { bankDay, bankMoney, BankCategory, BankProposal, byDay, totalsText } from "../../../../utils/bankFormat";

const FILTERS = [["all", "Todo"], ["expense", "Gastos"], ["income", "Ingresos"], ["transfer", "Traspasos"]] as const;

export function BankBtn({ label, onPress, main = false, danger = false, wide = false, disabled = false, loading = false }: { label: string; onPress: () => void; main?: boolean; danger?: boolean; wide?: boolean; disabled?: boolean; loading?: boolean }) {
  const { colors, isDark } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled || loading}
      style={({ pressed }) => ({ minHeight: 44, flexGrow: wide ? 1 : 0, paddingHorizontal: 16, borderRadius: 12, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: main ? colors.primary : colors.border, backgroundColor: main ? colors.primary : colors.card, opacity: disabled ? 0.45 : pressed ? 0.75 : 1 })}>
      {loading ? <ActivityIndicator size="small" color={main ? "white" : colors.primary} /> : <Text style={{ fontSize: 14, fontWeight: "600", color: main ? "white" : danger ? (isDark ? "#FCA5A5" : "#B91C1C") : colors.text }}>{label}</Text>}
    </Pressable>
  );
}

function Chip({ label, on, onPress, small = false }: { label: string; on: boolean; onPress: () => void; small?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="radio" aria-checked={on} onPress={onPress}
      style={({ pressed }) => ({ minHeight: small ? 36 : 40, paddingHorizontal: 13, borderRadius: 20, justifyContent: "center", borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? `${colors.primary}1F` : colors.surface, opacity: pressed ? 0.7 : 1 })}>
      <Text style={{ fontSize: 14, fontWeight: on ? "600" : "500", color: on ? colors.primary : colors.text }}>{label}</Text>
    </Pressable>
  );
}

type Props = {
  list: BankProposal[]; categories: BankCategory[]; wallets: { id: number; name: string }[]; busy: string;
  onOpen: (p: BankProposal) => void;
  onDismiss: (items: BankProposal[]) => Promise<boolean>;
};

export default function BankSuggestions({ list, categories, wallets, busy, onOpen, onDismiss }: Props) {
  const { colors, isDark } = useTheme();
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>("all");
  const [marked, setMarked] = useState<Set<number> | null>(null);

  const good = isDark ? "#4ADE80" : "#15803D";
  const muted = colors.textSecondary;
  const kinds = FILTERS.filter(([k]) => k === "all" || list.some((p) => p.type === k));
  const active = kinds.some(([k]) => k === filter) ? filter : "all";
  const shown = active === "all" ? list : list.filter((p) => p.type === active);
  const wallet = (id: number | null) => wallets.find((w) => w.id === id)?.name ?? "otra cuenta";
  // La cuenta solo se dice si hay más de una entre lo que falta.
  const several = new Set(list.filter((p) => p.type !== "transfer").map((p) => p.walletId)).size > 1;
  // Solo cuenta lo marcado que se ve: nunca se quita algo escondido por un filtro.
  const chosen = marked ? shown.filter((p) => marked.has(p.id)) : [];

  const toggle = (id: number) => setMarked((old) => { const s = new Set(old); if (!s.delete(id)) s.add(id); return s; });

  const row = (p: BankProposal, i: number) => {
    const category = categories.find((x) => x.id === p.categoryId && x.type === p.type);
    const name = p.type === "transfer" ? "Traspaso" : p.title || p.bank;
    const on = Boolean(marked?.has(p.id));
    const note = p.type === "transfer" ? `De ${wallet(p.fromWalletId)} a ${wallet(p.toWalletId)}` : `${category?.name ?? "Sin categoría"}${several ? `, ${wallet(p.walletId)}` : ""}`;
    return (
      <View key={p.id} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, flexDirection: "row", alignItems: "center" }}>
        <Pressable accessibilityRole={marked ? "checkbox" : "button"} aria-checked={marked ? on : undefined} accessibilityLabel={`${name}, ${bankMoney(p.amount, p.currency)}, ${note}`}
          onPress={() => (marked ? toggle(p.id) : onOpen(p))}
          style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: 64, paddingLeft: 14, paddingRight: marked ? 14 : 4, paddingVertical: 10, flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: on ? `${colors.primary}14` : "transparent", opacity: pressed ? 0.7 : 1 })}>
          {marked ? <Ionicons name={on ? "checkmark-circle" : "ellipse-outline"} size={26} color={on ? colors.primary : muted} style={{ width: 40, textAlign: "center" }} /> : (
            <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.card }}>
              {p.type === "transfer" ? <Ionicons name="swap-horizontal" size={20} color={colors.text} /> : category?.emoji ? <Text style={{ fontSize: 20 }}>{category.emoji}</Text> : <Ionicons name="help" size={20} color={muted} />}
            </View>
          )}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: "600", color: colors.text }}>{name}</Text>
            <Text numberOfLines={1} style={{ fontSize: 13, color: muted, marginTop: 2 }}>{note}</Text>
          </View>
          <Text style={{ fontSize: 16, fontWeight: "700", color: p.type === "income" ? good : colors.text, fontVariant: ["tabular-nums"] }}>{p.type === "income" ? "+" : p.type === "expense" ? "−" : ""}{bankMoney(p.amount, p.currency)}</Text>
        </Pressable>
        {!marked && (
          <Pressable accessibilityRole="button" accessibilityLabel={`No hace falta: ${name}, ${bankMoney(p.amount, p.currency)}`} disabled={Boolean(busy)} onPress={() => void onDismiss([p])}
            style={({ pressed }) => ({ width: 44, height: 44, marginRight: 4, alignItems: "center", justifyContent: "center", opacity: busy ? 0.4 : pressed ? 0.5 : 1 })}>
            <Ionicons name="close" size={18} color={muted} />
          </Pressable>
        )}
      </View>
    );
  };

  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 12 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text accessibilityRole="header" style={{ fontSize: 20, fontWeight: "700", color: colors.text }}>{marked ? (chosen.length === 1 ? "1 elegido" : `${chosen.length} elegidos`) : list.length === 1 ? "Puede que falte 1" : `Puede que falten ${list.length}`}</Text>
          <Text style={{ fontSize: 14, lineHeight: 20, color: muted, marginTop: 2 }}>{totalsText(marked && chosen.length ? chosen : shown)}</Text>
          {!marked && <Text style={{ fontSize: 14, lineHeight: 20, color: muted }}>Toca uno para revisarlo y guardarlo.</Text>}
        </View>
        {list.length > 1 && (
          <Pressable accessibilityRole="button" onPress={() => { setMarked(marked ? null : new Set()); }} style={{ minHeight: 40, justifyContent: "center" }}>
            <Text style={{ fontSize: 14, fontWeight: "600", color: colors.primary }}>{marked ? "Cancelar" : "Elegir varios"}</Text>
          </Pressable>
        )}
      </View>

      {kinds.length > 2 && list.length > 4 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ marginBottom: 12, flexGrow: 0 }}>
          {kinds.map(([k, label]) => <Chip key={k} small label={label} on={active === k} onPress={() => setFilter(k)} />)}
        </ScrollView>
      )}

      {marked && (
        <View style={{ backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.primary, padding: 12, gap: 10, marginBottom: 14 }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <BankBtn main wide label="No hacen falta" disabled={!chosen.length || Boolean(busy)} loading={busy === "drop"} onPress={() => void onDismiss(chosen).then((ok) => ok && setMarked(null))} />
            <BankBtn label={chosen.length === shown.length ? "Ninguno" : "Todos"} onPress={() => setMarked(new Set(chosen.length === shown.length ? [] : shown.map((p) => p.id)))} />
          </View>
        </View>
      )}

      {byDay(shown).map(({ day, items }) => (
        <View key={day} style={{ marginBottom: 14 }}>
          <Text style={{ fontSize: 13, fontWeight: "600", color: muted, marginBottom: 6, marginLeft: 2 }}>{bankDay(day)}</Text>
          <View style={{ backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border, overflow: "hidden" }}>{items.map(row)}</View>
        </View>
      ))}
    </View>
  );
}
