import React, { useEffect, useState } from "react";
import { View, ActivityIndicator, Text, StatusBar } from "react-native";
import { useOTAUpdate } from "./src/hooks/useOTAUpdate";
import { enableScreens } from "react-native-screens";
import { NavigationContainer } from "@react-navigation/native";
import { ThemeProvider, useTheme } from "./src/context/ThemeContext";

enableScreens();
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";
import { initDb, getSetting } from "./src/db/database";
import SetupScreen from "./src/screens/SetupScreen";
import DashboardScreen from "./src/screens/DashboardScreen";
import AddTransactionScreen from "./src/screens/AddTransactionScreen";
import HistoryScreen from "./src/screens/HistoryScreen";
import SummaryScreen from "./src/screens/SummaryScreen";
import TransactionDetailScreen from "./src/screens/TransactionDetailScreen";
import SettingsScreen from "./src/screens/SettingsScreen";
import OpeningBalancesScreen from "./src/screens/OpeningBalancesScreen";
import PrivateVaultScreen from "./src/screens/PrivateVaultScreen";

import DebtorsScreen from "./src/screens/DebtorsScreen";
import DebtorDetailScreen from "./src/screens/DebtorDetailScreen";

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const TAB_ICONS = {
  Dashboard: "home-outline",
  History: "list-outline",
  Summary: "bar-chart-outline",
  Settings: "settings-outline",
};

function MainTabs() {
  const { theme } = useTheme();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, size }) => (
          <Ionicons name={TAB_ICONS[route.name]} size={size} color={color} />
        ),
        tabBarActiveTintColor: "#6c63ff",
        tabBarInactiveTintColor: theme.textMuted,
        tabBarStyle: {
          backgroundColor: theme.tabBar,
          borderTopColor: theme.border,
          paddingBottom: 4,
        },
        headerStyle: { backgroundColor: theme.header },
        headerTintColor: theme.text,
        headerTitleStyle: { fontWeight: "700" },
      })}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="History" component={HistoryScreen} />
      <Tab.Screen name="Summary" component={SummaryScreen} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

function AppInner() {
  const [ready, setReady] = useState(false);
  const [setupDone, setSetupDone] = useState(false);
  const { isChecking, updateMessage } = useOTAUpdate();
  const { theme } = useTheme();

  useEffect(() => {
    (async () => {
      await initDb();
      const done = await getSetting("setup_done");
      setSetupDone(done === "1");
      setReady(true);
    })();
  }, []);

  if (!ready || isChecking) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: theme.bg,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <ActivityIndicator size="large" color="#6c63ff" />
        {updateMessage && (
          <Text style={{ color: theme.textSecondary, marginTop: 12 }}>
            {updateMessage}
          </Text>
        )}
      </View>
    );
  }

  if (!setupDone) {
    return <SetupScreen onComplete={() => setSetupDone(true)} />;
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Main" component={MainTabs} />
        <Stack.Screen
          name="Debtors"
          component={DebtorsScreen}
          options={{
            headerShown: true,
            title: "People & Debtors",
            headerStyle: { backgroundColor: theme.header },
            headerTintColor: theme.text,
          }}
        />
        <Stack.Screen
          name="DebtorDetail"
          component={DebtorDetailScreen}
          options={({ route }) => ({
            headerShown: true,
            title: route.params?.debtorName || "Person Ledger",
            headerStyle: { backgroundColor: theme.header },
            headerTintColor: theme.text,
          })}
        />
        <Stack.Screen
          name="TransactionDetail"
          component={TransactionDetailScreen}
          options={{
            headerShown: true,
            title: "Transaction Detail",
            headerStyle: { backgroundColor: theme.header },
            headerTintColor: theme.text,
          }}
        />
        <Stack.Screen
          name="AddTransaction"
          component={AddTransactionScreen}
          options={{
            headerShown: true,
            title: "Add Transaction",
            headerStyle: { backgroundColor: theme.header },
            headerTintColor: theme.text,
            presentation: "modal",
          }}
        />
        <Stack.Screen
          name="OpeningBalances"
          component={OpeningBalancesScreen}
          options={{
            headerShown: true,
            title: "Opening Balance",
            headerStyle: { backgroundColor: theme.header },
            headerTintColor: theme.text,
          }}
        />
        <Stack.Screen
          name="PrivateVault"
          component={PrivateVaultScreen}
          options={{
            headerShown: true,
            title: "Private Vault",
            headerStyle: { backgroundColor: theme.header },
            headerTintColor: theme.text,
          }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <StatusBarController />
      <AppInner />
    </ThemeProvider>
  );
}

function StatusBarController() {
  const { isDark } = useTheme();
  return (
    <StatusBar
      barStyle={isDark ? "light-content" : "dark-content"}
      backgroundColor={isDark ? "#0f0f1a" : "#f2f2f7"}
    />
  );
}
