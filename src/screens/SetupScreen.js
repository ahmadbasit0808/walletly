import React, { useState } from "react";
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
import { setSetting, getDb } from "../db/database";
import { useTheme } from "../context/ThemeContext";

export default function SetupScreen({ onComplete }) {
  const { theme } = useTheme();
  const [cash, setCash] = useState("");
  const [online, setOnline] = useState("");
  const [savings, setSavings] = useState("");

  const handleStart = async () => {
    const c = parseFloat(cash) || 0;
    const o = parseFloat(online) || 0;
    const s = parseFloat(savings) || 0;

    await setSetting("opening_cash", c);
    await setSetting("opening_online", o);
    await setSetting("opening_pending", 0);
    await setSetting("opening_savings", s);

    await setSetting("setup_done", "1");
    onComplete();
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={[
          styles.container,
          { backgroundColor: theme.bg },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[styles.title, { color: theme.text }]}>
          Welcome to Walletly
        </Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          Enter your current balances to get started
        </Text>

        <View style={[styles.card, { backgroundColor: theme.card }]}>
          <Text style={[styles.label, { color: theme.textSecondary }]}>
            Cash in Hand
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
            placeholder="e.g. 3080"
            placeholderTextColor={theme.placeholder}
            value={cash}
            onChangeText={setCash}
          />

          <Text style={[styles.label, { color: theme.textSecondary }]}>
            Online Account Balance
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
            placeholder="e.g. 0"
            placeholderTextColor={theme.placeholder}
            value={online}
            onChangeText={setOnline}
          />

          <Text style={[styles.label, { color: theme.textSecondary }]}>
            Savings (Private Vault)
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
            placeholder="e.g. 12000"
            placeholderTextColor={theme.placeholder}
            value={savings}
            onChangeText={setSavings}
          />
        </View>

        <TouchableOpacity style={styles.button} onPress={handleStart}>
          <Text style={styles.buttonText}>Start Tracking</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 24, justifyContent: "center" },
  title: {
    fontSize: 28,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 8,
  },
  subtitle: { fontSize: 14, textAlign: "center", marginBottom: 32 },
  card: { borderRadius: 16, padding: 20, marginBottom: 24 },
  label: { fontSize: 13, marginBottom: 6, marginTop: 12 },
  input: { borderRadius: 10, padding: 14, fontSize: 16, borderWidth: 1 },
  button: {
    backgroundColor: "#6c63ff",
    borderRadius: 14,
    padding: 16,
    alignItems: "center",
  },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
