import React, { useState, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { addTransaction } from "../db/database";
import { useTheme } from "../context/ThemeContext";

const TRANSACTION_TYPES = [
  {
    key: "my_expense",
    label: "My Expense",
    icon: "cart-outline",
    color: "#ff6b6b",
    desc: "Snack, food, outing — cash decreases",
  },
  {
    key: "cash_received",
    label: "Others Cash",
    icon: "cash-outline",
    color: "#69db7c",
    desc: "Received cash from someone — cash increases",
  },

  {
    key: "online_received",
    label: "Online Received",
    icon: "arrow-down-circle-outline",
    color: "#69db7c",
    desc: "Money received in online account",
  },
  {
    key: "online_spent",
    label: "Online Spent",
    icon: "arrow-up-circle-outline",
    color: "#ff6b6b",
    desc: "Paid something from online account",
  },
  {
    key: "cashout",
    label: "Cashout (Online→Cash)",
    icon: "arrow-down-circle-outline",
    color: "#a9e34b",
    desc: "Withdraw from online to cash",
  },
  {
    key: "deposit",
    label: "Deposit (Cash→Online)",
    icon: "arrow-up-circle-outline",
    color: "#a9e34b",
    desc: "Put cash into online account",
  },
];

const getEffects = (type, amount) => {
  switch (type) {
    case "my_expense":
      return { cash: -amount, online: 0 };
    case "cash_received":
      return { cash: amount, online: 0 };
    case "online_received":
      return { cash: 0, online: amount };
    case "online_spent":
      return { cash: 0, online: -amount };
    case "cashout":
      return { cash: amount, online: -amount };
    case "deposit":
      return { cash: -amount, online: amount };
    default:
      return { cash: 0, online: 0 };
  }
};

const MONTHS = [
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

const formatDate = (date) => {
  const today = new Date();
  const isToday =
    date.getDate() === today.getDate() &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear();
  if (isToday) return "Today";
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
};

const formatTime = (date) => {
  const hours = date.getHours();
  return `${hours % 12 || 12}:${String(date.getMinutes()).padStart(2, "0")} ${
    hours < 12 ? "AM" : "PM"
  }`;
};

export default function AddTransactionScreen({ navigation }) {
  const { theme } = useTheme();
  const [selectedType, setSelectedType] = useState(null);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef(null);

  const [txDate, setTxDate] = useState(new Date());
  const [pickerMode, setPickerMode] = useState(null); // "date" | "time" | null

  const scrollToEnd = () =>
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 150);

  const openDatePicker = () => setPickerMode("date");
  const openTimePicker = () => setPickerMode("time");

  const handlePickerChange = (event, selected) => {
    if (Platform.OS === "android") {
      setPickerMode(null);
      if (event.type === "set" && selected) {
        setTxDate(selected);
      }
      return;
    }
    if (selected) setTxDate(selected);
  };

  const handleSave = async () => {
    if (!selectedType) return Alert.alert("Select a transaction type");
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) return Alert.alert("Enter a valid amount");

    const desc =
      description.trim() ||
      TRANSACTION_TYPES.find((t) => t.key === selectedType)?.label;

    const finalAmount = amt;
    const effects = getEffects(selectedType, finalAmount);
    setLoading(true);
    try {
      await addTransaction(
        desc,
        selectedType,
        finalAmount,
        effects.cash,
        effects.online,
        txDate.toISOString(),
      );
      navigation.goBack();
    } catch (e) {
      Alert.alert("Error", e.message);
    }
    setLoading(false);
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "android" ? 80 : 0}
    >
      <ScrollView
        ref={scrollRef}
        style={[styles.container, { backgroundColor: theme.bg }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
          Transaction Type
        </Text>
        {TRANSACTION_TYPES.map((type) => (
          <TouchableOpacity
            key={type.key}
            style={[
              styles.typeCard,
              { backgroundColor: theme.card, borderColor: theme.border },
              selectedType === type.key && {
                borderColor: type.color,
                backgroundColor: theme.cardAlt,
              },
            ]}
            onPress={() => setSelectedType(type.key)}
          >
            <View
              style={[styles.typeIcon, { backgroundColor: type.color + "22" }]}
            >
              <Ionicons name={type.icon} size={20} color={type.color} />
            </View>
            <View style={styles.typeInfo}>
              <Text style={[styles.typeLabel, { color: theme.text }]}>
                {type.label}
              </Text>
              <Text style={[styles.typeDesc, { color: theme.textMuted }]}>
                {type.desc}
              </Text>
            </View>
            {selectedType === type.key && (
              <Ionicons name="checkmark-circle" size={20} color={type.color} />
            )}
          </TouchableOpacity>
        ))}

        {selectedType && (
          <View style={[styles.formCard, { backgroundColor: theme.card }]}>
            <View>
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
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor={theme.placeholder}
                value={amount}
                onChangeText={setAmount}
                onFocus={scrollToEnd}
              />
            </View>

            <Text style={[styles.label, { color: theme.textSecondary }]}>
              Description (optional)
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
              placeholder="e.g. petrol, snacks..."
              placeholderTextColor={theme.placeholder}
              value={description}
              onChangeText={setDescription}
              onFocus={scrollToEnd}
            />

            <Text style={[styles.label, { color: theme.textSecondary }]}>
              Date &amp; Time
            </Text>
            <View style={styles.dateTimeRow}>
              <TouchableOpacity
                style={[
                  styles.dateTimeChip,
                  {
                    backgroundColor: theme.input,
                    borderColor: theme.border,
                  },
                ]}
                onPress={openDatePicker}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="calendar-outline"
                  size={16}
                  color={theme.textMuted}
                />
                <Text style={[styles.dateTimeText, { color: theme.text }]}>
                  {formatDate(txDate)}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.dateTimeChip,
                  {
                    backgroundColor: theme.input,
                    borderColor: theme.border,
                  },
                ]}
                onPress={openTimePicker}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="time-outline"
                  size={16}
                  color={theme.textMuted}
                />
                <Text style={[styles.dateTimeText, { color: theme.text }]}>
                  {formatTime(txDate)}
                </Text>
              </TouchableOpacity>
            </View>

            {/* iOS pickers are inline, not modals, so render them right
                under the row that opened them. */}
            {pickerMode && Platform.OS === "ios" ? (
              <View
                style={[styles.iosPickerWrap, { backgroundColor: theme.input }]}
              >
                <DateTimePicker
                  value={txDate}
                  mode={pickerMode}
                  display="spinner"
                  onChange={handlePickerChange}
                />
                <TouchableOpacity
                  style={styles.iosPickerDone}
                  onPress={() => setPickerMode(null)}
                >
                  <Text style={{ color: "#6c63ff", fontWeight: "600" }}>
                    Done
                  </Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        )}

        <TouchableOpacity
          style={[
            styles.saveBtn,
            (!selectedType || loading) && { opacity: 0.5 },
          ]}
          onPress={handleSave}
          disabled={!selectedType || loading}
        >
          <Text style={styles.saveBtnText}>
            {loading ? "Saving..." : "Save Transaction"}
          </Text>
        </TouchableOpacity>
        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Android pickers are native dialogs that portal over the screen. */}
      {pickerMode && Platform.OS === "android" ? (
        <DateTimePicker
          value={txDate}
          mode={pickerMode}
          display="default"
          onChange={handlePickerChange}
        />
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  sectionTitle: {
    fontSize: 13,
    marginBottom: 12,
    marginTop: 8,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  typeCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
  },
  typeIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  typeInfo: { flex: 1 },
  typeLabel: { fontSize: 14, fontWeight: "600" },
  typeDesc: { fontSize: 11, marginTop: 2 },
  formCard: { borderRadius: 16, padding: 16, marginTop: 16, marginBottom: 16 },
  label: { fontSize: 13, marginBottom: 6, marginTop: 12 },
  input: { borderRadius: 10, padding: 14, fontSize: 16, borderWidth: 1 },
  dateTimeRow: {
    flexDirection: "row",
    gap: 8,
  },
  dateTimeChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  dateTimeText: { fontSize: 14, fontWeight: "600" },
  iosPickerWrap: {
    borderRadius: 10,
    marginTop: 10,
    overflow: "hidden",
  },
  iosPickerDone: {
    alignItems: "flex-end",
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  weeklyNote: {
    color: "#74c0fc",
    fontSize: 14,
    textAlign: "center",
    padding: 12,
  },
  saveBtn: {
    backgroundColor: "#6c63ff",
    borderRadius: 14,
    padding: 16,
    alignItems: "center",
    marginTop: 8,
  },
  saveBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
