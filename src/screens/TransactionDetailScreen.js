import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { updateTransaction, deleteTransaction } from "../db/database";
import { useTheme } from "../context/ThemeContext";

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

export default function TransactionDetailScreen({ route, navigation }) {
  const { theme } = useTheme();
  const { transaction } = route.params;
  const [description, setDescription] = useState(transaction.description);
  const [amount, setAmount] = useState(String(transaction.amount));
  const [saving, setSaving] = useState(false);
  const [txDate, setTxDate] = useState(new Date(transaction.date));
  const [showDate, setShowDate] = useState(false);
  const [showTime, setShowTime] = useState(false);
  const color = TYPE_COLORS[transaction.type] || "#aaa";
  const date = txDate;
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
  const dateStr = `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()} - ${hours % 12 || 12}:${String(date.getMinutes()).padStart(2, "0")} ${hours < 12 ? "AM" : "PM"}`;
  const isWeekly = transaction.type === "weekly_allowance";

  const handleSave = async () => {
    const amt = parseFloat(amount);
    if (!isWeekly && (!amt || amt <= 0))
      return Alert.alert("Enter a valid amount");
    if (!description.trim()) return Alert.alert("Description cannot be empty");
    setSaving(true);
    try {
      await updateTransaction(
        transaction.id,
        description.trim(),
        isWeekly ? 2000 : amt,
        txDate.toISOString(),
      );
      navigation.goBack();
    } catch (e) {
      Alert.alert("Error", e.message);
    }
    setSaving(false);
  };

  const handleDelete = () => {
    Alert.alert(
      "Delete Transaction",
      `Delete "${transaction.description}"? Balances will be recalculated.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await deleteTransaction(transaction.id);
            navigation.goBack();
          },
        },
      ],
    );
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={80}
    >
      <ScrollView
        style={[styles.container, { backgroundColor: theme.bg }]}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={[
            styles.typeBadge,
            { backgroundColor: color + "22", borderColor: color },
          ]}
        >
          <View style={[styles.typeDot, { backgroundColor: color }]} />
          <Text style={[styles.typeLabel, { color }]}>
            {TYPE_LABELS[transaction.type] || transaction.type}
          </Text>
        </View>

        <Text style={[styles.dateText, { color: theme.textMuted }]}>
          {dateStr}
        </Text>

        <View style={[styles.balanceCard, { backgroundColor: theme.card }]}>
          <Text style={[styles.balanceTitle, { color: theme.textSecondary }]}>
            Balances after this transaction
          </Text>
          <View style={styles.balanceRow}>
            <BalanceItem
              label="Cash"
              value={transaction.cash_balance}
              theme={theme}
            />
            <BalanceItem
              label="Online"
              value={transaction.online_balance}
              theme={theme}
            />
          </View>
        </View>

        <View style={[styles.effectCard, { backgroundColor: theme.card }]}>
          <Text style={[styles.balanceTitle, { color: theme.textSecondary }]}>
            Effects
          </Text>
          <View style={styles.balanceRow}>
            <EffectItem
              label="Cash"
              value={transaction.cash_effect}
              theme={theme}
            />
            <EffectItem
              label="Online"
              value={transaction.online_effect}
              theme={theme}
            />
          </View>
        </View>

        <View style={[styles.formCard, { backgroundColor: theme.card }]}>
          <Text style={[styles.label, { color: theme.textSecondary }]}>
            Description
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: theme.input,
                color: theme.text,
                borderColor: theme.border,
              },
            ]}
            value={description}
            onChangeText={setDescription}
            placeholderTextColor={theme.placeholder}
          />

          {!isWeekly && (
            <>
              <Text style={[styles.label, { color: theme.textSecondary }]}>
                Amount (₨)
              </Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: theme.input,
                    color: theme.text,
                    borderColor: theme.border,
                  },
                ]}
                value={amount}
                onChangeText={setAmount}
                keyboardType="numeric"
                placeholderTextColor={theme.placeholder}
              />
            </>
          )}
          <Text style={[styles.label, { color: theme.textSecondary }]}>
            Date & Time
          </Text>

          <View style={styles.dateTimeRow}>
            <TouchableOpacity
              style={[
                styles.dateBtn,
                {
                  backgroundColor: theme.input,
                  borderColor: theme.border,
                },
              ]}
              onPress={() => setShowDate(true)}
            >
              <Ionicons
                name="calendar-outline"
                size={18}
                color={theme.textMuted}
              />

              <Text style={{ color: theme.text }}>
                {txDate.toLocaleDateString()}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.dateBtn,
                {
                  backgroundColor: theme.input,
                  borderColor: theme.border,
                },
              ]}
              onPress={() => setShowTime(true)}
            >
              <Ionicons name="time-outline" size={18} color={theme.textMuted} />

              <Text style={{ color: theme.text }}>
                {txDate.toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.saveBtn, saving && { opacity: 0.5 }]}
          onPress={handleSave}
          disabled={saving}
        >
          <Text style={styles.saveBtnText}>
            {saving ? "Saving..." : "Save Changes"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete}>
          <Ionicons name="trash-outline" size={18} color="#ff6b6b" />
          <Text style={styles.deleteBtnText}>Delete Transaction</Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
      {showDate && (
        <DateTimePicker
          value={txDate}
          mode="date"
          display="default"
          onChange={(event, selectedDate) => {
            setShowDate(false);

            if (event.type === "set" && selectedDate) {
              const newDate = new Date(txDate);

              newDate.setFullYear(
                selectedDate.getFullYear(),
                selectedDate.getMonth(),
                selectedDate.getDate(),
              );

              setTxDate(newDate);
            }
          }}
        />
      )}

      {showTime && (
        <DateTimePicker
          value={txDate}
          mode="time"
          display="default"
          onChange={(event, selectedTime) => {
            setShowTime(false);

            if (event.type === "set" && selectedTime) {
              const newDate = new Date(txDate);

              newDate.setHours(
                selectedTime.getHours(),
                selectedTime.getMinutes(),
              );

              setTxDate(newDate);
            }
          }}
        />
      )}
    </KeyboardAvoidingView>
  );
}

function BalanceItem({ label, value, theme }) {
  return (
    <View style={styles.balItem}>
      <Text style={[styles.balLabel, { color: theme.textMuted }]}>{label}</Text>
      <Text style={[styles.balValue, { color: theme.text }]}>
        ₨ {value.toLocaleString()}
      </Text>
    </View>
  );
}

function EffectItem({ label, value, theme }) {
  const color = value > 0 ? "#69db7c" : value < 0 ? "#ff6b6b" : theme.textMuted;
  const prefix = value > 0 ? "+" : "";
  return (
    <View style={styles.balItem}>
      <Text style={[styles.balLabel, { color: theme.textMuted }]}>{label}</Text>
      <Text style={[styles.balValue, { color }]}>
        {value !== 0 ? `${prefix}${value.toLocaleString()}` : "—"}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  typeBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    marginBottom: 8,
  },
  dateBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
  },
  dateTimeRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 8,
  },
  typeDot: { width: 8, height: 8, borderRadius: 4, marginRight: 8 },
  typeLabel: { fontSize: 14, fontWeight: "600" },
  dateText: { fontSize: 12, marginBottom: 20 },
  balanceCard: { borderRadius: 14, padding: 16, marginBottom: 12 },
  effectCard: { borderRadius: 14, padding: 16, marginBottom: 20 },
  balanceTitle: {
    fontSize: 12,
    marginBottom: 12,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  balanceRow: { flexDirection: "row", justifyContent: "space-between" },
  balItem: { alignItems: "center", flex: 1 },
  balLabel: { fontSize: 11, marginBottom: 4 },
  balValue: { fontSize: 13, fontWeight: "600" },
  formCard: { borderRadius: 14, padding: 16, marginBottom: 16 },
  label: { fontSize: 13, marginBottom: 6, marginTop: 8 },
  input: { borderRadius: 10, padding: 14, fontSize: 16, borderWidth: 1 },
  saveBtn: {
    backgroundColor: "#6c63ff",
    borderRadius: 14,
    padding: 16,
    alignItems: "center",
    marginBottom: 12,
  },
  saveBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  deleteBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    gap: 8,
  },
  deleteBtnText: { color: "#ff6b6b", fontSize: 15, fontWeight: "600" },
});
