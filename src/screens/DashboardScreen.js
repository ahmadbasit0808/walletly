import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { getBalances, getTransactions } from "../db/database";
import { useTheme } from "../context/ThemeContext";

const TYPE_LABELS = {
  my_expense: "My Expense",
  cash_received: "Others Cash",
  father_expense: "Father's Expense",
  father_pays_cash: "Father Paid (Cash)",
  weekly_allowance: "Weekly Allowance",
  online_received: "Online Received",
  online_spent: "Online Spent",
  cashout: "Cashout (Online→Cash)",
  deposit: "Deposit (Cash→Online)",
  father_pays_online: "Father Paid (Online)",
};

const TYPE_COLORS = {
  my_expense: "#ff6b6b",
  cash_received: "#69db7c",
  father_expense: "#ffa94d",
  father_pays_cash: "#69db7c",
  weekly_allowance: "#74c0fc",
  online_received: "#69db7c",
  online_spent: "#ff6b6b",
  cashout: "#a9e34b",
  deposit: "#a9e34b",
  father_pays_online: "#69db7c",
};

function BalanceCard({ title, amount, color, icon, theme }) {
  return (
    <View
      style={[
        styles.balanceCard,
        { borderColor: color, backgroundColor: theme.card },
      ]}
    >
      <Ionicons name={icon} size={20} color={color} />
      <Text style={[styles.balanceTitle, { color: theme.textSecondary }]}>
        {title}
      </Text>
      <Text style={[styles.balanceAmount, { color }]}>
        ₨ {amount.toLocaleString()}
      </Text>
    </View>
  );
}

function TransactionItem({ item, onPress, theme }) {
  const color = TYPE_COLORS[item.type] || "#aaa";
  const date = new Date(item.date);
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const hours = date.getHours();
  const dateStr = `${date.getDate()} ${months[date.getMonth()]} - ${hours % 12 || 12}:${String(date.getMinutes()).padStart(2, "0")} ${hours < 12 ? "AM" : "PM"}`;
  return (
    <TouchableOpacity
      style={[styles.txItem, { backgroundColor: theme.card }]}
      onPress={() => onPress(item)}
      activeOpacity={0.7}
    >
      <View style={[styles.txDot, { backgroundColor: color }]} />
      <View style={styles.txInfo}>
        <Text style={[styles.txDesc, { color: theme.text }]}>
          {item.description}
        </Text>
        <Text style={[styles.txType, { color: theme.textMuted }]}>
          {TYPE_LABELS[item.type] || item.type}
        </Text>
      </View>
      <View style={styles.txRight}>
        <Text style={[styles.txAmount, { color }]}>
          ₨ {item.amount.toLocaleString()}
        </Text>
        <Text style={[styles.txDate, { color: theme.textMuted }]}>
          {dateStr}
        </Text>
      </View>
      <Ionicons
        name="chevron-forward"
        size={16}
        color={theme.textMuted}
        style={{ marginLeft: 8 }}
      />
    </TouchableOpacity>
  );
}

export default function DashboardScreen({ navigation }) {
  const { theme } = useTheme();
  const [balances, setBalances] = useState({ cash: 0, online: 0, pending: 0 });

  const [transactions, setTransactions] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    const b = await getBalances();
    const t = await getTransactions(5);
    setBalances(b);
    setTransactions(t);
  };

  useFocusEffect(
    useCallback(() => {
      load();
    }, []),
  );
  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#6c63ff"
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.header, { color: theme.text }]}>
          Walletly - Finance Tracker
        </Text>

        <View style={styles.balanceRow}>
          <BalanceCard
            title="Cash"
            amount={balances.cash}
            color="#69db7c"
            icon="cash-outline"
            theme={theme}
          />
          <BalanceCard
            title="Online"
            amount={balances.online}
            color="#74c0fc"
            icon="phone-portrait-outline"
            theme={theme}
          />
        </View>

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            Recent Transactions
          </Text>
          <TouchableOpacity onPress={() => navigation.navigate("History")}>
            <Text style={styles.seeAll}>See All</Text>
          </TouchableOpacity>
        </View>

        {transactions.length === 0 ? (
          <Text style={[styles.empty, { color: theme.textMuted }]}>
            No transactions yet. Add your first one!
          </Text>
        ) : (
          transactions.map((t) => (
            <TransactionItem
              key={t.id}
              item={t}
              theme={theme}
              onPress={(item) =>
                navigation.navigate("TransactionDetail", { transaction: item })
              }
            />
          ))
        )}
        <View style={{ height: 100 }} />
      </ScrollView>

      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate("AddTransaction")}
      >
        <Ionicons name="add" size={28} color="#fff" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { fontSize: 22, fontWeight: "700", padding: 20, paddingBottom: 12 },
  balanceRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    gap: 12,
    marginBottom: 12,
  },
  balanceCard: {
    flex: 1,
    borderRadius: 16,
    padding: 16,
    alignItems: "center",
    borderWidth: 1,
  },
  balanceTitle: { fontSize: 12, marginTop: 6 },
  balanceAmount: { fontSize: 20, fontWeight: "700", marginTop: 4 },

  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 16, fontWeight: "600" },
  seeAll: { color: "#6c63ff", fontSize: 13 },
  txItem: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 12,
    padding: 14,
  },
  txDot: { width: 10, height: 10, borderRadius: 5, marginRight: 12 },
  txInfo: { flex: 1 },
  txDesc: { fontSize: 14, fontWeight: "500" },
  txType: { fontSize: 11, marginTop: 2 },
  txRight: { alignItems: "flex-end" },
  txAmount: { fontSize: 14, fontWeight: "600" },
  txDate: { fontSize: 11, marginTop: 2 },
  empty: { textAlign: "center", marginTop: 40, fontSize: 14 },
  fab: {
    position: "absolute",
    bottom: 24,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#6c63ff",
    justifyContent: "center",
    alignItems: "center",
    elevation: 8,
    shadowColor: "#6c63ff",
    shadowOpacity: 0.5,
    shadowRadius: 10,
  },
});
