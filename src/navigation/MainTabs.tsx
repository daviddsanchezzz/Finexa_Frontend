import React, { useEffect, useState } from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import BottomNav from "../components/BottomTab";
import { BottomTabLayoutContext } from './BottomTabLayoutContext';
import { takeBankLink } from "../utils/bankLink";
import { readQuickAddFromSession, clearQuickAddFromSession, fetchCategorySuggestion } from "../utils/quickAdd";

const Tab = createBottomTabNavigator();

export default function MainTabs({ navigation }: any) {
  const [bottomTabHeight, setBottomTabHeight] = useState(0);
  useEffect(() => {
    const params = readQuickAddFromSession();
    if (!params) return;
    clearQuickAddFromSession();
    let cancelled = false;
    const id = setTimeout(async () => {
      // Si este comercio siempre tuvo la misma categoría (y subcategoría), se
      // preselecciona; si no hay historial o falla, el formulario va sin ella.
      const suggestion = await fetchCategorySuggestion(params.merchant);
      if (cancelled) return;
      navigation.navigate('Add', {
        prefillData: {
          type: 'expense',
          amount: params.amount,
          currency: params.currency ?? undefined,
          description: params.merchant,
          cardName: params.cardName,
          quickAddId: params.qid,
          date: new Date().toISOString(),
          categoryId: suggestion?.categoryId,
          subcategoryId: suggestion?.subcategoryId ?? undefined,
        },
      });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [navigation]);
  useEffect(() => {
    // Como el pago rápido: el navegador necesita un instante para estar listo.
    const id = setTimeout(() => {
      if (takeBankLink()) navigation.navigate("Banks");
    }, 300);
    return () => clearTimeout(id);
  }, [navigation]);
  return (
    <BottomTabLayoutContext.Provider value={bottomTabHeight}>
    <Tab.Navigator
      tabBar={(props) => <BottomNav {...props} onHeightChange={setBottomTabHeight} />}
      screenOptions={{ headerShown: false }}
    >
      <Tab.Screen
        name="Home"
        options={{ tabBarLabel: "Inicio" }}
        getComponent={() =>
          require("../screens/Mobile/home/HomeScreen").default
        }
      />

      <Tab.Screen
        name="Stats"
        options={{ tabBarLabel: "Estadísticas" }}
        getComponent={() =>
          require("../screens/Mobile/stats/StatsScreen").default
        }
      />

      <Tab.Screen
        name="Add"
        getComponent={() =>
          require("../screens/Mobile/addTransaction/AddTransactionScreen").default
        }
      />

      <Tab.Screen
        name="PinnedModule"
        getComponent={() => require("./PinnedModuleTabScreen").default}
      />

      <Tab.Screen
        name="Finances"
        options={{ tabBarLabel: "Presupuestos" }}
        getComponent={() =>
          require("../screens/Mobile/finances/FinancesScreen").default
        }
      />
    </Tab.Navigator>
    </BottomTabLayoutContext.Provider>
  );
}
