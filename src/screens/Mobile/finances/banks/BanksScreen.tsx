// Bancos en solo lectura: qué cree Finexa que falta por apuntar y si los saldos cuadran.
// Solo propone: nada se guarda sin que la persona lo pulse.
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Platform, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from "react-native";
import * as Linking from "expo-linking";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { useNavigation } from "@react-navigation/native";
import api from "../../../../api/api";
import AppHeader from "../../../../components/AppHeader";
import WalletIcon from "../../../../components/WalletIcon";
import Modal from "../../../../components/ui/AppModal";
import { useTheme } from "../../../../context/ThemeContext";
import { useUIStore } from "../../../../store/uiStore";
import { BankAccount, bankError, BankConnection, refreshBanks, useBankList, useBankProposals, useBankStatus } from "../../../../hooks/useBanks";
import SegmentedTabs from "../../../../components/SegmentedTabs";
import BankSuggestions, { BankBtn } from "./BankSuggestions";
import { BankCategory, bankDay, bankMoney, BankProposal, differenceText, proposalPrefill } from "../../../../utils/bankFormat";

type Wallet = { id: number; name: string; emoji?: string | null; kind?: string; currency?: string };
type Prefill = ReturnType<typeof proposalPrefill>;
type Props = { isDesktop?: boolean; onAdd?: (prefill: Prefill) => void };

export default function BanksScreen({ isDesktop = false, onAdd }: Props) {
  const { colors, isDark } = useTheme();
  const navigation = useNavigation<any>();
  const toast = useUIStore((s) => s.showToast);
  const ask = useUIStore((s) => s.showActionSheet);
  const status = useBankStatus();
  const enabled = Boolean(status.data?.enabled);
  const connections = status.data?.connections ?? [];
  const pending = useBankProposals(enabled && connections.length > 0);
  const wallets = (useQuery({ queryKey: ["wallets", "banks"], queryFn: async () => (await api.get("/wallets")).data as Wallet[], enabled, staleTime: 5 * 60_000 }).data ?? []);
  const categories = (useQuery({ queryKey: ["categories", "banks"], queryFn: async () => (await api.get("/categories")).data as BankCategory[], enabled, staleTime: 5 * 60_000 }).data ?? []);
  const [busy, setBusy] = useState("");
  const [linking, setLinking] = useState<{ id: number; name: string; currency: string } | null>(null);
  const [tab, setTab] = useState<"todo" | "accounts">("todo");
  const [adding, setAdding] = useState(false);
  const [showDismissed, setShowDismissed] = useState(false);

  const good = isDark ? "#4ADE80" : "#15803D";
  const bad = isDark ? "#FCA5A5" : "#B91C1C";
  const muted = colors.textSecondary;

  const run = async (key: string, job: () => Promise<unknown>, done?: string) => {
    if (busy) return false;
    setBusy(key);
    try {
      await job();
      await refreshBanks();
      if (done) toast(done, "success");
      return true;
    } catch (error) {
      toast(bankError(error), "error");
      return false;
    } finally {
      setBusy("");
    }
  };
  // La pantalla de transacción de siempre, con lo que ha llegado del banco. Al guardar se vuelve aquí.
  const openForm = (p: BankProposal) => {
    const prefill = proposalPrefill(p);
    if (onAdd) onAdd(prefill);
    else navigation.navigate("MainTabs", { screen: "Add", params: { prefillData: { ...prefill, returnTo: "Banks" } } });
  };
  const patch = (p: { id: number; also?: number | null }, status: "dismissed" | "pending") => api.patch(`/bank/proposals/${p.id}`, { status, ...(p.also ? { also: p.also } : {}) });
  const dismiss = (items: BankProposal[]) => run("drop", async () => { for (const p of items) await patch(p, "dismissed"); }, items.length === 1 ? "Quitado de la lista" : `${items.length} quitados de la lista`);
  const connect = (bank: string) =>
    run("connect", async () => {
      const { url } = (await api.post("/bank/connect", { bank })).data;
      setAdding(false);
      // En web, en la misma ventana: Safari bloquea las que se abren después de esperar.
      if (Platform.OS === "web") window.location.assign(url);
      else await Linking.openURL(url);
    });
  const link = (walletId: number | null) => {
    const account = linking!;
    setLinking(null);
    void run(`link${account.id}`, () => api.patch(`/bank/accounts/${account.id}`, { walletId }), walletId ? "Cuentas unidas" : "Ya no se compara");
  };
  const disconnect = (c: BankConnection) =>
    ask(`Desconectar ${c.bank}`, "Se retira el permiso en tu banco y se borran sus propuestas. Tus movimientos y saldos de Finexa se quedan igual.", [
      { text: "Cancelar", style: "cancel" },
      { text: "Desconectar", style: "destructive", onPress: () => void run(`off${c.id}`, () => api.delete(`/bank/connections/${c.id}`), "Banco desconectado") },
    ]);

  // Recién conectado aún no hay nada leído: se lee al volver, sin tener que pedirlo.
  const unread = connections.some((c) => c.status === "active" && !c.syncedAt && !c.error);
  const failing = connections.some((c) => c.status === "expired" || c.error);
  const firstRead = useRef(false);
  useEffect(() => {
    if (!unread || firstRead.current) return;
    firstRead.current = true;
    void run("sync", () => api.post("/bank/sync"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unread]);

  const card = { backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border, marginBottom: 14, overflow: "hidden" as const };
  const line = { borderTopWidth: 1, borderTopColor: colors.border };
  const Title = ({ children }: { children: string }) => <Text accessibilityRole="header" style={{ fontSize: 16, fontWeight: "700", color: colors.text, marginBottom: 10, marginTop: 6 }}>{children}</Text>;
  const Btn = ({ id = "", ...rest }: { label: string; onPress: () => void; main?: boolean; danger?: boolean; id?: string }) => <BankBtn {...rest} disabled={Boolean(busy) && busy !== id} loading={Boolean(id) && busy === id} />;

  const list = pending.data?.proposals ?? [];
  const unlinked = pending.data?.unlinked ?? [];
  const dismissed = pending.data?.dismissed ?? [];
  // Solo se dice que no falta nada si de verdad se ha podido comparar todo.
  const empty = unlinked.length
    ? { icon: "link-outline" as const, color: colors.primary, title: "Falta un paso", text: "Elige a qué cuenta de Finexa corresponde la del banco para empezar a comparar." }
    : unread || failing
      ? { icon: "alert-circle-outline" as const, color: bad, title: failing ? "No se ha podido leer todo" : "Sin leer todavía", text: failing ? "Puede faltar algo por apuntar hasta que se arregle." : "Pulsa actualizar, arriba, para leer tus bancos." }
      : { icon: "checkmark-circle" as const, color: good, title: "Todo al día", text: "No queda nada del banco por revisar. Te avisaré si aparece algo nuevo." };
  const accountById = (id: number) => connections.flatMap((c) => c.accounts).find((a) => a.id === id);

  const reading = pending.isPending || (unread && busy === "sync");
  const proposals = connections.length > 0 && (
    <View>
      {!reading && !pending.isError && list.length > 0 ? (
        <>
          {(unlinked.length > 0 || failing) && <Text style={{ color: muted, fontSize: 14, lineHeight: 20, marginBottom: 12 }}>{failing ? "No se ha podido leer algún banco, así que puede faltar algo más." : "Hay cuentas del banco sin comparar todavía."}</Text>}
          <BankSuggestions list={list} categories={categories} wallets={wallets} busy={busy} onOpen={openForm} onDismiss={dismiss} />
        </>
      ) : (
        <View style={card}>
          {reading ? (
            <View style={{ padding: 18, flexDirection: "row", gap: 12, alignItems: "center" }}><ActivityIndicator color={colors.primary} /><Text style={{ color: muted, fontSize: 14 }}>Leyendo tus bancos</Text></View>
          ) : pending.isError ? (
            <View style={{ padding: 16, gap: 10, alignItems: "flex-start" }}><Text style={{ color: muted, fontSize: 14 }}>{bankError(pending.error)}</Text><Btn label="Reintentar" onPress={() => void refreshBanks()} /></View>
          ) : (
            <View style={{ paddingVertical: 34, paddingHorizontal: 24, gap: 10, alignItems: "center" }}>
              <Ionicons name={empty.icon} size={40} color={empty.color} />
              <Text accessibilityRole="header" style={{ fontSize: 18, fontWeight: "700", color: colors.text, textAlign: "center" }}>{empty.title}</Text>
              <Text style={{ color: muted, fontSize: 14, lineHeight: 20, textAlign: "center", maxWidth: 340 }}>{empty.text}</Text>
              {!isDesktop && (unlinked.length > 0 || failing) && <Btn main label={unlinked.length ? "Elegir cuentas" : "Ver mis bancos"} onPress={() => setTab("accounts")} />}
            </View>
          )}
        </View>
      )}
      {dismissed.length > 0 && (
        <View style={{ marginTop: -4, marginBottom: 14 }}>
          <Pressable accessibilityRole="button" aria-expanded={showDismissed} onPress={() => setShowDismissed(!showDismissed)} style={{ minHeight: 40, flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Text style={{ fontSize: 14, fontWeight: "600", color: colors.primary }}>{showDismissed ? "Ocultar los que quitaste" : `Ver los que quitaste (${dismissed.length})`}</Text>
          </Pressable>
          {showDismissed && <View style={card}>{dismissed.map((d, i) => (
            <View key={d.id} style={[{ padding: 12, flexDirection: "row", alignItems: "center", gap: 10 }, i > 0 && line]}>
              <View style={{ flex: 1, minWidth: 0 }}><Text style={{ fontSize: 14, color: colors.text }}>{d.type === "transfer" ? "Traspaso entre tus cuentas" : d.title || "Movimiento"}</Text><Text style={{ fontSize: 13, color: muted }}>{bankDay(d.date)}, {bankMoney(d.amount, d.currency)}</Text></View>
              <Btn label="Recuperar" id={`mark${d.id}`} onPress={() => void run(`mark${d.id}`, () => patch(d, "pending"), "De vuelta en la lista")} />
            </View>
          ))}</View>}
        </View>
      )}
    </View>
  );

  const accountRow = (a: BankAccount, i: number) => (
    <View key={a.id} style={[{ padding: 14, gap: 8 }, line]}>
      <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontSize: 15, fontWeight: "600", color: colors.text }}>{a.name}</Text>
          <Text style={{ fontSize: 13, color: muted, marginTop: 1 }}>{a.last4 ? `Termina en ${a.last4}` : a.currency}</Text>
        </View>
        <Text style={{ fontSize: 16, fontWeight: "700", color: colors.text }}>{a.balance === null ? "—" : bankMoney(a.balance, a.currency)}</Text>
      </View>
      {a.wallet && a.difference !== null && (
        <Text style={{ fontSize: 13, lineHeight: 18, color: Math.abs(a.difference) < 0.005 ? good : colors.text }}>{differenceText(a.difference, a.currency)}</Text>
      )}
      <Pressable accessibilityRole="button" disabled={Boolean(busy)} onPress={() => setLinking(a)} style={{ minHeight: 40, flexDirection: "row", alignItems: "center", gap: 7 }}>
        <Ionicons name="link-outline" size={17} color={colors.primary} />
        <Text style={{ fontSize: 14, fontWeight: "600", color: colors.primary, flexShrink: 1 }}>{a.wallet ? `Se compara con ${a.wallet.name}` : "Elegir la cuenta de Finexa"}</Text>
      </Pressable>
    </View>
  );

  const banks = (
    <View>
      {isDesktop && connections.length ? <Title>Tus bancos</Title> : null}
      {connections.map((c) => (
        <View key={c.id} style={card}>
          <View style={{ padding: 14, flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ fontSize: 16, fontWeight: "700", color: colors.text }}>{c.bank}</Text>
              <Text style={{ fontSize: 13, color: c.status === "expired" || c.error ? bad : muted, marginTop: 2, lineHeight: 18 }}>
                {c.status === "expired" ? "El permiso ha caducado" : c.error ?? (c.syncedAt ? `Leído ${bankDay(c.syncedAt.slice(0, 10)).toLowerCase()}. Permiso hasta el ${new Date(c.validUntil).toLocaleDateString("es-ES", { day: "numeric", month: "long" })}` : "Aún no se ha leído")}
              </Text>
            </View>
            {c.status === "expired" || new Date(c.validUntil).getTime() - Date.now() < 7 * 86_400_000 ? <Btn label="Renovar" main id="connect" onPress={() => void connect(c.bank)} /> : null}
            <Btn label="Desconectar" danger id={`off${c.id}`} onPress={() => disconnect(c)} />
          </View>
          {c.accounts.map(accountRow)}
        </View>
      ))}
      {!connections.length && (
        <View style={[card, { padding: 20, gap: 8 }]}>
          <Text style={{ fontSize: 17, fontWeight: "700", color: colors.text }}>Finexa te dirá qué falta por apuntar</Text>
          <Text style={{ fontSize: 14, lineHeight: 21, color: muted }}>Compara lo que llega de tu banco con lo que ya tienes y te propone el resto. Tú decides qué se apunta.</Text>
          {["Solo lee: no puede pagar ni mover dinero.", "La contraseña se escribe en tu banco, nunca aquí.", "Puedes desconectarlo cuando quieras."].map((t) => (
            <View key={t} style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}><Ionicons name="checkmark" size={17} color={good} style={{ marginTop: 2 }} /><Text style={{ flex: 1, fontSize: 14, lineHeight: 21, color: colors.text }}>{t}</Text></View>
          ))}
        </View>
      )}
      <View style={{ flexDirection: "row" }}><Btn label={connections.length ? "Conectar otro banco" : "Conectar mi banco"} main={!connections.length} id="connect" onPress={() => setAdding(true)} /></View>
    </View>
  );

  const readNow = connections.length > 0 && (
    <Pressable accessibilityRole="button" accessibilityLabel="Leer los bancos ahora" disabled={Boolean(busy)} onPress={() => void run("sync", () => api.post("/bank/sync"), "Bancos leídos")}
      style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: colors.card }}>
      {busy === "sync" ? <ActivityIndicator size="small" color={colors.primary} /> : <Ionicons name="refresh" size={19} color={colors.text} />}
    </Pressable>
  );

  return (
    <SafeAreaView edges={isDesktop ? [] : undefined} style={{ flex: 1, backgroundColor: isDesktop ? undefined : colors.background }}>
      <View style={isDesktop ? { paddingHorizontal: 32, paddingTop: 16, width: "100%", maxWidth: 1180, alignSelf: "center" } : { paddingHorizontal: 20 }}>
        <AppHeader title="Bancos" showProfile={false} showBack={!isDesktop} showDatePicker={false} rightElement={readNow || <View />} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: isDesktop ? 32 : 20, paddingBottom: 60, width: "100%", maxWidth: 1180, alignSelf: "center" }}
        refreshControl={<RefreshControl refreshing={false} onRefresh={() => void refreshBanks()} />}>
        {status.isPending ? <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} /> : status.isError ? (
          <View style={{ gap: 12, alignItems: "flex-start" }}><Text style={{ color: muted, fontSize: 15 }}>No se han podido abrir tus bancos.</Text><Btn label="Reintentar" onPress={() => void refreshBanks()} /></View>
        ) : !enabled ? (
          <Text style={{ color: muted, fontSize: 15, lineHeight: 22 }}>La conexión con bancos no está activada en tu cuenta.</Text>
        ) : isDesktop && connections.length ? (
          <View style={{ flexDirection: "row", gap: 24, alignItems: "flex-start" }}><View style={{ flex: 1.6, minWidth: 0 }}>{proposals}</View><View style={{ flex: 1, minWidth: 0 }}>{banks}</View></View>
        ) : connections.length ? (
          <>
            <View style={{ marginBottom: 18 }}><SegmentedTabs<"todo" | "accounts"> dense={false} value={tab} onChange={setTab} options={[{ key: "todo", label: list.length ? `Por apuntar (${list.length})` : "Por apuntar" }, { key: "accounts", label: "Mis cuentas" }]} /></View>
            {tab === "todo" ? proposals : banks}
          </>
        ) : banks}
      </ScrollView>

      <Picker visible={Boolean(linking)} title={linking ? `¿Qué cuenta de Finexa es ${linking.name}?` : ""} onClose={() => setLinking(null)}
        rows={[...wallets.filter((w) => w.kind !== "investment" && (w.currency ?? "EUR") === linking?.currency).map((w) => ({ key: String(w.id), label: w.name, icon: w.emoji, onPress: () => link(w.id) })),
          ...(linking && accountById(linking.id)?.wallet ? [{ key: "none", label: "No comparar esta cuenta", onPress: () => link(null) }] : [])]}
        empty="No tienes ninguna cuenta en esa moneda." />
      <BankPicker visible={adding} busy={busy === "connect"} onClose={() => setAdding(false)} onPick={(b) => void connect(b)} />
    </SafeAreaView>
  );
}

type Row = { key: string; label: string; icon?: string | null; onPress: () => void };
function BankPicker({ visible, busy, onClose, onPick }: { visible: boolean; busy: boolean; onClose: () => void; onPick: (bank: string) => void }) {
  const banks = useBankList(visible);
  return <Picker visible={visible} title="Elige tu banco" search onClose={onClose} loading={banks.isPending || busy}
    note="Se abrirá tu banco para que des el permiso allí."
    rows={(banks.data ?? []).map((b) => ({ key: b.name, label: b.name, onPress: () => onPick(b.name) }))}
    empty={banks.isError ? bankError(banks.error) : "No encuentro ese banco."} />;
}
function Picker({ visible, title, note, rows, empty, search = false, loading = false, onClose }: { visible: boolean; title: string; note?: string; rows: Row[]; empty: string; search?: boolean; loading?: boolean; onClose: () => void }) {
  const { colors } = useTheme();
  const [text, setText] = useState("");
  const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const shown = rows.filter((r) => plain(r.label).includes(plain(text.trim())));
  return (
    <Modal isVisible={visible} onBackdropPress={onClose} onBackButtonPress={onClose} onModalHide={() => setText("")} backdropOpacity={0.4} style={{ justifyContent: "flex-end", margin: 0, alignItems: "center" }}>
      <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 32, maxHeight: "80%", width: "100%", maxWidth: 560 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Text accessibilityRole="header" style={{ flex: 1, fontSize: 18, fontWeight: "700", color: colors.text }}>{title}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={onClose} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}><Ionicons name="close" size={22} color={colors.textSecondary} /></Pressable>
        </View>
        {note ? <Text style={{ fontSize: 14, color: colors.textSecondary, marginBottom: 10 }}>{note}</Text> : null}
        {search ? <TextInput value={text} onChangeText={setText} placeholder="Buscar" accessibilityLabel="Buscar" placeholderTextColor={colors.textSecondary} style={{ height: 46, borderRadius: 14, paddingHorizontal: 14, fontSize: 16, backgroundColor: colors.card, color: colors.text, marginBottom: 6 }} /> : null}
        {loading ? <ActivityIndicator color={colors.primary} style={{ margin: 28 }} /> : (
          <ScrollView keyboardShouldPersistTaps="handled">
            {shown.map((r, i) => (
              <Pressable key={r.key} accessibilityRole="button" onPress={r.onPress} style={({ pressed }) => ({ minHeight: 52, flexDirection: "row", alignItems: "center", gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, opacity: pressed ? 0.6 : 1 })}>
                {r.icon ? <WalletIcon emoji={r.icon} size={22} /> : null}
                <Text style={{ flex: 1, fontSize: 16, color: colors.text }}>{r.label}</Text>
                <Ionicons name="chevron-forward" size={17} color={colors.textSecondary} />
              </Pressable>
            ))}
            {!shown.length ? <Text style={{ paddingVertical: 20, fontSize: 15, color: colors.textSecondary }}>{empty}</Text> : null}
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}
