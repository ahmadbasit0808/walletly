import React, { useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Platform,
  TextInput,
} from "react-native";

import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { getDebtors, getTransactionsFiltered, getTypeLabel } from "../db/database";
import { useTheme } from "../context/ThemeContext";
import HistoryFilters from "./HistoryFilters";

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
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 }}>
          <Text style={[styles.txType, { color: theme.textMuted }]}>
            {label}
          </Text>
        </View>
        <Text style={[styles.txDate, { color: theme.textMuted }]}>
          {dateStr} - {timeStr}
        </Text>
      </View>
      <View style={styles.txRight}>
        <Text style={[styles.txAmount, { color }]}>
          ₨ {(Number.isFinite(item.amount) ? item.amount : 0).toLocaleString()}
        </Text>
        <View style={styles.balancesRow}>
          <View style={styles.balHintRow}>
            <Ionicons name="cash-outline" size={10} color={theme.textMuted} />
            <Text style={[styles.balHint, { color: theme.textMuted }]}>
              {(Number.isFinite(item.cash_balance)
                ? item.cash_balance
                : 0
              ).toLocaleString()}
            </Text>
          </View>
          <View style={styles.balHintRow}>
            <Ionicons
              name="phone-portrait-outline"
              size={10}
              color={theme.textMuted}
            />
            <Text style={[styles.balHint, { color: theme.textMuted }]}>
              {(Number.isFinite(item.online_balance)
                ? item.online_balance
                : 0
              ).toLocaleString()}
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

function fmtMoney(n) {
  const v = Number.isFinite(n) ? n : 0;
  return v.toLocaleString();
}

function HistoryScreen({ navigation }) {
  const { theme } = useTheme();

  const [debtors, setDebtors] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [hasMore, setHasMore] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const offsetRef = React.useRef(0);
  const loadingRef = React.useRef(false);
  const LIMIT = 30;

  // Filters
  const [kind, setKind] = useState("all"); // "all" | "cash" | "online" | "pending"
  const [selectedDebtorId, setSelectedDebtorId] = useState("all");
  const [startDate, setStartDate] = useState(null); // ISO string
  const [endDate, setEndDate] = useState(null); // ISO string

  // Search (type or description or debtor)
  const [searchText, setSearchText] = useState("");

  const [pickerTarget, setPickerTarget] = useState(null); // "start" | "end" | null
  const [pickerValue, setPickerValue] = useState(new Date());

  const hasAny = useMemo(() => {
    return Boolean(
      kind !== "all" ||
        selectedDebtorId !== "all" ||
        startDate ||
        endDate ||
        searchText,
    );
  }, [kind, selectedDebtorId, startDate, endDate, searchText]);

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
      const d = new Date(date);
      d.setHours(0, 0, 0, 0);
      setStartDate(d.toISOString());
    } else if (target === "end") {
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
    setSelectedDebtorId("all");
    setStartDate(null);
    setEndDate(null);
    setSearchText("");
  };

  const activeQuery = useMemo(() => {
    const q = String(searchText || "")
      .trim()
      .toLowerCase();
    return {
      kind,
      debtorId: selectedDebtorId,
      startDate,
      endDate,
      searchQuery: q,
    };
  }, [kind, selectedDebtorId, startDate, endDate, searchText]);

  const load = async (reset = false) => {
    if (loadingRef.current) return;
    loadingRef.current = true;

    try {
      const currentOffset = reset ? 0 : offsetRef.current;
      const [data, dList] = await Promise.all([
        getTransactionsFiltered({
          limit: LIMIT,
          offset: currentOffset,
          kind: activeQuery.kind,
          startDate: activeQuery.startDate,
          endDate: activeQuery.endDate,
          searchQuery: activeQuery.searchQuery,
          debtorId: activeQuery.debtorId,
        }),
        reset ? getDebtors() : Promise.resolve(null),
      ]);

      if (dList) setDebtors(dList);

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
    } catch (e) {
      console.warn("Failed loading history", e);
    } finally {
      loadingRef.current = false;
    }
  };

  // When filters change, reset pagination and reload.
  useFocusEffect(
    useCallback(() => {
      offsetRef.current = 0;
      load(true);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
      activeQuery.kind,
      activeQuery.debtorId,
      activeQuery.startDate,
      activeQuery.endDate,
      activeQuery.searchQuery,
    ]),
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
      // Apply first (needs the current pickerTarget), then close the dialog.
      if (event.type === "set" && selectedDate && pickerTarget) {
        setAndApplyPicker(pickerTarget, selectedDate);
      }
      setPickerTarget(null);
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
            <TextInput
              style={[
                styles.searchInput,
                {
                  backgroundColor: theme.input,
                  color: theme.text,
                  borderColor: theme.border,
                },
              ]}
              placeholder="Search by type or description..."
              placeholderTextColor={theme.placeholder}
              value={searchText}
              onChangeText={setSearchText}
            />

            <HistoryFilters
              theme={theme}
              kind={kind}
              debtors={debtors}
              selectedDebtorId={selectedDebtorId}
              onChangeDebtor={(dId) => {
                setSelectedDebtorId(dId);
              }}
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
  searchInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    marginTop: 12,
  },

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

export default HistoryScreen;
