import React, { useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Platform,
} from "react-native";

import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { getTransactions, getTransactionsFiltered } from "../db/database";
import { useTheme } from "../context/ThemeContext";
import HistoryFilters from "./HistoryFilters";

const TYPE_LABELS = {
  my_expense: "My Expense",
  cash_received: "Others Cash",
  father_expense: "Father's Expense",
  father_pays_cash: "Father Paid (Cash)",
  weekly_allowance: "Weekly Allowance",
  online_received: "Online Received",
  online_spent: "Online Spent",
  cashout: "Cashout",
  deposit: "Deposit",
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
  const dateStr = `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
  const timeStr = `${hours % 12 || 12}:${String(date.getMinutes()).padStart(2, "0")} ${hours < 12 ? "AM" : "PM"}`;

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
        <Text style={[styles.txDate, { color: theme.textMuted }]}>
          {dateStr} - {timeStr}
        </Text>
      </View>
      <View style={styles.txRight}>
        <Text style={[styles.txAmount, { color }]}>
          ₨ {item.amount.toLocaleString()}
        </Text>
        <View style={styles.balancesRow}>
          <View style={styles.balHintRow}>
            <Ionicons name="cash-outline" size={10} color={theme.textMuted} />
            <Text style={[styles.balHint, { color: theme.textMuted }]}>
              {item.cash_balance.toLocaleString()}
            </Text>
          </View>
          <View style={styles.balHintRow}>
            <Ionicons
              name="phone-portrait-outline"
              size={10}
              color={theme.textMuted}
            />
            <Text style={[styles.balHint, { color: theme.textMuted }]}>
              {item.online_balance.toLocaleString()}
            </Text>
          </View>
        </View>
      </View>
      <Ionicons
        name="chevron-forward"
        size={16}
        color={theme.textMuted}
        style={{ marginLeft: 4 }}
      />
    </TouchableOpacity>
  );
}

export default function HistoryScreen({ navigation }) {
  const { theme } = useTheme();
  const [transactions, setTransactions] = useState([]);
  const [hasMore, setHasMore] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const offsetRef = React.useRef(0);
  const loadingRef = React.useRef(false);
  const LIMIT = 30;

  // Filters
  const [kind, setKind] = useState("all"); // "all" | "cash" | "online"
  const [startDate, setStartDate] = useState(null); // ISO string
  const [endDate, setEndDate] = useState(null); // ISO string

  const [pickerTarget, setPickerTarget] = useState(null); // "start" | "end" | null
  const [pickerValue, setPickerValue] = useState(new Date());

  const hasAny = useMemo(() => {
    return Boolean(kind !== "all" || startDate || endDate);
  }, [kind, startDate, endDate]);

  const formatPickerLabel = (iso) => {
    if (!iso) return "Any";
    const d = new Date(iso);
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
    return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  };

  const setAndApplyPicker = (target, date) => {
    if (target === "start") {
      // start of day
      const d = new Date(date);
      d.setHours(0, 0, 0, 0);
      setStartDate(d.toISOString());
    } else if (target === "end") {
      // end of day
      const d = new Date(date);
      d.setHours(23, 59, 59, 999);
      setEndDate(d.toISOString());
    }
  };

  const openStartPicker = () => {
    setPickerTarget("start");
    setPickerValue(startDate ? new Date(startDate) : new Date());
  };

  const openEndPicker = () => {
    setPickerTarget("end");
    setPickerValue(endDate ? new Date(endDate) : new Date());
  };

  const clearFilters = () => {
    setKind("all");
    setStartDate(null);
    setEndDate(null);
  };

  const activeQuery = useMemo(() => {
    const start = startDate;
    const end = endDate;
    const kindForDb = kind;
    return { kind: kindForDb, startDate: start, endDate: end };
  }, [kind, startDate, endDate]);

  const load = async (reset = false) => {
    if (loadingRef.current) return;
    loadingRef.current = true;

    const currentOffset = reset ? 0 : offsetRef.current;
    const data = await getTransactionsFiltered({
      limit: LIMIT,
      offset: currentOffset,
      kind: activeQuery.kind,
      startDate: activeQuery.startDate,
      endDate: activeQuery.endDate,
    });

    offsetRef.current = currentOffset + data.length;

    if (reset) {
      setTransactions(data);
    } else {
      setTransactions((prev) => {
        const existingIds = new Set(prev.map((t) => t.id));
        const fresh = data.filter((t) => !existingIds.has(t.id));
        return [...prev, ...fresh];
      });
    }

    setHasMore(data.length === LIMIT);
    loadingRef.current = false;
  };

  // When filters change, reset pagination and reload.
  useFocusEffect(
    useCallback(() => {
      offsetRef.current = 0;
      load(true);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeQuery.kind, activeQuery.startDate, activeQuery.endDate]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    offsetRef.current = 0;
    await load(true);
    setRefreshing(false);
  };

  const handlePress = (item) =>
    navigation.navigate("TransactionDetail", { transaction: item });

  // Fixes:
  // 1. DateTimePicker uses onChange(event, date) - not onValueChange - so the
  //    previous handler never fired and filters never applied.
  // 2. Android's picker is a dialog; it must be closed inside onChange using
  //    event.type ("set" | "dismissed"), not a separate onDismiss prop.
  // 3. iOS spinner stays mounted inline, so we keep applying live as the
  //    user scrolls the spinner and let them close it via the filter UI.
  const handlePickerChange = (event, selectedDate) => {
    if (Platform.OS === "android") {
      // Always close the native dialog first.
      setPickerTarget(null);
      if (event.type === "set" && selectedDate) {
        setAndApplyPicker(pickerTarget, selectedDate);
      }
      return;
    }

    // iOS
    if (selectedDate) {
      setPickerValue(selectedDate);
      setAndApplyPicker(pickerTarget, selectedDate);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      {/* Filters live above the list via ListHeaderComponent, and the date
          pickers render inline right under the filter row when active. */}
      <FlatList
        data={transactions}
        keyExtractor={(item) => `tx-${item.id}`}
        renderItem={({ item }) => (
          <TransactionItem item={item} onPress={handlePress} theme={theme} />
        )}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#6c63ff"
          />
        }
        onEndReached={() => hasMore && load(false)}
        onEndReachedThreshold={0.3}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: theme.textMuted }]}>
            No transactions yet
          </Text>
        }
        ListFooterComponent={<View style={{ height: 40 }} />}
        contentContainerStyle={{ padding: 16, paddingTop: 0 }}
        ListHeaderComponent={
          <View style={{ marginBottom: 12 }}>
            <HistoryFilters
              theme={theme}
              kind={kind}
              startDate={startDate}
              endDate={endDate}
              onChangeKind={(nextKind) => {
                setKind(nextKind);
              }}
              onOpenStartPicker={openStartPicker}
              onOpenEndPicker={openEndPicker}
              onClear={clearFilters}
              startLabel={formatPickerLabel(startDate)}
              endLabel={formatPickerLabel(endDate)}
              hasAny={hasAny}
            />

            {/* iOS spinner is inline (not a modal), so render it right here,
                directly under the filter row, above the transaction list. */}
            {pickerTarget && Platform.OS === "ios" ? (
              <View
                style={[styles.iosPickerWrap, { backgroundColor: theme.card }]}
              >
                <DateTimePicker
                  value={pickerValue}
                  mode="date"
                  display="spinner"
                  onChange={handlePickerChange}
                />
                <TouchableOpacity
                  style={styles.iosPickerDone}
                  onPress={() => setPickerTarget(null)}
                >
                  <Text style={{ color: "#6c63ff", fontWeight: "600" }}>
                    Done
                  </Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        }
      />

      {/* Android's picker is a native dialog and portals itself over the
          screen, so it doesn't need to be positioned in the layout. */}
      {pickerTarget && Platform.OS === "android" ? (
        <DateTimePicker
          value={pickerValue}
          mode="date"
          display="default"
          onChange={handlePickerChange}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  txItem: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
  },
  txDot: { width: 10, height: 10, borderRadius: 5, marginRight: 12 },
  txInfo: { flex: 1 },
  txDesc: { fontSize: 14, fontWeight: "500" },
  txType: { fontSize: 11, marginTop: 2 },
  txDate: { fontSize: 11, marginTop: 2 },
  txRight: { alignItems: "flex-end", marginRight: 8 },
  txAmount: { fontSize: 14, fontWeight: "600" },
  balancesRow: { flexDirection: "row", gap: 6, marginTop: 4 },
  balHintRow: { flexDirection: "row", alignItems: "center", gap: 2 },
  balHint: { fontSize: 10 },
  empty: { textAlign: "center", marginTop: 60, fontSize: 14 },
  iosPickerWrap: {
    borderRadius: 12,
    marginTop: 8,
    overflow: "hidden",
  },
  iosPickerDone: {
    alignItems: "flex-end",
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
});
