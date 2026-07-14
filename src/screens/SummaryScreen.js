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
import { getTransactionsByDateRange } from "../db/database";
import { useTheme } from "../context/ThemeContext";

const EXPENSE_TYPES = ["my_expense", "online_spent"];
const INCOME_TYPES = ["online_received", "cashout", "cash_received"];

function getWeekRange(offset = 0) {
  const now = new Date();
  const day = now.getDay();
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((day + 6) % 7) + offset * 7);
  monday.setHours(0, 0, 0, 0);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);
  return { start: monday, end: sunday };
}

function getMonthRange(offset = 0) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const end = new Date(
    now.getFullYear(),
    now.getMonth() + offset + 1,
    0,
    23,
    59,
    59,
    999,
  );
  return { start, end };
}

function StatRow({ label, value, color, theme }) {
  return (
    <View style={[styles.statRow, { borderBottomColor: theme.border }]}>
      <Text style={[styles.statLabel, { color: theme.textSecondary }]}>
        {label}
      </Text>
      <Text style={[styles.statValue, { color: color || theme.text }]}>
        ₨ {value.toLocaleString()}
      </Text>
    </View>
  );
}

function CategoryBreakdown({ transactions, theme }) {
  const categories = {};
  transactions.forEach((t) => {
    if (!categories[t.type]) categories[t.type] = 0;
    categories[t.type] += t.amount;
  });

  const TYPE_LABELS = {
    my_expense: "My Expenses",
    cash_received: "Others Cash",
    online_received: "Online Received",
    online_spent: "Online Spent",
    cashout: "Cashout",
    deposit: "Deposit",
  };

  return (
    <View style={[styles.card, { backgroundColor: theme.card }]}>
      <Text style={[styles.cardTitle, { color: theme.textSecondary }]}>
        By Category
      </Text>
      {Object.entries(categories).map(([type, total]) => (
        <StatRow
          key={type}
          label={TYPE_LABELS[type] || type}
          value={total}
          theme={theme}
        />
      ))}
      {Object.keys(categories).length === 0 && (
        <Text style={[styles.empty, { color: theme.textMuted }]}>
          No transactions
        </Text>
      )}
    </View>
  );
}

export default function SummaryScreen() {
  const { theme } = useTheme();
  const [mode, setMode] = useState("week");
  const [offset, setOffset] = useState(0);
  const [transactions, setTransactions] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    const range =
      mode === "week" ? getWeekRange(offset) : getMonthRange(offset);
    const data = await getTransactionsByDateRange(
      range.start.toISOString(),
      range.end.toISOString(),
    );
    setTransactions(data);
  };

  useFocusEffect(
    useCallback(() => {
      load();
    }, [mode, offset]),
  );
  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const totalSpent = transactions
    .filter((t) => EXPENSE_TYPES.includes(t.type))
    .reduce((s, t) => s + t.amount, 0);
  const totalReceived = transactions
    .filter((t) => INCOME_TYPES.includes(t.type))
    .reduce((s, t) => s + t.amount, 0);

  const getRangeLabel = () => {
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
    if (mode === "week") {
      const { start, end } = getWeekRange(offset);
      return `${start.getDate()} ${months[start.getMonth()]} – ${end.getDate()} ${months[end.getMonth()]}`;
    } else {
      const { start } = getMonthRange(offset);
      return start.toLocaleString("default", {
        month: "long",
        year: "numeric",
      });
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.bg }]}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor="#6c63ff"
        />
      }
    >
      <View style={[styles.toggleRow, { backgroundColor: theme.card }]}>
        <TouchableOpacity
          style={[styles.toggleBtn, mode === "week" && styles.toggleActive]}
          onPress={() => {
            setMode("week");
            setOffset(0);
          }}
        >
          <Text
            style={[
              styles.toggleText,
              { color: theme.textMuted },
              mode === "week" && styles.toggleTextActive,
            ]}
          >
            Weekly
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.toggleBtn, mode === "month" && styles.toggleActive]}
          onPress={() => {
            setMode("month");
            setOffset(0);
          }}
        >
          <Text
            style={[
              styles.toggleText,
              { color: theme.textMuted },
              mode === "month" && styles.toggleTextActive,
            ]}
          >
            Monthly
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.navRow}>
        <TouchableOpacity
          style={styles.navBtn}
          onPress={() => setOffset((o) => o - 1)}
        >
          <Text style={styles.navText}>‹ Prev</Text>
        </TouchableOpacity>
        <Text style={[styles.rangeLabel, { color: theme.text }]}>
          {getRangeLabel()}
        </Text>
        <TouchableOpacity
          style={styles.navBtn}
          onPress={() => setOffset((o) => o + 1)}
          disabled={offset >= 0}
        >
          <Text style={[styles.navText, offset >= 0 && { opacity: 0.3 }]}>
            Next ›
          </Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.card, { backgroundColor: theme.card }]}>
        <Text style={[styles.cardTitle, { color: theme.textSecondary }]}>
          Overview
        </Text>
        <StatRow
          label="Total Spent (You)"
          value={totalSpent}
          color="#ff6b6b"
          theme={theme}
        />

        <StatRow
          label="Cash Received"
          value={totalReceived}
          color="#69db7c"
          theme={theme}
        />

        <View style={styles.divider} />
        <StatRow
          label="Net (Received - Spent)"
          value={totalReceived - totalSpent}
          color={totalReceived - totalSpent >= 0 ? "#69db7c" : "#ff6b6b"}
          theme={theme}
        />
      </View>

      <CategoryBreakdown transactions={transactions} theme={theme} />
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  toggleRow: {
    flexDirection: "row",
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
  },
  toggleBtn: { flex: 1, padding: 10, borderRadius: 10, alignItems: "center" },
  toggleActive: { backgroundColor: "#6c63ff" },
  toggleText: { fontWeight: "600" },
  toggleTextActive: { color: "#fff" },
  navRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  navBtn: { padding: 8 },
  navText: { color: "#6c63ff", fontSize: 16, fontWeight: "600" },
  rangeLabel: { fontSize: 14, fontWeight: "600" },
  card: { borderRadius: 16, padding: 16, marginBottom: 16 },
  cardTitle: {
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 12,
  },
  statRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  statLabel: { fontSize: 14 },
  statValue: { fontSize: 14, fontWeight: "600" },
  divider: { height: 1, backgroundColor: "#6c63ff33", marginVertical: 8 },
  empty: { textAlign: "center", padding: 20 },
});
