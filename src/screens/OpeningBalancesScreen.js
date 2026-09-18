import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  getDebtors,
  getOpeningBalances,
  updateOpeningBalances,
} from "../db/database";
import { useTheme } from "../context/ThemeContext";

export default function OpeningBalancesScreen({ navigation }) {
  const { theme } = useTheme();
  const [debtors, setDebtors] = useState([]);
  const [balances, setBalances] = useState({
    cash: "0",
    online: "0",
    savings: "0",
  });
  const [totalDebtorOpening, setTotalDebtorOpening] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const [values, d] = await Promise.all([
          getOpeningBalances(),
          getDebtors(),
        ]);
        setDebtors(d);
        setBalances({
          cash: String(values.cash ?? 0),
          online: String(values.online ?? 0),
          savings: String(values.savings ?? 0),
        });
        const dSum = d.reduce((acc, cur) => acc + (cur.opening_balance || 0), 0);
        setTotalDebtorOpening(dSum);
      } catch (e) {
        Alert.alert("Load Failed", e.message);
      }
    };

    load();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const cash = parseFloat(balances.cash) || 0;
      const online = parseFloat(balances.online) || 0;
      const savings = parseFloat(balances.savings) || 0;
      await updateOpeningBalances(cash, online, savings);
      Alert.alert("Saved", "Opening balances updated successfully");
      navigation.goBack();
    } catch (e) {
      Alert.alert("Update Failed", e.message);
    }
    setSaving(false);
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        style={[styles.container, { backgroundColor: theme.bg }]}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[styles.title, { color: theme.text }]}>
          Edit Opening Balances
        </Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          Starting balances for your personal accounts when no transactions
          exist.
        </Text>

        <View style={[styles.card, { backgroundColor: theme.card }]}>
          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: theme.textSecondary }]}>
              Cash in Hand (₨)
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
              value={balances.cash}
              onChangeText={(text) =>
                setBalances((prev) => ({
                  ...prev,
                  cash: text,
                }))
              }
              keyboardType="numeric"
              placeholderTextColor={theme.placeholder}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: theme.textSecondary }]}>
              Online Account (₨)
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
              value={balances.online}
              onChangeText={(text) =>
                setBalances((prev) => ({
                  ...prev,
                  online: text,
                }))
              }
              keyboardType="numeric"
              placeholderTextColor={theme.placeholder}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: theme.textSecondary }]}>
              Savings (Private Vault) (₨)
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
              value={balances.savings}
              onChangeText={(text) =>
                setBalances((prev) => ({
                  ...prev,
                  savings: text,
                }))
              }
              keyboardType="numeric"
              placeholderTextColor={theme.placeholder}
            />
          </View>
        </View>

        {/* Informational Debtors Opening Card */}
        <View
          style={[
            styles.infoCard,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <View style={styles.infoHeader}>
            <Ionicons name="people-outline" size={18} color="#ffa94d" />
            <Text style={[styles.infoTitle, { color: theme.textSecondary }]}>
              People / Debt Starting Balances
            </Text>
          </View>
          <Text style={[styles.infoAmount, { color: "#ffa94d" }]}>
            ₨ {totalDebtorOpening.toLocaleString()}
          </Text>
          <Text style={[styles.infoDesc, { color: theme.textMuted }]}>
            Starting balances for tracked people are managed individually in
            People &amp; Debtors.
          </Text>
          <TouchableOpacity
            style={styles.manageDebtorsBtn}
            onPress={() => navigation.navigate("Debtors")}
            activeOpacity={0.7}
          >
            <Text style={styles.manageDebtorsBtnText}>
              Manage People Balances ›
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[styles.saveBtn, saving && { opacity: 0.7 }]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.saveBtnText}>Save Changes</Text>
          )}
        </TouchableOpacity>
        <View style={{ height: 20 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flexGrow: 1, padding: 20, justifyContent: "center" },
  title: { fontSize: 24, fontWeight: "700", marginBottom: 8 },
  subtitle: { fontSize: 14, marginBottom: 20 },
  card: { borderRadius: 16, padding: 16, marginBottom: 16 },
  inputGroup: { marginBottom: 14 },
  label: { fontSize: 13, marginBottom: 6 },
  input: { borderRadius: 10, padding: 14, fontSize: 16, borderWidth: 1 },
  infoCard: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    marginBottom: 20,
  },
  infoHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 6,
  },
  infoTitle: {
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  infoAmount: {
    fontSize: 22,
    fontWeight: "800",
    marginBottom: 4,
  },
  infoDesc: {
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 12,
  },
  manageDebtorsBtn: {
    alignSelf: "flex-start",
    backgroundColor: "#ffa94d22",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  manageDebtorsBtnText: {
    color: "#ffa94d",
    fontSize: 13,
    fontWeight: "600",
  },
  saveBtn: {
    backgroundColor: "#6c63ff",
    borderRadius: 14,
    padding: 16,
    alignItems: "center",
  },
  saveBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
