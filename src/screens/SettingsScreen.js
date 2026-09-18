import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Switch,
  Modal,
  TextInput,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import * as DocumentPicker from "expo-document-picker";
import {
  clearAllData,
  getAllData,
  isSavingsPinSet,
  restoreData,
  setSavingsPin,
  verifySavingsPin,
} from "../db/database";
import { useTheme } from "../context/ThemeContext";

function SettingRow({ icon, label, desc, color, onPress, loading, theme }) {
  return (
    <TouchableOpacity
      style={[styles.row, { borderBottomColor: theme.border }]}
      onPress={onPress}
      disabled={loading}
    >
      <View style={[styles.rowIcon, { backgroundColor: color + "22" }]}>
        {loading ? (
          <ActivityIndicator size="small" color={color} />
        ) : (
          <Ionicons name={icon} size={20} color={color} />
        )}
      </View>
      <View style={styles.rowInfo}>
        <Text style={[styles.rowLabel, { color: theme.text }]}>{label}</Text>
        <Text style={[styles.rowDesc, { color: theme.textMuted }]}>{desc}</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
    </TouchableOpacity>
  );
}

export default function SettingsScreen({ navigation }) {
  const { theme, isDark, toggleTheme } = useTheme();
  const [backupLoading, setBackupLoading] = useState(false);
  const [restoreLoading, setRestoreLoading] = useState(false);
  const [showPrivateVaultModal, setShowPrivateVaultModal] = useState(false);
  const [privateVaultPinInput, setPrivateVaultPinInput] = useState("");
  const [privateVaultPinConfirm, setPrivateVaultPinConfirm] = useState("");
  const [privateVaultModalMode, setPrivateVaultModalMode] = useState("unlock");

  const closePrivateVaultModal = () => {
    setShowPrivateVaultModal(false);
    setPrivateVaultPinInput("");
    setPrivateVaultPinConfirm("");
  };

  const handlePrivateVaultPress = async () => {
    const pinSet = await isSavingsPinSet();
    setPrivateVaultModalMode(pinSet ? "unlock" : "setup");
    setPrivateVaultPinInput("");
    setPrivateVaultPinConfirm("");
    setShowPrivateVaultModal(true);
  };

  const handlePrivateVaultSubmit = async () => {
    const pin = String(privateVaultPinInput || "").trim();
    if (!/^\d{4}$/.test(pin)) {
      Alert.alert("Invalid PIN", "Please enter exactly 4 digits.");
      return;
    }

    if (privateVaultModalMode === "setup") {
      const confirm = String(privateVaultPinConfirm || "").trim();
      if (pin !== confirm) {
        Alert.alert("PIN Mismatch", "Both PIN values must match.");
        return;
      }

      await setSavingsPin(pin);
      closePrivateVaultModal();
      navigation.navigate("PrivateVault", { unlocked: true });
      return;
    }

    const ok = await verifySavingsPin(pin);
    if (!ok) {
      Alert.alert("Wrong PIN", "The Savings PIN you entered is incorrect.");
      return;
    }

    closePrivateVaultModal();
    navigation.navigate("PrivateVault", { unlocked: true });
  };

  const handleBackup = async () => {
    setBackupLoading(true);
    try {
      const data = await getAllData();
      const json = JSON.stringify(data, null, 2);
      const date = new Date().toISOString().split("T")[0];
      const path = FileSystem.cacheDirectory + `finance_backup_${date}.json`;
      await FileSystem.writeAsStringAsync(path, json, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) throw new Error("Sharing is not available on this device");
      await Sharing.shareAsync(path, {
        mimeType: "application/json",
        dialogTitle: "Save Backup",
        UTI: "public.json",
      });
    } catch (e) {
      Alert.alert("Backup Failed", e.message);
    }
    setBackupLoading(false);
  };

  const handleRestore = async () => {
    Alert.alert(
      "Restore Backup",
      "This will replace ALL current data with the backup. Are you sure?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Restore",
          style: "destructive",
          onPress: async () => {
            setRestoreLoading(true);
            try {
              const result = await DocumentPicker.getDocumentAsync({
                type: "application/json",
              });
              if (result.canceled) {
                setRestoreLoading(false);
                return;
              }
              const content = await FileSystem.readAsStringAsync(
                result.assets[0].uri,
              );
              const data = JSON.parse(content);
              if (!data.transactions || !data.settings)
                throw new Error("Invalid backup file");
              await restoreData(data);
              Alert.alert("Success", "Data restored successfully");
            } catch (e) {
              Alert.alert("Restore Failed", e.message);
            }
            setRestoreLoading(false);
          },
        },
      ],
    );
  };

  const handleResetAll = async () => {
    Alert.alert(
      "Reset All Data",
      "This will clear all transactions + settings and take you back to the setup screen. Are you sure?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reset",
          style: "destructive",
          onPress: async () => {
            try {
              await clearAllData();
              // Force user to re-run setup (Stack route name).
              navigation.reset({
                index: 0,
                routes: [{ name: "Main" }],
              });
            } catch (e) {
              Alert.alert("Reset Failed", e.message);
            }
          },
        },
      ],
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScrollView
        style={[styles.container, { backgroundColor: theme.bg }]}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.card, { backgroundColor: theme.card }]}>
          <Text style={[styles.cardTitle, { color: theme.textSecondary }]}>
            Appearance
          </Text>
          <View style={[styles.row, { borderBottomColor: theme.border }]}>
            <View style={[styles.rowIcon, { backgroundColor: "#6c63ff22" }]}>
              <Ionicons
                name={isDark ? "moon-outline" : "sunny-outline"}
                size={20}
                color="#6c63ff"
              />
            </View>
            <View style={styles.rowInfo}>
              <Text style={[styles.rowLabel, { color: theme.text }]}>
                {isDark ? "Dark Mode" : "Light Mode"}
              </Text>
              <Text style={[styles.rowDesc, { color: theme.textMuted }]}>
                Switch app theme
              </Text>
            </View>
            <Switch
              value={isDark}
              onValueChange={toggleTheme}
              trackColor={{ false: "#ccc", true: "#6c63ff" }}
              thumbColor="#fff"
            />
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: theme.card }]}>
          <SettingRow
            icon="people-outline"
            label="People & Debtors"
            desc="Manage tracked people, individual balances & ledgers"
            color="#ffa94d"
            onPress={() => navigation.navigate("Debtors")}
            loading={false}
            theme={theme}
          />
          <SettingRow
            icon="wallet-outline"
            label="Edit Opening Balance"
            desc="Edit starting balances for cash, online, pending"
            color="#6c63ff"
            onPress={() => navigation.navigate("OpeningBalances")}
            loading={false}
            theme={theme}
          />
        </View>

        <View style={[styles.card, { backgroundColor: theme.card }]}> 
          <SettingRow 
            icon="archive-outline" 
            label="Private Vault" 
            desc="View savings and private total securely" 
            color="#f59f00" 
            onPress={() => {
              void handlePrivateVaultPress();
            }} 
            loading={false} 
            theme={theme} 
          /> 
        </View>

        <View style={[styles.card, { backgroundColor: theme.card }]}>
          <SettingRow
            icon="download-outline"
            label="Export Backup"
            desc="Save all data as a JSON file"
            color="#69db7c"
            onPress={handleBackup}
            loading={backupLoading}
            theme={theme}
          />
          <SettingRow
            icon="cloud-upload-outline"
            label="Restore Backup"
            desc="Load data from a JSON backup file"
            color="#ffa94d"
            onPress={handleRestore}
            loading={restoreLoading}
            theme={theme}
          />
          <SettingRow
            icon="trash-outline"
            label="Reset All"
            desc="Clear all data and go back to setup"
            color="#ff6b6b"
            onPress={handleResetAll}
            loading={false}
            theme={theme}
          />
        </View>
        <View style={{ height: 40 }} />
      </ScrollView>

      <Modal
        visible={showPrivateVaultModal}
        transparent
        animationType="fade"
        onRequestClose={closePrivateVaultModal}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.modalTitle, { color: theme.text }]}>
              {privateVaultModalMode === "setup"
                ? "Set 4-digit Savings PIN"
                : "Enter Savings PIN"}
            </Text>
            <Text style={[styles.modalSubtitle, { color: theme.textMuted }]}>
              {privateVaultModalMode === "setup"
                ? "This PIN protects your private savings and total."
                : "Unlock your private vault."}
            </Text>
            <TextInput
              style={[
                styles.pinInput,
                {
                  backgroundColor: theme.input,
                  color: theme.text,
                  borderColor: theme.border,
                },
              ]}
              value={privateVaultPinInput}
              onChangeText={setPrivateVaultPinInput}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={4}
              placeholder="PIN"
              placeholderTextColor={theme.placeholder}
            />
            {privateVaultModalMode === "setup" ? (
              <TextInput
                style={[
                  styles.pinInput,
                  {
                    backgroundColor: theme.input,
                    color: theme.text,
                    borderColor: theme.border,
                  },
                ]}
                value={privateVaultPinConfirm}
                onChangeText={setPrivateVaultPinConfirm}
                keyboardType="number-pad"
                secureTextEntry
                maxLength={4}
                placeholder="Confirm PIN"
                placeholderTextColor={theme.placeholder}
              />
            ) : null}
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={closePrivateVaultModal}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalSubmitBtn}
                onPress={() => {
                  void handlePrivateVaultSubmit();
                }}
              >
                <Text style={styles.modalSubmitText}>
                  {privateVaultModalMode === "setup" ? "Set PIN" : "Unlock"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 14, paddingBottom: 40 },
  card: { borderRadius: 16, padding: 16, marginBottom: 16 },
  cardTitle: {
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 8,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  rowInfo: { flex: 1 },
  rowLabel: { fontSize: 14, fontWeight: "600" },
  rowDesc: { fontSize: 12, marginTop: 2 },
  lockBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  aboutRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  aboutLabel: { fontSize: 14 },
  aboutValue: { fontSize: 14 },
  helperText: { fontSize: 12, marginBottom: 12 },
  inputGroup: { marginBottom: 10 },
  inputLabel: { fontSize: 12, marginBottom: 6 },
  input: { borderRadius: 10, padding: 12, fontSize: 14, borderWidth: 1 },
  actionBtn: {
    backgroundColor: "#6c63ff",
    borderRadius: 12,
    padding: 12,
    alignItems: "center",
    marginTop: 4,
  },
  actionBtnText: { color: "#fff", fontSize: 14, fontWeight: "600" },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "#00000088",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
  },
  modalTitle: { fontSize: 18, fontWeight: "700", marginBottom: 6 },
  modalSubtitle: { fontSize: 13, marginBottom: 12 },
  pinInput: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    fontSize: 16,
    marginBottom: 10,
  },
  modalActions: { flexDirection: "row", justifyContent: "flex-end", gap: 8 },
  modalCancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: "#adb5bd33",
  },
  modalSubmitBtn: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: "#6c63ff",
  },
  modalCancelText: { color: "#495057", fontWeight: "600" },
  modalSubmitText: { color: "#fff", fontWeight: "700" },
});
