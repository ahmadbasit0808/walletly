import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import {
  getDebtorById,
  getDebtorTransactions,
  getTypeLabel,
} from "../db/database";
import { useTheme } from "../context/ThemeContext";

const AVATAR_COLORS = [
  "#6c63ff",
  "#ffa94d",
  "#69db7c",
  "#74c0fc",
  "#f06595",
  "#20c997",
  "#ff922b",
  "#845ef7",
];

function getAvatarColor(id) {
  if (id) return AVATAR_COLORS[id % AVATAR_COLORS.length];
  return "#6c63ff";
}

function getInitials(name = "") {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || "P";
}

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

export default function DebtorDetailScreen({ route, navigation }) {
  const { theme } = useTheme();
  const { debtorId, debtorName } = route.params;

  const [debtor, setDebtor] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const [d, txs] = await Promise.all([
        getDebtorById(debtorId),
        getDebtorTransactions(debtorId),
      ]);
      setDebtor(d);
      setTransactions(txs);
    } catch (e) {
      console.warn("Error loading debtor details", e);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      load();
    }, [debtorId]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const name = debtor?.name || debtorName || "Person";
  const avatarColor = getAvatarColor(debtorId);
  const balance = debtor?.current_balance ?? 0;
  const isOwed = balance > 0;
  const isSettled = balance === 0;
  const balanceColor = isOwed ? "#ffa94d" : isSettled ? theme.textMuted : "#ff6b6b";

  const renderTransactionItem = ({ item }) => {
    const color = TYPE_COLORS[item.type] || "#ffa94d";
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

    const effectPrefix = item.pending_effect > 0 ? "+ (Owes more)" : item.pending_effect < 0 ? "- (Paid back)" : "";

    return (
      <TouchableOpacity
        style={[styles.txItem, { backgroundColor: theme.card, borderColor: theme.border }]}
        onPress={() =>
          navigation.navigate("TransactionDetail", { transaction: item })
        }
        activeOpacity={0.7}
      >
        <View style={[styles.txDot, { backgroundColor: color }]} />
        <View style={styles.txInfo}>
          <Text style={[styles.txDesc, { color: theme.text }]} numberOfLines={1}>
            {item.description}
          </Text>
          <Text style={[styles.txType, { color: theme.textMuted }]}>
            {getTypeLabel(item.type, name)}
          </Text>
          <Text style={[styles.txDate, { color: theme.textMuted }]}>
            {dateStr}
          </Text>
        </View>

        <View style={styles.txRight}>
          <Text style={[styles.txAmount, { color }]}>
            ₨ {(Number.isFinite(item.amount) ? item.amount : 0).toLocaleString()}
          </Text>
          {effectPrefix ? (
            <Text style={[styles.txEffect, { color: item.pending_effect > 0 ? "#ffa94d" : "#69db7c" }]}>
              {effectPrefix}
            </Text>
          ) : null}
        </View>

        <Ionicons
          name="chevron-forward"
          size={16}
          color={theme.textMuted}
          style={{ marginLeft: 6 }}
        />
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <FlatList
        data={transactions}
        keyExtractor={(item) => `tx-${item.id}`}
        renderItem={renderTransactionItem}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#6c63ff"
          />
        }
        contentContainerStyle={{ padding: 16, paddingBottom: 60 }}
        ListHeaderComponent={
          <View style={{ marginBottom: 16 }}>
            {/* Header Profile Card */}
            <View style={[styles.profileCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <View style={styles.profileTop}>
                <View style={[styles.avatar, { backgroundColor: avatarColor + "22" }]}>
                  <Text style={[styles.avatarText, { color: avatarColor }]}>
                    {getInitials(name)}
                  </Text>
                </View>
                <View style={styles.profileInfo}>
                  <Text style={[styles.profileName, { color: theme.text }]}>
                    {name}
                  </Text>
                  {debtor?.phone ? (
                    <Text style={[styles.profilePhone, { color: theme.textMuted }]}>
                      {debtor.phone}
                    </Text>
                  ) : (
                    <Text style={[styles.profilePhone, { color: theme.textMuted }]}>
                      Personal Ledger
                    </Text>
                  )}
                </View>
              </View>

              <View style={[styles.balanceBox, { backgroundColor: theme.input }]}>
                <Text style={[styles.balanceBoxLabel, { color: theme.textMuted }]}>
                  Current Outstanding Balance
                </Text>
                <Text style={[styles.balanceBoxAmount, { color: balanceColor }]}>
                  ₨ {Math.abs(balance).toLocaleString()}
                </Text>
                <Text style={[styles.balanceBoxStatus, { color: balanceColor }]}>
                  {isOwed
                    ? `${name} owes you`
                    : isSettled
                    ? "Settled up (₨ 0 balance)"
                    : `You owe ${name}`}
                </Text>
              </View>

              {/* Stats Grid */}
              <View style={styles.statsGrid}>
                <View style={styles.statBox}>
                  <Text style={[styles.statLabel, { color: theme.textMuted }]}>
                    Opening
                  </Text>
                  <Text style={[styles.statValue, { color: theme.text }]}>
                    ₨ {(debtor?.opening_balance || 0).toLocaleString()}
                  </Text>
                </View>

                <View style={styles.statBox}>
                  <Text style={[styles.statLabel, { color: theme.textMuted }]}>
                    Spent For Them
                  </Text>
                  <Text style={[styles.statValue, { color: "#ffa94d" }]}>
                    ₨ {(debtor?.total_lent || 0).toLocaleString()}
                  </Text>
                </View>

                <View style={styles.statBox}>
                  <Text style={[styles.statLabel, { color: theme.textMuted }]}>
                    Paid Back
                  </Text>
                  <Text style={[styles.statValue, { color: "#69db7c" }]}>
                    ₨ {(debtor?.total_repaid || 0).toLocaleString()}
                  </Text>
                </View>
              </View>

              {debtor?.allowance_amount > 0 && (
                <View
                  style={[
                    styles.allowanceBanner,
                    { backgroundColor: theme.input, borderColor: theme.border },
                  ]}
                >
                  <Ionicons name="calendar-outline" size={16} color="#74c0fc" />
                  <Text style={[styles.allowanceBannerText, { color: theme.text }]}>
                    Recurring Allowance:{" "}
                    <Text style={{ color: "#74c0fc", fontWeight: "700" }}>
                      ₨ {debtor.allowance_amount.toLocaleString()} /{" "}
                      {debtor.allowance_frequency || "weekly"}
                    </Text>
                  </Text>
                </View>
              )}

              {/* Quick Actions */}
              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: "#ffa94d22" }]}
                  onPress={() =>
                    navigation.navigate("AddTransaction", {
                      presetDebtorId: debtorId,
                      presetType: "father_expense",
                    })
                  }
                >
                  <Ionicons name="cart-outline" size={15} color="#ffa94d" />
                  <Text style={[styles.actionBtnText, { color: "#ffa94d" }]}>
                    + Expense
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: "#69db7c22" }]}
                  onPress={() =>
                    navigation.navigate("AddTransaction", {
                      presetDebtorId: debtorId,
                      presetType: "father_pays_cash",
                    })
                  }
                >
                  <Ionicons name="cash-outline" size={15} color="#69db7c" />
                  <Text style={[styles.actionBtnText, { color: "#69db7c" }]}>
                    + Payment
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: "#74c0fc22" }]}
                  onPress={() =>
                    navigation.navigate("AddTransaction", {
                      presetDebtorId: debtorId,
                      presetType: "weekly_allowance",
                    })
                  }
                >
                  <Ionicons name="calendar-outline" size={15} color="#74c0fc" />
                  <Text style={[styles.actionBtnText, { color: "#74c0fc" }]}>
                    + Allowance
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
              Transaction Ledger ({transactions.length})
            </Text>
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator size="small" color="#6c63ff" style={{ marginTop: 20 }} />
          ) : (
            <Text style={[styles.empty, { color: theme.textMuted }]}>
              No transactions linked to {name} yet.
            </Text>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  profileCard: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    marginBottom: 16,
  },
  profileTop: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
  },
  avatarText: {
    fontSize: 18,
    fontWeight: "800",
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 18,
    fontWeight: "700",
  },
  profilePhone: {
    fontSize: 13,
    marginTop: 2,
  },
  balanceBox: {
    borderRadius: 12,
    padding: 14,
    alignItems: "center",
    marginBottom: 14,
  },
  balanceBoxLabel: {
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  balanceBoxAmount: {
    fontSize: 24,
    fontWeight: "800",
  },
  balanceBoxStatus: {
    fontSize: 12,
    marginTop: 4,
    fontWeight: "600",
  },
  statsGrid: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  statBox: {
    alignItems: "center",
    flex: 1,
  },
  statLabel: {
    fontSize: 10,
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginBottom: 3,
  },
  statValue: {
    fontSize: 13,
    fontWeight: "700",
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  actionBtnText: {
    fontSize: 13,
    fontWeight: "600",
  },
  sectionTitle: {
    fontSize: 13,
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 8,
    fontWeight: "600",
  },
  txItem: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
  },
  txDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 10,
  },
  txInfo: {
    flex: 1,
  },
  txDesc: {
    fontSize: 14,
    fontWeight: "600",
  },
  txType: {
    fontSize: 11,
    marginTop: 2,
  },
  txDate: {
    fontSize: 10,
    marginTop: 2,
  },
  txRight: {
    alignItems: "flex-end",
  },
  txAmount: {
    fontSize: 14,
    fontWeight: "700",
  },
  txEffect: {
    fontSize: 10,
    marginTop: 2,
    fontWeight: "500",
  },
  empty: {
    textAlign: "center",
    marginTop: 30,
    fontSize: 14,
  },
  allowanceBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 14,
  },
  allowanceBannerText: {
    fontSize: 13,
  },
});
