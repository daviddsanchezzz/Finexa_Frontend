import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { ActivityIndicator, Platform, View } from "react-native";
import { useAuth } from "../context/AuthContext";

import LoginScreen from "../screens/Mobile/auth/LoginScreen";
import RegisterScreen from "../screens/Mobile/auth/RegisterScreen";
import MainTabs from "./MainTabs";

export type RootStackParamList = {
  MainTabs: undefined;
  Profile: undefined;
  Categories: undefined;
  Login: undefined;
  Register: undefined;
  Wallets: undefined;
  CategoryTransactions: undefined;
  ReconcileAccounts: undefined;
  Banks: undefined;
  Transfers: undefined;
  EditMonth: undefined;
  BudgetCreate: undefined;
  BudgetEdit: undefined;
  BudgetTransactions: undefined;
  DebtDetail: undefined;
  DebtForm: undefined;
  DebtEdit: undefined;
  Debts: undefined;
  Budgets: undefined;
  Goals: undefined;
  GoalDetail: { goalId: number };
  GoalForm: { goalId?: number } | undefined;
  GoalAllocations: { goalId: number };
  GoalManualEntryForm: { goalId: number; entryId?: number };
  Projects: undefined;
  ProjectForm: undefined;
  ProjectDetail: undefined;
  ProjectManualEntryForm: undefined;
  Trips: undefined;
  TripForm: undefined;
  TripDetail: undefined;
  TripPlanForm: undefined;
  RecurringTransactions: undefined;
  Investments: undefined;
  InvestmentForm: undefined;
  InvestmentValuation: undefined;
  InvestmentValuationImport: undefined;
  InvestmentDetail: undefined;
  Reports: undefined;
  ReportsPdfViewer: { path?: string; title?: string; base64?: string; fileName?: string } | undefined;
  InvestmentOperation: undefined;
  InvestmentComposition: undefined;
  InvestmentTargetAllocation: undefined;
  Notifications: undefined;
  NotificationSettings: undefined;
  Friends: undefined;
  BiometricSetup: undefined;
  NetWorth: undefined;
  FinancialHealth: undefined;
  FinancesSettings: undefined;
  MyDocuments: undefined;
  QuickAddSettings: undefined;
  TripDocuments: {
    tripId: number;
    destination?: string | null;
    tripName?: string | null;
    endDate?: string | null;
    countryStays?: { country: string; startDate?: string | null; endDate?: string | null }[] | null;
  };
  DestinationInfo: { tripId: number; destination?: string | null; countryStays?: { country: string }[]; tripName?: string | null };
  PhraseBook: { phraseLanguage: string; destinationName?: string };
  TripGallery: { tripId: number; tripName?: string | null; destination?: string | null; startDate?: string | null; endDate?: string | null };
  Reservas: undefined;
  Contactos: undefined;
  Maleta: undefined;
  WorldOverview: undefined;
  CountryChecklist: { continent?: "europe" | "asia" | "north_america" | "south_america" | "africa" | "oceania" } | undefined;
  Wonders: undefined;
  WonderDetail: { wonderKey: string };
  TripCompanions: { tripId: number; tripName?: string };
  Account: undefined;
  HelpCenter: undefined;
  AboutFinexa: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function MobileNavigator() {
  const { user, hydrated, checkingSession } = useAuth();

  // 1) Espera a leer storage
  if (!hydrated) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  // 2) Espera a restaurar sesión (refresh + /auth/me)
  if (checkingSession) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }



  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {user ? (
        <>
          <Stack.Screen name="MainTabs" component={MainTabs} />

          <Stack.Screen
            name="Profile"
            getComponent={() =>
              require("../screens/Mobile/profile/ProfileScreen").default
            }
          />

          <Stack.Screen
            name="Categories"
            getComponent={() =>
              require("../screens/Mobile/categories/CategoriesScreen").default
            }
          />

          <Stack.Screen
            name="Wallets"
            getComponent={() =>
              require("../screens/Mobile/wallets/WalletsScreen").default
            }
          />

          <Stack.Screen
            name="CategoryTransactions"
            getComponent={() =>
              require("../screens/Mobile/stats/CategoryTransactionsCreen").default
            }
          />

          <Stack.Screen
            name="Banks"
            getComponent={() =>
              require("../screens/Mobile/finances/banks/BanksScreen").default
            }
          />

          <Stack.Screen
            name="ReconcileAccounts"
            getComponent={() =>
              require("../screens/Mobile/profile/ReconcileAccountsCreen").default
            }
          />

          <Stack.Screen
            name="Transfers"
            getComponent={() =>
              require("../screens/Mobile/wallets/TransferScreen").default
            }
          />

          <Stack.Screen
            name="EditMonth"
            getComponent={() =>
              require("../screens/Mobile/stats/EditMonthScreen").default
            }
          />

          <Stack.Screen
            name="BudgetCreate"
            getComponent={() =>
              require("../screens/Mobile/finances/budgets/BudgetCreateScreen").default
            }
          />

          <Stack.Screen
            name="BudgetEdit"
            getComponent={() =>
              require("../screens/Mobile/finances/budgets/BudgetEditScreen").default
            }
          />

          <Stack.Screen
            name="BudgetTransactions"
            getComponent={() =>
              require("../screens/Mobile/finances/budgets/BudgetTransactionsScreen").default
            }
          />

          <Stack.Screen
            name="DebtDetail"
            getComponent={() =>
              require("../screens/Mobile/finances/debts/DebtDetailScreen").default
            }
          />

          <Stack.Screen
            name="DebtForm"
            getComponent={() =>
              require("../screens/Mobile/finances/debts/DebtFormScreen").default
            }
          />

          <Stack.Screen
            name="DebtEdit"
            getComponent={() =>
              require("../screens/Mobile/finances/debts/DebtEditScreen").default
            }
          />

          <Stack.Screen
            name="Debts"
            getComponent={() =>
              require("../screens/Mobile/finances/debts/DebtsScreen").default
            }
          />

          <Stack.Screen
            name="Budgets"
            getComponent={() =>
              require("../screens/Mobile/finances/budgets/BudgetsScreen").default
            }
          />

          <Stack.Screen
            name="Goals"
            getComponent={() =>
              require("../screens/Mobile/finances/goals/GoalsScreen").default
            }
          />

          <Stack.Screen
            name="Projects"
            getComponent={() =>
              require("../screens/Mobile/finances/projects/ProjectsScreen").default
            }
          />

          <Stack.Screen name="GoalDetail" getComponent={() => require("../screens/Mobile/finances/goals/GoalDetailScreen").default} />
          <Stack.Screen name="GoalForm" getComponent={() => require("../screens/Mobile/finances/goals/GoalFormScreen").default} />
          <Stack.Screen name="GoalAllocations" getComponent={() => require("../screens/Mobile/finances/goals/GoalAllocationsScreen").default} />
          <Stack.Screen name="GoalManualEntryForm" getComponent={() => require("../screens/Mobile/finances/goals/GoalManualEntryFormScreen").default} />

          <Stack.Screen
            name="ProjectForm"
            getComponent={() =>
              require("../screens/Mobile/finances/projects/ProjectFormScreen").default
            }
          />

          <Stack.Screen
            name="ProjectDetail"
            getComponent={() =>
              require("../screens/Mobile/finances/projects/ProjectDetailScreen").default
            }
          />

          <Stack.Screen
            name="ProjectManualEntryForm"
            getComponent={() =>
              require("../screens/Mobile/finances/projects/ProjectManualEntryFormScreen").default
            }
          />

          <Stack.Screen
            name="Trips"
            getComponent={() =>
              require("../screens/Mobile/finances/travels/TravelsScreen").default
            }
          />

          <Stack.Screen
            name="TripForm"
            getComponent={() =>
              require("../screens/Mobile/finances/travels/TravelFormScreen").default
            }
          />

          <Stack.Screen
            name="TripDetail"
            getComponent={() =>
              require("../screens/Mobile/finances/travels/TripDetailScreen").default
            }
          />

          <Stack.Screen
            name="TripPlanForm"
            getComponent={() =>
              require("../screens/Mobile/finances/travels/TripPlanFormScreen").default
            }
          />

          <Stack.Screen
            name="RecurringTransactions"
            getComponent={() =>
              require("../screens/Mobile/finances/RecurringTransactions/RecurringTransactionsScreen").default
            }
          />

          <Stack.Screen
            name="Investments"
            getComponent={() =>
              require("../screens/Mobile/finances/invests/InvestmentsScreen").default
            }
          />

          <Stack.Screen
            name="InvestmentForm"
            getComponent={() =>
              require("../screens/Mobile/finances/invests/InvestmentFormScreen").default
            }
          />

          <Stack.Screen
            name="InvestmentValuation"
            getComponent={() =>
              require("../screens/Mobile/finances/invests/InvestmentValuationScreen").default
            }
          />

          <Stack.Screen
            name="InvestmentValuationImport"
            getComponent={() =>
              require("../screens/Mobile/finances/invests/InvestmentValuationImportScreen").default
            }
          />

          <Stack.Screen
            name="InvestmentDetail"
            getComponent={() =>
              require("../screens/Mobile/finances/invests/InvestmentDetailScreen").default
            }
          />

          <Stack.Screen
            name="InvestmentOperation"
            getComponent={() =>
              require("../screens/Mobile/finances/invests/InvestmentOperationScreen").default
            }
          />

          <Stack.Screen
            name="InvestmentComposition"
            getComponent={() =>
              require("../screens/Mobile/finances/invests/InvestmentCompositionScreen").default
            }
          />
          <Stack.Screen
            name="InvestmentTargetAllocation"
            getComponent={() =>
              require("../screens/Mobile/finances/invests/InvestmentTargetAllocationScreen").default
            }
          />

          <Stack.Screen
            name="Reports"
            getComponent={() =>
              require("../screens/Mobile/reports/ReportsScreen").default
            }
          />

          <Stack.Screen
            name="ReportsPdfViewer"
            getComponent={() =>
              require("../screens/Mobile/reports/ReportsPdfViewerScreen").default
            }
          />

          <Stack.Screen
            name="Notifications"
            getComponent={() =>
              require("../screens/Mobile/profile/NotificationsScreen").default
            }
          />

          <Stack.Screen
            name="NotificationSettings"
            getComponent={() =>
              require("../screens/Mobile/profile/NotificationSettingsScreen").default
            }
          />

          <Stack.Screen
            name="Friends"
            getComponent={() =>
              require("../screens/Mobile/profile/FriendsScreen").default
            }
          />

          <Stack.Screen
            name="BiometricSetup"
            getComponent={() =>
              require("../screens/Mobile/profile/BiometricSetupScreen").default
            }
          />

          <Stack.Screen
            name="NetWorth"
            getComponent={() =>
              require("../screens/Mobile/finances/NetWorthScreen").default
            }
          />

          <Stack.Screen
            name="FinancialHealth"
            getComponent={() =>
              require("../screens/Mobile/finances/FinancialHealthScreen").default
            }
          />

          <Stack.Screen
            name="FinancesSettings"
            getComponent={() =>
              require("../screens/Mobile/profile/FinancesSettingsScreen").default
            }
          />

          <Stack.Screen
            name="MyDocuments"
            getComponent={() =>
              require("../screens/Mobile/profile/MyDocumentsScreen").default
            }
          />

          <Stack.Screen
            name="QuickAddSettings"
            getComponent={() =>
              require("../screens/Mobile/profile/QuickAddSettingsScreen").default
            }
          />

          <Stack.Screen
            name="TripDocuments"
            getComponent={() =>
              require("../screens/Mobile/finances/travels/TripDocumentsScreen").default
            }
          />

          <Stack.Screen
            name="DestinationInfo"
            getComponent={() =>
              require("../screens/Mobile/finances/travels/DestinationInfoScreen").default
            }
          />

          <Stack.Screen
            name="TripGallery"
            getComponent={() =>
              require("../screens/Mobile/finances/travels/TripGalleryScreen").default
            }
          />

          <Stack.Screen
            name="PhraseBook"
            getComponent={() =>
              require("../screens/Mobile/finances/travels/PhraseBookScreen").default
            }
          />

          <Stack.Screen
            name="Reservas"
            getComponent={() =>
              require("../screens/Mobile/finances/travels/ReservasScreen").default
            }
          />

          <Stack.Screen
            name="Contactos"
            getComponent={() =>
              require("../screens/Mobile/finances/travels/ContactosScreen").default
            }
          />

          <Stack.Screen
            name="Maleta"
            getComponent={() =>
              require("../screens/Mobile/finances/travels/MaletaScreen").default
            }
          />

          <Stack.Screen
            name="WorldOverview"
            getComponent={() =>
              require("../screens/Mobile/finances/travels/WorldOverviewScreen").default
            }
          />

          <Stack.Screen
            name="CountryChecklist"
            getComponent={() =>
              require("../screens/Mobile/finances/travels/CountryChecklistScreen").default
            }
          />

          <Stack.Screen
            name="Wonders"
            getComponent={() =>
              require("../screens/Mobile/finances/travels/WondersScreen").default
            }
          />

          <Stack.Screen
            name="WonderDetail"
            getComponent={() =>
              require("../screens/Mobile/finances/travels/WonderDetailScreen").default
            }
          />

          <Stack.Screen
            name="TripCompanions"
            getComponent={() =>
              require("../screens/Mobile/finances/travels/TripCompanionsScreen").default
            }
          />


          <Stack.Screen
            name="Account"
            getComponent={() =>
              require("../screens/Mobile/profile/AccountScreen").default
            }
          />

          <Stack.Screen
            name="HelpCenter"
            getComponent={() =>
              require("../screens/Mobile/profile/HelpCenterScreen").default
            }
          />

          <Stack.Screen
            name="AboutFinexa"
            getComponent={() =>
              require("../screens/Mobile/profile/AboutFinexaScreen").default
            }
          />
        </>
      ) : (
        <>
          <Stack.Screen
            name="Login"
            component={LoginScreen}
            options={{ animation: Platform.OS === "web" ? "none" : "default" }}
          />
          <Stack.Screen
            name="Register"
            component={RegisterScreen}
            options={{ animation: Platform.OS === "web" ? "none" : "default" }}
          />
        </>
      )}
    </Stack.Navigator>
  );
}
