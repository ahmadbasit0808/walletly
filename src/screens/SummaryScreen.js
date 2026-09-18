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
import {
  getDebtors,
  getTransactionsByDateRange,
  getTypeLabel,
} from "../db/database";
import { useTheme } from "../context/ThemeContext";

const EXPENSE_TYPES = ["my_expense", "online_spent"];
const MONEY_TYPES = [
  "father_pays_cash",
  "cash_received",
  "father_pays_online",
  "online_received",
  "debt_paid_cash",
  "debt_paid_online",
];
const EXCLUDED_SUMMARY_TYPES = new Set(["savings_add", "savings_withdraw"]);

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
        ₨ {(Number.isFinite(value) ? value : 0).toLocaleString()}
      </Text>
    </View>
  );
}

function CategoryBreakdown({ transactions, theme }) {
  const categories = {};
  transactions.forEach((t) => {
    if (EXCLUDED_SUMMARY_TYPES.has(t.type)) return;
    const label = getTypeLabel(t.type, t.debtor_name);
    if (!categories[label]) categories[label] = 0;
    categories[label] += t.amount;
  });

  return (
    <View style={[styles.card, { backgroundColor: theme.card }]}>
      <Text style={[styles.cardTitle, { color: theme.textSecondary }]}>
        By Category
      </Text>
      {Object.entries(categories).map(([label, total]) => (
        <StatRow
          key={label}
          label={label}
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

function DebtorBreakdown({ debtors, transactions, theme }) {
  if (!debtors || debtors.length === 0) return null;

  // Calculate per-debtor stats for this period
  const debtorStats = debtors.map((d) => {
    const txs = transactions.filter((t) => t.debtor_id === d.id);
    const spentFor = txs
      .filter((t) => t.pending_effect > 0)
      .reduce((s, t) => s + t.amount, 0);
    const repaidBy = txs
      .filter((t) => t.pending_effect < 0)
      .reduce((s, t) => s + t.amount, 0);
    const netPeriod = spentFor - repaidBy;
    return {
      ...d,
      periodSpent: spentFor,
      periodRepaid: repaidBy,
      netPeriod,
      txCount: txs.length,
    };
  });

  return (
    <View style={[styles.card, { backgroundColor: theme.card }]}>
      <Text style={[styles.cardTitle, { color: theme.textSecondary }]}>
        People / Debt Summary
      </Text>
      {debtorStats.map((d) => (
        <View
          key={`summary-debtor-${d.id}`}
          style={[styles.debtorSummaryItem, { borderBottomColor: theme.border }]}
        >
          <View style={styles.debtorSummaryTop}>
            <Text style={[styles.debtorSummaryName, { color: theme.text }]}>
              {d.name}
            </Text>
            <Text
              style={[
                styles.debtorSummaryBalance,
                { color: d.current_balance >= 0 ? "#ffa94d" : "#ff6b6b" },
              ]}
            >
              ₨ {Math.abs(d.current_balance).toLocaleString()}{" "}
              <Text style={{ fontSize: 11, fontWeight: "normal" }}>
                {d.current_balance >= 0 ? "(owes)" : "(you owe)"}
              </Text>
            </Text>
          </View>
          <View style={styles.debtorSummarySub}>
            <Text style={[styles.debtorSummarySubText, { color: theme.textMuted }]}>
              This period: Spent ₨ {d.periodSpent.toLocaleString()} • Repaid ₨ {d.periodRepaid.toLocaleString()}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

export default function SummaryScreen() {
  const { theme } = useTheme();
  const [mode, setMode] = useState("week");
  const [offset, setOffset] = useState(0);
  const [debtors, setDebtors] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    const range =
      mode === "week" ? getWeekRange(offset) : getMonthRange(offset);
    const [data, d] = await Promise.all([
      getTransactionsByDateRange(
        range.start.toISOString(),
        range.end.toISOString(),
      ),
      getDebtors(),
    ]);
    setTransactions(data);
    setDebtors(d);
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
  const totalMoney = transactions
    .filter((t) => MONEY_TYPES.includes(t.type))
    .reduce((s, t) => s + t.amount, 0);
  const allowanceAdded = transactions
    .filter((t) => t.type === "weekly_allowance")
    .reduce((s, t) => s + t.amount, 0);
  const debtExpenses = transactions
    .filter((t) => t.pending_effect > 0 && t.type !== "weekly_allowance")
    .reduce((s, t) => s + t.amount, 0);
  const debtRepaid = transactions
    .filter((t) => t.pending_effect < 0)
    .reduce((s, t) => s + t.amount, 0);

  const singlePerson = debtors.length === 1 ? debtors[0] : null;
  const personExpenseLabel = singlePerson
    ? `${singlePerson.name}'s Expenses`
    : "People Expenses (Lent)";
  const personRepaidLabel = singlePerson
    ? `${singlePerson.name} Repaid`
    : "People Repayments";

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
          label="Total Spent"
          value={totalSpent}
          color="#ff6b6b"
          theme={theme}
        />
        <StatRow
          label={personExpenseLabel}
          value={debtExpenses}
          color="#ffa94d"
          theme={theme}
        />
        <StatRow
          label="Money Received"
          value={totalMoney}
          color="#69db7c"
          theme={theme}
        />
        {allowanceAdded > 0 && (
          <StatRow
            label="Allowance Added"
            value={allowanceAdded}
            color="#74c0fc"
            theme={theme}
          />
        )}
        <StatRow
          label={personRepaidLabel}
          value={debtRepaid}
          color="#69db7c"
          theme={theme}
        />
        <View style={styles.divider} />
        <StatRow
          label="Net (Gained)"
          value={totalMoney - totalSpent - debtExpenses}
          color={
            totalMoney - totalSpent - debtExpenses >= 0
              ? "#69db7c"
              : "#ff6b6b"
          }
          theme={theme}
        />
      </View>

      <DebtorBreakdown
        debtors={debtors}
        transactions={transactions}
        theme={theme}
      />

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
  debtorSummaryItem: {
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  debtorSummaryTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  debtorSummaryName: {
    fontSize: 14,
    fontWeight: "700",
  },
  debtorSummaryBalance: {
    fontSize: 14,
    fontWeight: "700",
  },
  debtorSummarySub: {
    flexDirection: "row",
    alignItems: "center",
  },
  debtorSummarySubText: {
    fontSize: 12,
  },
});
