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
import { getOpeningBalances, updateOpeningBalances } from "../db/database";
import { useTheme } from "../context/ThemeContext";

export default function OpeningBalancesScreen({ navigation }) {
  const { theme } = useTheme();
  const [balances, setBalances] = useState({
    cash: "0",
    online: "0",
    pending: "0",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const values = await getOpeningBalances();
        setBalances({
          cash: String(values.cash ?? 0),
          online: String(values.online ?? 0),
          pending: String(values.pending ?? 0),
        });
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
      const pending = parseFloat(balances.pending) || 0;
      await updateOpeningBalances(cash, online, pending);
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
          Edit Opening Balance
        </Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          These values are used as your starting balances when no transactions
          exist.
        </Text>

        <View style={[styles.card, { backgroundColor: theme.card }]}>
          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: theme.textSecondary }]}>
              Cash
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
              Online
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
              Pending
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
              value={balances.pending}
              onChangeText={(text) =>
                setBalances((prev) => ({
                  ...prev,
                  pending: text,
                }))
              }
              keyboardType="numeric"
              placeholderTextColor={theme.placeholder}
            />
          </View>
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
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flexGrow: 1, padding: 20, justifyContent: "center" },
  title: { fontSize: 24, fontWeight: "700", marginBottom: 8 },
  subtitle: { fontSize: 14, marginBottom: 20 },
  card: { borderRadius: 16, padding: 16, marginBottom: 20 },
  inputGroup: { marginBottom: 12 },
  label: { fontSize: 13, marginBottom: 6 },
  input: { borderRadius: 10, padding: 14, fontSize: 16, borderWidth: 1 },
  saveBtn: {
    backgroundColor: "#6c63ff",
    borderRadius: 14,
    padding: 16,
    alignItems: "center",
  },
  saveBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
