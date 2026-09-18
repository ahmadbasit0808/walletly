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
import {
  getBalances,
  getDashboardHiddenBalances,
  getDebtors,
  getTransactions,
  getTypeLabel,
  setDashboardHiddenBalance,
} from "../db/database";
import { useTheme } from "../context/ThemeContext";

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
  savings_add: "#f59f00",
  savings_withdraw: "#12b886",
};

function BalanceCard({ title, amount, color, icon, theme, hidden, onToggle }) {
  const display =
    hidden || !Number.isFinite(amount)
      ? "₨ ••••"
      : `₨ ${amount.toLocaleString()}`;
  return (
    <View
      style={[
        styles.balanceCard,
        {
          borderColor: color,
          backgroundColor: theme.card,
          shadowColor: color,
        },
      ]}
    >
      <View style={styles.balanceCardHeader}>
        <View
          style={[styles.balanceIconWrap, { backgroundColor: `${color}22` }]}
        >
          <Ionicons name={icon} size={18} color={color} />
        </View>
        <TouchableOpacity
          onPress={onToggle}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={[
            styles.balanceEyeBtn,
            { backgroundColor: hidden ? `${color}22` : "transparent" },
          ]}
        >
          <Ionicons
            name={hidden ? "eye-off-outline" : "eye-outline"}
            size={17}
            color={hidden ? color : theme.textMuted}
          />
        </TouchableOpacity>
      </View>
      <Text style={[styles.balanceTitle, { color: theme.textSecondary }]}>
        {title}
      </Text>
      <Text
        style={[
          styles.balanceAmount,
          { color },
          hidden && { fontFamily: undefined, color: `${color}88` },
        ]}
      >
        {display}
      </Text>
      <View style={[styles.balanceLine, { backgroundColor: `${color}44` }]} />
      <Text style={[styles.balanceLabel, { color: theme.textMuted }]}>
        Available Balance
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
  const label = getTypeLabel(item.type, item.debtor_name);

  return (
    <TouchableOpacity
      style={[styles.txItem, { backgroundColor: theme.card }]}
      onPress={() => onPress(item)}
      activeOpacity={0.7}
    >
      <View style={[styles.txDot, { backgroundColor: color }]} />
      <View style={styles.txInfo}>
        <Text style={[styles.txDesc, { color: theme.text }]} numberOfLines={1}>
          {item.description}
        </Text>
        <Text style={[styles.txType, { color: theme.textMuted }]}>
          {label}
        </Text>
      </View>
      <View style={styles.txRight}>
        <Text style={[styles.txAmount, { color }]}>
          ₨ {(Number.isFinite(item.amount) ? item.amount : 0).toLocaleString()}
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
  const [debtors, setDebtors] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [hidden, setHidden] = useState({ cash: false, online: false });

  const load = async () => {
    const [b, d, t, h] = await Promise.all([
      getBalances(),
      getDebtors(),
      getTransactions(5),
      getDashboardHiddenBalances(),
    ]);
    setBalances(b);
    setDebtors(d);
    setTransactions(t);
    setHidden(h);
  };

  const toggleHidden = async (kind) => {
    const next = !hidden[kind];
    setHidden((prev) => ({ ...prev, [kind]: next }));
    await setDashboardHiddenBalance(kind, next);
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

  const pendingTitle =
    debtors.length === 1
      ? `${debtors[0].name} Owes You`
      : "People Who Owe You";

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
            hidden={hidden.cash}
            onToggle={() => {
              void toggleHidden("cash");
            }}
          />
          <BalanceCard
            title="Online"
            amount={balances.online}
            color="#74c0fc"
            icon="phone-portrait-outline"
            theme={theme}
            hidden={hidden.online}
            onToggle={() => {
              void toggleHidden("online");
            }}
          />
        </View>

        {/* Multi-Person Pending Card */}
        <View style={[styles.pendingCard, { backgroundColor: theme.card }]}>
          <TouchableOpacity
            style={styles.pendingHeaderRow}
            onPress={() => navigation.navigate("Debtors")}
            activeOpacity={0.7}
          >
            <View style={styles.pendingLeft}>
              <View style={styles.pendingIconWrap}>
                <Ionicons name="people-outline" size={18} color="#ffa94d" />
              </View>
              <Text style={[styles.pendingTitle, { color: theme.textSecondary }]}>
                {pendingTitle}
              </Text>
            </View>
            <View style={styles.pendingRight}>
              <Text style={styles.pendingAmount}>
                ₨{" "}
                {(Number.isFinite(balances.pending)
                  ? balances.pending
                  : 0
                ).toLocaleString()}
              </Text>
              <Ionicons
                name="chevron-forward"
                size={16}
                color={theme.textMuted}
                style={{ marginLeft: 4 }}
              />
            </View>
          </TouchableOpacity>

          {/* Debtor Chips Row */}
          {debtors.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.debtorChipsContainer}
            >
              {debtors.map((d) => (
                <TouchableOpacity
                  key={`dash-debtor-${d.id}`}
                  style={[
                    styles.debtorChip,
                    {
                      backgroundColor: theme.input,
                      borderColor: theme.border,
                    },
                  ]}
                  onPress={() =>
                    navigation.navigate("DebtorDetail", {
                      debtorId: d.id,
                      debtorName: d.name,
                    })
                  }
                  activeOpacity={0.7}
                >
                  <Text style={[styles.debtorChipName, { color: theme.text }]}>
                    {d.name}
                  </Text>
                  <Text style={styles.debtorChipAmount}>
                    ₨ {d.current_balance.toLocaleString()}
                  </Text>
                </TouchableOpacity>
              ))}

              <TouchableOpacity
                style={[
                  styles.debtorChipAdd,
                  { borderColor: "#6c63ff88" },
                ]}
                onPress={() => navigation.navigate("Debtors")}
              >
                <Ionicons name="add" size={14} color="#6c63ff" />
                <Text style={styles.debtorChipAddText}>Manage</Text>
              </TouchableOpacity>
            </ScrollView>
          )}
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
    borderRadius: 18,
    padding: 16,
    alignItems: "center",
    borderWidth: 1,
    elevation: 4,
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  balanceCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    width: "100%",
    marginBottom: 10,
  },
  balanceIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  balanceEyeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: "center",
    alignItems: "center",
  },
  balanceTitle: { fontSize: 13, fontWeight: "600", marginTop: 2 },
  balanceAmount: { fontSize: 22, fontWeight: "800", marginTop: 6 },
  balanceLine: {
    width: 40,
    height: 3,
    borderRadius: 2,
    marginTop: 10,
  },
  balanceLabel: { fontSize: 10, marginTop: 6, letterSpacing: 0.5 },
  pendingCard: {
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "#ffa94d",
    marginBottom: 20,
  },
  pendingHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  pendingLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  pendingIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: "#ffa94d22",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 8,
  },
  pendingTitle: { fontSize: 14, fontWeight: "600" },
  pendingRight: {
    flexDirection: "row",
    alignItems: "center",
  },
  pendingAmount: { color: "#ffa94d", fontSize: 18, fontWeight: "700" },
  debtorChipsContainer: {
    flexDirection: "row",
    gap: 8,
    paddingTop: 12,
  },
  debtorChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  debtorChipName: {
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 2,
  },
  debtorChipAmount: {
    fontSize: 11,
    fontWeight: "700",
    color: "#ffa94d",
  },
  debtorChipAdd: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: "dashed",
    justifyContent: "center",
  },
  debtorChipAddText: {
    fontSize: 12,
    color: "#6c63ff",
    fontWeight: "600",
  },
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
