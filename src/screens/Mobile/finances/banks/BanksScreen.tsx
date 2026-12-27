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
import { useAuth } from "../../../../context/AuthContext";
import { useUIStore } from "../../../../store/uiStore";
import { BankAccount, bankError, BankConnection, markProposals, refreshBanks, useBankList, useBankProposals, useBankStatus } from "../../../../hooks/useBanks";
import SegmentedTabs from "../../../../components/SegmentedTabs";
import BankSuggestions, { BankBtn } from "./BankSuggestions";
import { accountLabel, BankCategory, bankDay, bankMoney, BankProposal, proposalPrefill } from "../../../../utils/bankFormat";

type Wallet = { id: number; name: string; emoji?: string | null; kind?: string; currency?: string };
type Prefill = ReturnType<typeof proposalPrefill>;
type Props = { isDesktop?: boolean; onAdd?: (prefill: Prefill) => void };

export default function BanksScreen({ isDesktop = false, onAdd }: Props) {
  const { colors, isDark } = useTheme();
  const { user } = useAuth();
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
  // null: lista normal. Si no, lo que se queda al quitar el resto.
  const [keep, setKeep] = useState<Set<number> | null>(null);
  const [undo, setUndo] = useState<BankProposal[]>([]);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(undoTimer.current), []);

  const good = isDark ? "#4ADE80" : "#15803D";
  const bad = isDark ? "#FCA5A5" : "#B91C1C";
  const warn = isDark ? "#FBBF24" : "#B45309";
  const muted = colors.textSecondary;
  const longDay = (iso: string) => new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "long" });
  const readAt = (iso: string) => `${bankDay(new Date(iso).toLocaleDateString("sv-SE")).toLowerCase()} a las ${new Date(iso).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}`;
  // El logo de la cuenta de Finexa con la que se compara, si lo tiene.
  const icon = (c: BankConnection) => wallets.find((w) => w.id === c.accounts.find((a) => a.wallet)?.wallet?.id)?.emoji ?? null;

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
  const failed = (error: unknown) => { toast(bankError(error), "error"); void refreshBanks(); };
  // Se quita al momento y se puede deshacer. Lo quitado seguido se deshace junto.
  const dismiss = (items: BankProposal[]) => {
    if (!items.length) return;
    markProposals(items, "dismissed").catch(failed);
    setKeep(null);
    setUndo((old) => [...old, ...items]);
    clearTimeout(undoTimer.current);
    undoTimer.current = setTimeout(() => setUndo([]), 8000);
  };
  const restore = (items: BankProposal[]) => { setUndo([]); markProposals(items, "pending").catch(failed); };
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
  const options = (c: BankConnection) =>
    ask(c.bank, `Permiso hasta el ${longDay(c.validUntil)}`, [
      { text: "Renovar el permiso", onPress: () => void connect(c.bank) },
      { text: "Desconectar", style: "destructive", onPress: () => setTimeout(() => disconnect(c), 350) },
      { text: "Cancelar", style: "cancel" },
    ]);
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
  const going = keep ? list.filter((p) => !keep.has(p.id)) : [];
  const unlinked = pending.data?.unlinked ?? [];
  const dismissed = pending.data?.dismissed ?? [];
  // Solo se dice que no falta nada si de verdad se ha podido comparar todo.
  const empty = unlinked.length
    ? { icon: "link-outline" as const, color: colors.primary, title: "Falta un paso", text: "Elige a qué cuenta de Finexa corresponde la del banco para empezar a comparar." }
    : unread || failing
      ? { icon: "alert-circle-outline" as const, color: bad, title: failing ? "No se ha podido leer todo" : "Sin leer todavía", text: failing ? "Puede faltar algo por apuntar hasta que se arregle." : "Pulsa actualizar, arriba, para leer tus bancos." }
      : { icon: "checkmark-circle" as const, color: good, title: "Todo al día", text: "No queda nada del banco por revisar. Te avisaré si aparece algo nuevo." };
  const accountById = (id: number) => connections.flatMap((c) => c.accounts).find((a) => a.id === id);

  const linked = connections.flatMap((c) => c.accounts).filter((a) => a.wallet && a.difference !== null);
  const gaps = linked.map((a) => ({ name: a.wallet!.name, difference: a.difference!, currency: a.currency }));
  const reading = pending.isPending || (unread && busy === "sync");
  const proposals = connections.length > 0 && (
    <View>
      {!reading && !pending.isError && list.length > 0 ? (
        <>
          {(unlinked.length > 0 || failing) && <Text style={{ color: muted, fontSize: 14, lineHeight: 20, marginBottom: 12 }}>{failing ? "No se ha podido leer algún banco, así que puede faltar algo más." : "Hay cuentas del banco sin comparar todavía."}</Text>}
          <BankSuggestions list={list} categories={categories} wallets={wallets} gaps={gaps} keep={keep} onKeep={setKeep} onOpen={openForm} onDismiss={dismiss} />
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
              <Btn label="Recuperar" onPress={() => restore([d as BankProposal])} />
            </View>
          ))}</View>}
        </View>
      )}
    </View>
  );

  const figure = (label: string, value: string, color = colors.text) => (
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text style={{ fontSize: 13, color: muted }}>{label}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 17, fontWeight: "700", color, marginTop: 2, fontVariant: ["tabular-nums"] }}>{value}</Text>
    </View>
  );
  const accountRow = (a: BankAccount, siblings: BankAccount[]) => {
    const even = a.difference !== null && Math.abs(a.difference) < 0.005;
    return (
      <View key={a.id} style={[{ padding: 16, gap: 14 }, line]}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: "600", color: colors.text }}>{accountLabel(a, siblings, user?.name)}</Text>
            {a.last4 ? <Text style={{ fontSize: 13, color: muted, marginTop: 1 }}>Termina en {a.last4}</Text> : null}
          </View>
          {a.wallet && a.difference !== null && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
              <Ionicons name={even ? "checkmark-circle" : "alert-circle"} size={17} color={even ? good : warn} />
              <Text style={{ fontSize: 14, fontWeight: "600", color: even ? good : warn }}>{even ? "Cuadra" : "No cuadra"}</Text>
            </View>
          )}
        </View>
        <View style={{ flexDirection: "row", gap: 10 }}>
          {figure("En el banco", a.balance === null ? "Sin leer" : bankMoney(a.balance, a.currency))}
          {a.wallet && figure("En Finexa", bankMoney(a.wallet.balance, a.currency))}
          {a.wallet && a.difference !== null && !even && figure("Diferencia", `${a.difference > 0 ? "+" : "−"}${bankMoney(Math.abs(a.difference), a.currency)}`, warn)}
        </View>
        <Pressable accessibilityRole="button" disabled={Boolean(busy)} onPress={() => setLinking(a)} style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 12, borderRadius: 12, backgroundColor: a.wallet ? colors.card : colors.primary, flexDirection: "row", alignItems: "center", gap: 8, opacity: pressed ? 0.75 : 1 })}>
          <Ionicons name="link-outline" size={17} color={a.wallet ? muted : "white"} />
          <Text numberOfLines={1} style={{ flex: 1, fontSize: 14, fontWeight: a.wallet ? "500" : "600", color: a.wallet ? colors.text : "white" }}>{a.wallet ? `Se compara con ${a.wallet.name}` : "Elegir la cuenta de Finexa"}</Text>
          {a.wallet ? <Text style={{ fontSize: 14, fontWeight: "600", color: colors.primary }}>Cambiar</Text> : <Ionicons name="chevron-forward" size={16} color="white" />}
        </Pressable>
      </View>
    );
  };
  const idleRow = (a: BankAccount, siblings: BankAccount[]) => (
    <Pressable key={a.id} accessibilityRole="button" onPress={() => setLinking(a)} style={({ pressed }) => [{ minHeight: 48, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 10, opacity: pressed ? 0.6 : 1 }, line]}>
      <Text numberOfLines={1} style={{ flex: 1, fontSize: 14, color: muted }}>{accountLabel(a, siblings, user?.name)}, vacía y sin usar</Text>
      <Text style={{ fontSize: 14, fontWeight: "600", color: colors.primary }}>Comparar</Text>
    </Pressable>
  );

  const banks = (
    <View>
      {isDesktop && connections.length ? <Title>Tus bancos</Title> : null}
      {connections.map((c) => {
        const over = c.status === "expired";
        const soon = over || new Date(c.validUntil).getTime() - Date.now() < 7 * 86_400_000;
        const idle = c.accounts.filter((a) => a.idle);
        return (
          <View key={c.id} style={card}>
            <View style={{ paddingLeft: 16, paddingRight: 8, paddingVertical: 14, flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View style={{ width: 42, height: 42, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: `${colors.primary}14` }}>
                {icon(c) ? <WalletIcon emoji={icon(c)} size={24} /> : <Ionicons name="business" size={20} color={colors.primary} />}
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={{ fontSize: 17, fontWeight: "700", color: colors.text }}>{c.bank}</Text>
                <Text style={{ fontSize: 13, color: over || c.error ? bad : muted, marginTop: 1, lineHeight: 18 }}>{over ? "El permiso ha caducado" : c.error ?? (c.syncedAt ? `Leído ${readAt(c.syncedAt)}` : "Aún no se ha leído")}</Text>
              </View>
              {soon ? <Btn label="Renovar" main id="connect" onPress={() => void connect(c.bank)} /> : null}
              <Pressable accessibilityRole="button" accessibilityLabel={`Opciones de ${c.bank}`} disabled={Boolean(busy)} onPress={() => options(c)} style={({ pressed }) => ({ width: 44, height: 44, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.5 : 1 })}>
                {busy === `off${c.id}` ? <ActivityIndicator size="small" color={colors.primary} /> : <Ionicons name="ellipsis-horizontal" size={20} color={muted} />}
              </Pressable>
            </View>
            {c.accounts.filter((a) => !a.idle).map((a) => accountRow(a, c.accounts))}
            {idle.map((a) => idleRow(a, c.accounts))}
          </View>
        );
      })}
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
      <ScrollView contentContainerStyle={{ paddingHorizontal: isDesktop ? 32 : 20, paddingBottom: keep || undo.length ? 130 : 60, width: "100%", maxWidth: 1180, alignSelf: "center" }}
        refreshControl={<RefreshControl refreshing={false} onRefresh={() => void refreshBanks()} />}>
        {status.isPending ? <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} /> : status.isError ? (
          <View style={{ gap: 12, alignItems: "flex-start" }}><Text style={{ color: muted, fontSize: 15 }}>No se han podido abrir tus bancos.</Text><Btn label="Reintentar" onPress={() => void refreshBanks()} /></View>
        ) : !enabled ? (
          <Text style={{ color: muted, fontSize: 15, lineHeight: 22 }}>La conexión con bancos no está activada en tu cuenta.</Text>
        ) : isDesktop && connections.length ? (
          <View style={{ flexDirection: "row", gap: 24, alignItems: "flex-start" }}><View style={{ flex: 1.6, minWidth: 0 }}>{proposals}</View><View style={{ flex: 1, minWidth: 0 }}>{banks}</View></View>
        ) : connections.length ? (
          <>
            <View style={{ marginBottom: 18 }}><SegmentedTabs<"todo" | "accounts"> dense={false} value={tab} onChange={(t) => { setKeep(null); setTab(t); }} options={[{ key: "todo", label: list.length ? `Por revisar (${list.length})` : "Por revisar" }, { key: "accounts", label: "Mis cuentas" }]} /></View>
            {tab === "todo" ? proposals : banks}
          </>
        ) : banks}
      </ScrollView>

      {keep && list.length > 0 ? (
        <Bar>
          <Pressable accessibilityRole="button" onPress={() => setKeep(null)} style={{ minHeight: 48, paddingHorizontal: 14, justifyContent: "center" }}><Text style={{ fontSize: 15, fontWeight: "600", color: colors.text }}>Cancelar</Text></Pressable>
          <View style={{ flex: 1 }}><BankBtn main label={going.length ? `Quitar ${going.length}${going.length < list.length ? ` y dejar ${list.length - going.length}` : ""}` : "Nada que quitar"} disabled={!going.length} onPress={() => dismiss(going)} /></View>
        </Bar>
      ) : undo.length > 0 ? (
        <Bar>
          <Text accessibilityLiveRegion="polite" style={{ flex: 1, paddingLeft: 10, fontSize: 15, fontWeight: "500", color: colors.text }}>{undo.length === 1 ? "1 quitado" : `${undo.length} quitados`}</Text>
          <Pressable accessibilityRole="button" onPress={() => restore(undo)} style={{ minHeight: 48, paddingHorizontal: 14, justifyContent: "center" }}><Text style={{ fontSize: 15, fontWeight: "700", color: colors.primary }}>Deshacer</Text></Pressable>
        </Bar>
      ) : null}

      <Picker visible={Boolean(linking)} title="¿Con qué cuenta de Finexa se compara?" onClose={() => setLinking(null)}
        rows={[...wallets.filter((w) => w.kind !== "investment" && (w.currency ?? "EUR") === linking?.currency).map((w) => ({ key: String(w.id), label: w.name, icon: w.emoji, onPress: () => link(w.id) })),
          ...(linking && accountById(linking.id)?.wallet ? [{ key: "none", label: "No comparar esta cuenta", onPress: () => link(null) }] : [])]}
        empty="No tienes ninguna cuenta en esa moneda." />
      <BankPicker visible={adding} busy={busy === "connect"} onClose={() => setAdding(false)} onPick={(b) => void connect(b)} />
    </SafeAreaView>
  );
}

/** Barra fija abajo: lo que se va a quitar, o deshacer lo quitado. */
function Bar({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 16, right: 16, bottom: 24, alignItems: "center" }}>
      <View style={{ width: "100%", maxWidth: 520, flexDirection: "row", alignItems: "center", gap: 8, padding: 8, borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, shadowColor: "#000", shadowOpacity: 0.16, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 8 }}>{children}</View>
    </View>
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
