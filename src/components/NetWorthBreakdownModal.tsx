import React, { useState } from "react";
import { Dimensions, Modal, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors as staticColors } from "../theme/theme";
import { useTheme } from "../context/ThemeContext";
import { formatEuro } from "../utils/currency";
import IconCircleButton from "./IconCircleButton";

interface Props {
  visible: boolean;
  onClose: () => void;
  onOpenDetails: () => void;
  current: number;
  periodDelta: number;
  periodLabel: string;
  savings: number;
  investmentResult: number;
  // Aportaciones externas a inversiones (p. ej. de la empresa) en el periodo.
  externalContributions?: number;
  adjustments: number;
  // Para explicar los ajustes (ver useNetWorthTrend): cierre de partida y movimientos excluidos de estadísticas.
  baselineInfo?: { label: string; amount: number; manual: boolean } | null;
  excludedNet?: number;
}

const signedMoney = (value: number) =>
  `${value >= 0 ? "+" : "−"}${formatEuro(Math.abs(value))} €`;

function BreakdownRow({
  icon,
  iconColor,
  iconBackground,
  label,
  caption,
  value,
  onPress,
  expanded,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
  iconBackground: string;
  label: string;
  caption: string;
  value: number;
  onPress?: () => void;
  expanded?: boolean;
}) {
  const { colors: t } = useTheme();
  const valueColor = Math.abs(value) < 0.005 ? t.textMuted : value >= 0 ? staticColors.success : staticColors.danger;

  const Wrapper: any = onPress ? TouchableOpacity : View;
  return (
    <Wrapper
      {...(onPress ? { onPress, activeOpacity: 0.7 } : {})}
      style={{ flexDirection: "row", alignItems: "center", paddingVertical: 11 }}
    >
      <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: iconBackground, alignItems: "center", justifyContent: "center", marginRight: 10 }}>
        <Ionicons name={icon} size={17} color={iconColor} />
      </View>
      <View style={{ flex: 1, paddingRight: 10 }}>
        <Text style={{ fontSize: 13.5, fontWeight: "700", color: t.text }}>{label}</Text>
        <Text style={{ fontSize: 11, color: t.textMuted, marginTop: 1 }}>{caption}</Text>
      </View>
      <Text style={{ fontSize: 14, fontWeight: "800", color: valueColor, fontVariant: ["tabular-nums"] }}>
        {signedMoney(value)}
      </Text>
      {onPress ? (
        <Ionicons name={expanded ? "chevron-up" : "information-circle-outline"} size={expanded ? 16 : 18} color={t.textMuted} style={{ marginLeft: 6 }} />
      ) : null}
    </Wrapper>
  );
}

function ExplainLine({ label, value, strong, signed }: { label: string; value: number; strong?: boolean; signed?: boolean }) {
  const { colors: t } = useTheme();
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 }}>
      <Text style={{ flex: 1, paddingRight: 8, fontSize: 12, color: strong ? t.text : t.textSecondary, fontWeight: strong ? "700" : "500" }}>{label}</Text>
      <Text style={{ fontSize: 12, color: t.text, fontWeight: strong ? "800" : "600", fontVariant: ["tabular-nums"] }}>
        {signed ? signedMoney(value) : `${formatEuro(value)} €`}
      </Text>
    </View>
  );
}

/** Explica de dónde sale "Ajustes y conciliación": es lo que queda al restar ahorro e inversiones al cambio total. */
function AdjustmentsExplanation({
  current,
  initial,
  savings,
  investmentResult,
  externalContributions,
  adjustments,
  baselineInfo,
  excludedNet,
  periodLabel,
}: {
  current: number;
  initial: number;
  savings: number;
  investmentResult: number;
  externalContributions: number;
  adjustments: number;
  baselineInfo?: { label: string; amount: number; manual: boolean } | null;
  excludedNet: number;
  periodLabel: string;
}) {
  const { colors: t } = useTheme();
  const start = baselineInfo?.amount ?? initial;
  const expected = start + savings + investmentResult + externalContributions;
  const hasExcluded = Math.abs(excludedNet) >= 0.005;
  const unexplained = adjustments - (hasExcluded ? excludedNet : 0);
  const startLabel = baselineInfo
    ? `Patrimonio al ${baselineInfo.label} (${baselineInfo.manual ? "guardado" : "calculado"})`
    : "Patrimonio inicial";
  const bullets: string[] = [];
  if (Math.abs(unexplained) >= 0.005) {
    bullets.push("Saldos de alguna cuenta cambiados a mano (p. ej. con «Cuadrar cuentas»), sin un ingreso o gasto que lo justifique.");
    if (baselineInfo) {
      bullets.push(
        baselineInfo.manual
          ? `El ${baselineInfo.label} es un valor guardado (lo fija el cierre automático del día 1 a las 05:00, o lo editaste tú). Si después llegan valoraciones de inversión con fecha del mes anterior —los precios de los fondos de ayer se guardan a media mañana—, suben tus cuentas pero no ese cierre.`
          : `El ${baselineInfo.label} se calculó arrastrando los meses anteriores y puede haberse desviado de tus cuentas reales (por ejemplo, un mes sin el resultado de inversiones registrado).`
      );
    }
    bullets.push("Cambios de valoración de inversiones o de divisa que no se han registrado como resultado.");
  }

  return (
    <View style={{ backgroundColor: t.card, borderRadius: 14, padding: 12, marginTop: 2, marginBottom: 8 }}>
      <Text style={{ fontSize: 12.5, fontWeight: "800", color: t.text, marginBottom: 4 }}>¿De dónde sale esta diferencia?</Text>
      <Text style={{ fontSize: 11.5, color: t.textSecondary, lineHeight: 16, marginBottom: 8 }}>
        Es lo que no explican tus ingresos, gastos ni inversiones {periodLabel}: la diferencia entre lo que deberías tener y lo que
        suman realmente tus cuentas hoy.
      </Text>

      <ExplainLine label={startLabel} value={start} />
      <ExplainLine label="+ Ahorro del periodo" value={savings} signed />
      <ExplainLine label="+ Resultado de inversiones" value={investmentResult} signed />
      {Math.abs(externalContributions) >= 0.005 ? <ExplainLine label="+ Aportaciones externas" value={externalContributions} signed /> : null}
      <View style={{ height: 1, backgroundColor: t.border, marginVertical: 4 }} />
      <ExplainLine label="Lo que deberías tener" value={expected} strong />
      <ExplainLine label="Suma real de tus cuentas hoy" value={current} strong />
      <ExplainLine label="Diferencia (= ajustes)" value={adjustments} strong signed />

      {hasExcluded || Math.abs(unexplained) >= 0.005 ? (
        <View style={{ marginTop: 8 }}>
          <Text style={{ fontSize: 11.5, fontWeight: "800", color: t.text, marginBottom: 3 }}>Qué la compone</Text>
          {hasExcluded ? (
            <>
              <ExplainLine label="Movimientos excluidos de estadísticas" value={excludedNet} signed />
              <Text style={{ fontSize: 10.5, color: t.textMuted, marginBottom: 4 }}>
                Mueven el saldo de tus cuentas, pero no cuentan como ingreso ni gasto.
              </Text>
            </>
          ) : null}
          {Math.abs(unexplained) >= 0.005 ? (
            <>
              <ExplainLine label="Sin identificar" value={unexplained} signed />
              <Text style={{ fontSize: 10.5, color: t.textMuted, marginBottom: 2 }}>Puede deberse a:</Text>
              {bullets.map((b, i) => (
                <Text key={i} style={{ fontSize: 10.5, color: t.textMuted, lineHeight: 15, marginTop: 2 }}>
                  • {b}
                </Text>
              ))}
            </>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export default function NetWorthBreakdownModal({
  visible,
  onClose,
  onOpenDetails,
  current,
  periodDelta,
  periodLabel,
  savings,
  investmentResult,
  externalContributions = 0,
  adjustments,
  baselineInfo,
  excludedNet = 0,
}: Props) {
  const { colors: t } = useTheme();
  const insets = useSafeAreaInsets();
  const initial = current - periodDelta;
  const [showWhy, setShowWhy] = useState(false);
  const canExplain = Math.abs(adjustments) >= 0.005;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity
        activeOpacity={1}
        onPress={onClose}
        style={{ flex: 1, backgroundColor: "rgba(15,23,42,0.45)", justifyContent: "flex-end" }}
      >
        <TouchableOpacity activeOpacity={1} onPress={() => {}}>
          <View
            style={{
              backgroundColor: t.surface,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              paddingHorizontal: 20,
              paddingTop: 18,
              paddingBottom: Math.max(insets.bottom, 16) + 8,
            }}
          >
            <ScrollView
              style={{ maxHeight: Dimensions.get("window").height * 0.78 }}
              showsVerticalScrollIndicator={false}
              bounces={false}
            >
            <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 14 }}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={{ fontSize: 19, fontWeight: "800", color: t.text }}>Variación del patrimonio</Text>
                <Text style={{ fontSize: 12.5, color: t.textSecondary, marginTop: 3 }}>
                  Así se compone el cambio {periodLabel}.
                </Text>
              </View>
              <IconCircleButton icon="close" onPress={onClose} size={30} iconSize={16} />
            </View>

            <View style={{ alignItems: "center", backgroundColor: t.card, borderRadius: 16, paddingVertical: 12, marginBottom: 6 }}>
              <Text style={{ fontSize: 11, fontWeight: "700", color: t.textMuted, letterSpacing: 0.6 }}>CAMBIO TOTAL</Text>
              <Text
                style={{ fontSize: 24, fontWeight: "900", color: periodDelta >= 0 ? staticColors.success : staticColors.danger, marginTop: 2, fontVariant: ["tabular-nums"] }}
              >
                {signedMoney(periodDelta)}
              </Text>
            </View>

            <BreakdownRow
              icon="wallet-outline"
              iconColor={t.primary}
              iconBackground="#EEF2FF"
              label="Ahorro del periodo"
              caption="Ingresos menos gastos"
              value={savings}
            />
            <BreakdownRow
              icon="trending-up-outline"
              iconColor="#7C3AED"
              iconBackground="#F3E8FF"
              label="Resultado de inversiones"
              caption="Ganancias y pérdidas del periodo"
              value={investmentResult}
            />
            {Math.abs(externalContributions) >= 0.005 ? (
              <BreakdownRow
                icon="gift-outline"
                iconColor="#0D9488"
                iconBackground="#CCFBF1"
                label="Aportaciones externas"
                caption="Dinero de otros en tus inversiones"
                value={externalContributions}
              />
            ) : null}
            <BreakdownRow
              icon="options-outline"
              iconColor="#64748B"
              iconBackground="#F1F5F9"
              label="Ajustes y conciliación"
              caption={canExplain ? "Diferencias de saldo y valoración · toca para ver por qué" : "Diferencias de saldo y valoración"}
              value={adjustments}
              onPress={canExplain ? () => setShowWhy((v) => !v) : undefined}
              expanded={showWhy}
            />
            {showWhy && canExplain ? (
              <AdjustmentsExplanation
                current={current}
                initial={initial}
                savings={savings}
                investmentResult={investmentResult}
                externalContributions={externalContributions}
                adjustments={adjustments}
                baselineInfo={baselineInfo}
                excludedNet={excludedNet}
                periodLabel={periodLabel}
              />
            ) : null}

            <View style={{ borderTopWidth: 1, borderTopColor: t.border, marginTop: 3, paddingTop: 12, gap: 8 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ fontSize: 12.5, color: t.textSecondary }}>Patrimonio inicial</Text>
                <Text style={{ fontSize: 13, fontWeight: "700", color: t.text, fontVariant: ["tabular-nums"] }}>{formatEuro(initial)} €</Text>
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ fontSize: 12.5, color: t.textSecondary }}>Patrimonio actual</Text>
                <Text style={{ fontSize: 14, fontWeight: "800", color: t.text, fontVariant: ["tabular-nums"] }}>{formatEuro(current)} €</Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={onOpenDetails}
              activeOpacity={0.8}
              style={{ marginTop: 18, height: 44, borderRadius: 13, backgroundColor: t.primary, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}
            >
              <Text style={{ color: "white", fontSize: 13.5, fontWeight: "700" }}>Ver evolución completa</Text>
              <Ionicons name="arrow-forward" size={15} color="white" />
            </TouchableOpacity>
            </ScrollView>
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}
