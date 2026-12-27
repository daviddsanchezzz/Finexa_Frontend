import { quickAddCurrency } from "../../../utils/quickAddCurrency";
import React from "react";
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { colors } from "../../../theme/theme";
import AppHeader from "../../../components/AppHeader";
import FriendRequestModal from "../../../components/FriendRequestModal";
import TripInviteModal from "../../../components/TripInviteModal";
import { useNotificationsFeed, FeedNotification } from "../../../hooks/useNotificationsFeed";
import { useFriendRequestFromNotification } from "../../../hooks/useFriendRequestFromNotification";
import { useTripInviteFromNotification } from "../../../hooks/useTripInviteFromNotification";

function timeAgo(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "ahora";
  if (mins < 60) return `hace ${mins}min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `hace ${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `hace ${days}d`;
  return new Date(iso).toLocaleDateString("es-ES", { day: "2-digit", month: "short" });
}

function iconForType(type: string | null) {
  switch (type) {
    case "friend_request":
      return { name: "person-add-outline" as const, bg: "#F3E8FF", color: "#8B5CF6" };
    case "friend_accepted":
      return { name: "checkmark-circle-outline" as const, bg: "#DCFCE7", color: "#16A34A" };
    case "recurring_transaction":
      return { name: "repeat-outline" as const, bg: "#F3E8FF", color: "#A855F7" };
    case "budget_threshold":
      return { name: "pie-chart-outline" as const, bg: "#EEF2FF", color: "#6366F1" };
    case "trip_invite":
      return { name: "airplane-outline" as const, bg: "#DBEAFE", color: "#2563EB" };
    case "trip_invite_accepted":
      return { name: "checkmark-circle-outline" as const, bg: "#DCFCE7", color: "#16A34A" };
    case "trip_reminder_transport":
      return { name: "car-outline" as const, bg: "#DBEAFE", color: "#2563EB" };
    case "trip_reminder_checkin":
    case "trip_reminder_checkout":
      return { name: "bed-outline" as const, bg: "#DCFCE7", color: "#16A34A" };
    case "trip_expense_added":
      return { name: "receipt-outline" as const, bg: "#FEF3C7", color: "#D97706" };
    case "quick_transaction":
      return { name: "card-outline" as const, bg: "#DBEAFE", color: "#2563EB" };
    case "bank_missing":
    case "bank_expiring":
      return { name: "business-outline" as const, bg: "#DBEAFE", color: "#1D4ED8" };
    default:
      return { name: "notifications-outline" as const, bg: "#F3F4F6", color: "#6B7280" };
  }
}

export default function NotificationsScreen() {
  const navigation = useNavigation<any>();
  const { notifications, isLoading, unreadCount, markRead, markAllRead } = useNotificationsFeed();
  const friendReq = useFriendRequestFromNotification();
  const tripInv = useTripInviteFromNotification();

  const handlePress = (n: FeedNotification) => {
    if (n.type === "friend_request") friendReq.handlePress(n);
    else if (n.type === "trip_invite") tripInv.handlePress(n);
    else if (n.type === "bank_missing" || n.type === "bank_expiring") {
      void markRead(n.id);
      navigation.navigate("Banks");
    }
    else if (n.type === "quick_transaction") {
      const d = (n.data ?? {}) as { amount?: number; merchant?: string; cardName?: string; qid?: string; currency?: string; rawQuery?: string };
      navigation.navigate("MainTabs", {
        screen: "Add",
        params: {
          prefillData: {
            type: "expense",
            amount: d.amount,
            currency: quickAddCurrency(d),
            description: d.merchant,
            cardName: d.cardName,
            quickAddId: d.qid,
            date: new Date().toISOString(),
          },
        },
      });
      // No se marca como leída aquí: solo se resuelve cuando el gasto
      // realmente se guarda (para que siga recordándotelo si cierras sin guardar).
    }
    // El resto de tipos no hacen nada especial al tocarlas — marcarlas como
    // leídas es una acción explícita (botón X), no un efecto secundario del tap.
  };

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="px-5 pb-2">
        <AppHeader
          title="Notificaciones"
          showProfile={false}
          showDatePicker={false}
          showBack={true}
          rightElement={
            <TouchableOpacity
              onPress={() => navigation.navigate("NotificationSettings")}
              activeOpacity={0.7}
              style={{
                width: 36,
                height: 36,
                borderRadius: 16,
                backgroundColor: "#F3F4F6",
                borderWidth: 1.2,
                borderColor: "#E5E7EB",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="settings-outline" size={18} color={colors.text} />
            </TouchableOpacity>
          }
        />
      </View>

      {unreadCount > 0 && (
        <View style={{ paddingHorizontal: 20, alignItems: "flex-end", marginBottom: 4 }}>
          <TouchableOpacity onPress={() => markAllRead()} activeOpacity={0.7}>
            <Text style={{ fontSize: 13, fontWeight: "700", color: colors.primary }}>
              Marcar todas como leídas
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {isLoading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : notifications.length === 0 ? (
        <View style={{ alignItems: "center", paddingVertical: 60 }}>
          <Ionicons name="notifications-outline" size={32} color="#CBD5E1" />
          <Text style={{ color: "#94A3B8", fontSize: 13, marginTop: 8 }}>No tienes notificaciones</Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 40 }}
        >
          {notifications.map((n, idx) => {
            const icon = iconForType(n.type);
            return (
              <TouchableOpacity
                key={n.id}
                onPress={() => handlePress(n)}
                activeOpacity={0.7}
                style={{
                  flexDirection: "row",
                  alignItems: "flex-start",
                  paddingVertical: 14,
                  gap: 12,
                  borderBottomWidth: idx !== notifications.length - 1 ? 1 : 0,
                  borderBottomColor: "#F3F4F6",
                  opacity: n.read ? 0.6 : 1,
                }}
              >
                <View
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 10,
                    backgroundColor: icon.bg,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons name={icon.name} size={19} color={icon.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: n.read ? "600" : "800", color: "#0F172A" }}>
                    {n.title}
                  </Text>
                  <Text style={{ fontSize: 12, color: "#9CA3AF", marginTop: 2 }}>
                    {n.message} · {timeAgo(n.createdAt)}
                  </Text>
                </View>
                {!n.read && (
                  <TouchableOpacity
                    onPress={(e: any) => {
                      e?.stopPropagation?.();
                      markRead(n.id);
                    }}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    activeOpacity={0.6}
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 11,
                      alignItems: "center",
                      justifyContent: "center",
                      marginTop: 2,
                    }}
                  >
                    <Ionicons name="close" size={16} color="#9CA3AF" />
                  </TouchableOpacity>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      <FriendRequestModal
        visible={!!friendReq.selectedRequest}
        request={friendReq.selectedRequest}
        onClose={friendReq.closeDetail}
        onAccept={friendReq.handleAccept}
        onReject={friendReq.handleReject}
        loading={friendReq.actionLoading}
      />

      <TripInviteModal
        visible={!!tripInv.selectedMemberId}
        memberId={tripInv.selectedMemberId}
        onClose={tripInv.closeDetail}
        onAccept={tripInv.handleAccept}
        onReject={tripInv.handleReject}
        loading={tripInv.actionLoading}
      />
    </SafeAreaView>
  );
}
