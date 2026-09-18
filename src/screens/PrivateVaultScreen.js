import React, { useCallback, useState } from "react";
import { View, Text, StyleSheet } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { getPrivateNetWorth, getSavingsBalance } from "../db/database";
import { useTheme } from "../context/ThemeContext";

function StatCard({ label, value, icon, color, theme }) {
  return (
    <View style={[styles.card, { backgroundColor: theme.card }]}> 
      <View style={[styles.cardIcon, { backgroundColor: `${color}22` }]}> 
        <Ionicons name={icon} size={20} color={color} /> 
      </View> 
      <Text style={[styles.cardLabel, { color: theme.textSecondary }]}>{label}</Text> 
      <Text style={[styles.cardValue, { color }]}>{value}</Text> 
    </View>
  );
}

export default function PrivateVaultScreen({ route }) {
  const { theme } = useTheme();
  const unlocked = route?.params?.unlocked === true;
  const [savings, setSavings] = useState(0);
  const [privateTotal, setPrivateTotal] = useState(0);

  const loadState = async () => {
    const [savingsBalance, total] = await Promise.all([
      getSavingsBalance(),
      getPrivateNetWorth(),
    ]);

    setSavings(savingsBalance);
    setPrivateTotal(total);
  };

  useFocusEffect(
    useCallback(() => {
      void loadState();
    }, []),
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}> 
      <View style={[styles.headerCard, { backgroundColor: theme.card }]}> 
        <View style={styles.headerTextWrap}> 
          <Text style={[styles.title, { color: theme.text }]}>Private Vault</Text> 
          <Text style={[styles.subtitle, { color: theme.textMuted }]}> 
            {unlocked
              ? "Your private values are visible now."
              : "Unlock from Settings to view your private values."}
          </Text> 
        </View> 
        <View
          style={[
            styles.lockBtn,
            { backgroundColor: unlocked ? "#12b88622" : "#f59f0022" },
          ]}
        >
          <Ionicons
            name={unlocked ? "lock-open-outline" : "lock-closed-outline"}
            size={20}
            color={unlocked ? "#12b886" : "#f59f00"}
          />
        </View> 
      </View> 

      <View style={styles.grid}> 
        <StatCard
          label="Savings"
          value={unlocked ? `₨ ${(Number.isFinite(savings) ? savings : 0).toLocaleString()}` : "₨ ••••"}
          icon="archive-outline"
          color="#f59f00"
          theme={theme}
        />
        <StatCard
          label="Private Total"
          value={unlocked ? `₨ ${(Number.isFinite(privateTotal) ? privateTotal : 0).toLocaleString()}` : "₨ ••••"}
          icon="wallet-outline"
          color="#6c63ff"
          theme={theme}
        />
      </View> 
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  headerCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 18,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#f59f0022",
  },
  headerTextWrap: { flex: 1 },
  title: { fontSize: 20, fontWeight: "700" },
  subtitle: { fontSize: 13, marginTop: 4 },
  lockBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  grid: { gap: 12 },
  card: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#f0f0f0",
  },
  cardIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },
  cardLabel: { fontSize: 13, marginBottom: 6 },
  cardValue: { fontSize: 22, fontWeight: "700" },
});
