import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import {
  getDebtors,
  addDebtor,
  updateDebtor,
  deleteDebtor,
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

function getAvatarColor(id, name = "") {
  if (id) return AVATAR_COLORS[id % AVATAR_COLORS.length];
  let sum = 0;
  for (let i = 0; i < name.length; i++) sum += name.charCodeAt(i);
  return AVATAR_COLORS[sum % AVATAR_COLORS.length];
}

function getInitials(name = "") {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || "P";
}

export default function DebtorsScreen({ navigation }) {
  const { theme } = useTheme();
  const [debtors, setDebtors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Add / Edit Modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [editingDebtor, setEditingDebtor] = useState(null);
  const [nameInput, setNameInput] = useState("");
  const [openingInput, setOpeningInput] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [allowanceInput, setAllowanceInput] = useState("");
  const [frequencyInput, setFrequencyInput] = useState("weekly");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const data = await getDebtors();
      setDebtors(data);
    } catch (e) {
      Alert.alert("Error loading people", e.message);
    } finally {
      setLoading(false);
    }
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

  const openAddModal = () => {
    setEditingDebtor(null);
    setNameInput("");
    setOpeningInput("");
    setPhoneInput("");
    setAllowanceInput("");
    setFrequencyInput("weekly");
    setModalVisible(true);
  };

  const openEditModal = (debtor) => {
    setEditingDebtor(debtor);
    setNameInput(debtor.name);
    setOpeningInput(String(debtor.opening_balance || 0));
    setPhoneInput(debtor.phone || "");
    setAllowanceInput(
      debtor.allowance_amount > 0 ? String(debtor.allowance_amount) : "",
    );
    setFrequencyInput(debtor.allowance_frequency || "weekly");
    setModalVisible(true);
  };

  const handleSave = async () => {
    const trimmed = nameInput.trim();
    if (!trimmed) {
      Alert.alert("Required", "Please enter a name for this person.");
      return;
    }
    const ob = parseFloat(openingInput) || 0;
    const allowAmt = parseFloat(allowanceInput) || 0;
    setSaving(true);
    try {
      if (editingDebtor) {
        await updateDebtor(
          editingDebtor.id,
          trimmed,
          ob,
          phoneInput.trim(),
          allowAmt,
          frequencyInput,
        );
      } else {
        await addDebtor(
          trimmed,
          ob,
          phoneInput.trim(),
          allowAmt,
          frequencyInput,
        );
      }
      setModalVisible(false);
      await load();
    } catch (e) {
      Alert.alert("Error", e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (debtor) => {
    Alert.alert(
      "Delete Person",
      `Are you sure you want to delete ${debtor.name}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteDebtor(debtor.id);
              await load();
            } catch (e) {
              Alert.alert("Cannot Delete", e.message);
            }
          },
        },
      ],
    );
  };

  const totalOwed = debtors.reduce(
    (acc, d) => acc + (d.current_balance > 0 ? d.current_balance : 0),
    0,
  );
  const totalYouOwe = debtors.reduce(
    (acc, d) => acc + (d.current_balance < 0 ? Math.abs(d.current_balance) : 0),
    0,
  );

  const renderDebtorItem = ({ item }) => {
    const avatarColor = getAvatarColor(item.id, item.name);
    const balance = item.current_balance;
    const isOwed = balance > 0;
    const isSettled = balance === 0;
    const balanceColor = isOwed ? "#ffa94d" : isSettled ? theme.textMuted : "#ff6b6b";

    return (
      <TouchableOpacity
        style={[styles.debtorCard, { backgroundColor: theme.card, borderColor: theme.border }]}
        onPress={() => navigation.navigate("DebtorDetail", { debtorId: item.id, debtorName: item.name })}
        activeOpacity={0.7}
      >
        <View style={[styles.avatar, { backgroundColor: avatarColor + "22" }]}>
          <Text style={[styles.avatarText, { color: avatarColor }]}>
            {getInitials(item.name)}
          </Text>
        </View>

        <View style={styles.debtorInfo}>
          <Text style={[styles.debtorName, { color: theme.text }]} numberOfLines={1}>
            {item.name}
          </Text>
          <View style={styles.subInfoRow}>
            {item.phone ? (
              <Text style={[styles.debtorPhone, { color: theme.textMuted }]}>
                {item.phone} •{" "}
              </Text>
            ) : null}
            <Text style={[styles.debtorTxCount, { color: theme.textMuted }]}>
              {item.tx_count} {item.tx_count === 1 ? "tx" : "txs"}
            </Text>
          </View>
          {item.allowance_amount > 0 && (
            <View style={[styles.allowancePill, { backgroundColor: "#74c0fc18" }]}>
              <Ionicons name="calendar-outline" size={11} color="#74c0fc" />
              <Text style={styles.allowancePillText}>
                ₨ {item.allowance_amount.toLocaleString()} / {item.allowance_frequency}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.balanceWrap}>
          <Text style={[styles.balanceAmount, { color: balanceColor }]}>
            ₨ {Math.abs(balance).toLocaleString()}
          </Text>
          <Text style={[styles.balanceStatus, { color: balanceColor }]}>
            {isOwed ? "Owes you" : isSettled ? "Settled" : "You owe"}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.editBtn}
          onPress={() => openEditModal(item)}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="ellipsis-vertical" size={18} color={theme.textMuted} />
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <FlatList
        data={debtors}
        keyExtractor={(item) => `debtor-${item.id}`}
        renderItem={renderDebtorItem}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#6c63ff"
          />
        }
        contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
        ListHeaderComponent={
          <View style={{ marginBottom: 16 }}>
            {/* Header Totals Card */}
            <View style={[styles.summaryCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <View style={styles.summaryItem}>
                <Text style={[styles.summaryLabel, { color: theme.textMuted }]}>
                  Total Owed To You
                </Text>
                <Text style={[styles.summaryValue, { color: "#ffa94d" }]}>
                  ₨ {totalOwed.toLocaleString()}
                </Text>
              </View>
              {totalYouOwe > 0 && (
                <View style={styles.summaryItem}>
                  <Text style={[styles.summaryLabel, { color: theme.textMuted }]}>
                    You Owe Others
                  </Text>
                  <Text style={[styles.summaryValue, { color: "#ff6b6b" }]}>
                    ₨ {totalYouOwe.toLocaleString()}
                  </Text>
                </View>
              )}
              <View style={[styles.summaryFooter, { borderTopColor: theme.border }]}>
                <Text style={[styles.summaryFooterText, { color: theme.textSecondary }]}>
                  {debtors.length} {debtors.length === 1 ? "Person" : "People"} Tracked
                </Text>
                <TouchableOpacity
                  style={styles.addInlineBtn}
                  onPress={openAddModal}
                  activeOpacity={0.7}
                >
                  <Ionicons name="person-add-outline" size={14} color="#6c63ff" />
                  <Text style={styles.addInlineBtnText}>+ Add Person</Text>
                </TouchableOpacity>
              </View>
            </View>

            <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
              All People &amp; Balances
            </Text>
          </View>
        }
        ListEmptyComponent={
          !loading && (
            <View style={styles.emptyWrap}>
              <Ionicons name="people-outline" size={48} color={theme.textMuted} />
              <Text style={[styles.emptyText, { color: theme.textMuted }]}>
                No people added yet
              </Text>
              <TouchableOpacity style={styles.addInlineBtn} onPress={openAddModal}>
                <Text style={styles.addInlineBtnText}>+ Add First Person</Text>
              </TouchableOpacity>
            </View>
          )
        }
      />

      {/* Floating Action Button */}
      <TouchableOpacity style={styles.fab} onPress={openAddModal}>
        <Ionicons name="person-add" size={24} color="#fff" />
      </TouchableOpacity>

      {/* Add / Edit Modal */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalBackdrop}
        >
          <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>
                {editingDebtor ? "Edit Person" : "Add New Person"}
              </Text>
              {editingDebtor && (
                <TouchableOpacity
                  onPress={() => {
                    setModalVisible(false);
                    handleDelete(editingDebtor);
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons name="trash-outline" size={20} color="#ff6b6b" />
                </TouchableOpacity>
              )}
            </View>

            <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>
              Person Name *
            </Text>
            <TextInput
              style={[
                styles.modalInput,
                {
                  backgroundColor: theme.input,
                  color: theme.text,
                  borderColor: theme.border,
                },
              ]}
              placeholder="e.g. Father, Mom, Basit, Ali"
              placeholderTextColor={theme.placeholder}
              value={nameInput}
              onChangeText={setNameInput}
              autoFocus
            />

            <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>
              Starting / Opening Balance (₨)
            </Text>
            <TextInput
              style={[
                styles.modalInput,
                {
                  backgroundColor: theme.input,
                  color: theme.text,
                  borderColor: theme.border,
                },
              ]}
              placeholder="0 (what they owe you initially)"
              placeholderTextColor={theme.placeholder}
              value={openingInput}
              onChangeText={setOpeningInput}
              keyboardType="numeric"
            />

            <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>
              Recurring Allowance (₨, optional)
            </Text>
            <TextInput
              style={[
                styles.modalInput,
                {
                  backgroundColor: theme.input,
                  color: theme.text,
                  borderColor: theme.border,
                },
              ]}
              placeholder="0 (e.g. 2000 for allowance)"
              placeholderTextColor={theme.placeholder}
              value={allowanceInput}
              onChangeText={setAllowanceInput}
              keyboardType="numeric"
            />

            <Text style={[styles.inputLabel, { color: theme.textSecondary, marginTop: 4 }]}>
              Allowance Frequency
            </Text>
            <View style={styles.freqRow}>
              {[
                { key: "weekly", label: "Weekly" },
                { key: "monthly", label: "Monthly" },
                { key: "daily", label: "Daily" },
                { key: "custom", label: "Custom" },
              ].map((f) => {
                const isSel = frequencyInput === f.key;
                return (
                  <TouchableOpacity
                    key={f.key}
                    style={[
                      styles.freqChip,
                      {
                        backgroundColor: theme.input,
                        borderColor: theme.border,
                      },
                      isSel && {
                        borderColor: "#6c63ff",
                        backgroundColor: "#6c63ff22",
                      },
                    ]}
                    onPress={() => setFrequencyInput(f.key)}
                  >
                    <Text
                      style={[
                        styles.freqChipText,
                        { color: isSel ? "#6c63ff" : theme.textMuted },
                        isSel && { fontWeight: "700" },
                      ]}
                    >
                      {f.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>
              Phone or Note (optional)
            </Text>
            <TextInput
              style={[
                styles.modalInput,
                {
                  backgroundColor: theme.input,
                  color: theme.text,
                  borderColor: theme.border,
                },
              ]}
              placeholder="e.g. 0300-1234567 or Roommate"
              placeholderTextColor={theme.placeholder}
              value={phoneInput}
              onChangeText={setPhoneInput}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setModalVisible(false)}
                disabled={saving}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSubmitBtn, saving && { opacity: 0.7 }]}
                onPress={handleSave}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.modalSubmitText}>
                    {editingDebtor ? "Save Changes" : "Add Person"}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  summaryCard: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    marginBottom: 16,
  },
  summaryItem: {
    marginBottom: 8,
  },
  summaryLabel: {
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 26,
    fontWeight: "800",
  },
  summaryFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    paddingTop: 12,
    marginTop: 8,
  },
  summaryFooterText: {
    fontSize: 13,
    fontWeight: "500",
  },
  addInlineBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#6c63ff15",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  addInlineBtnText: {
    color: "#6c63ff",
    fontSize: 12,
    fontWeight: "600",
  },
  sectionTitle: {
    fontSize: 13,
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 8,
    fontWeight: "600",
  },
  debtorCard: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  avatarText: {
    fontSize: 16,
    fontWeight: "700",
  },
  debtorInfo: {
    flex: 1,
  },
  debtorName: {
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 2,
  },
  subInfoRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  debtorPhone: {
    fontSize: 12,
  },
  debtorTxCount: {
    fontSize: 12,
  },
  balanceWrap: {
    alignItems: "flex-end",
    marginRight: 10,
  },
  balanceAmount: {
    fontSize: 15,
    fontWeight: "700",
  },
  balanceStatus: {
    fontSize: 11,
    marginTop: 2,
  },
  editBtn: {
    padding: 4,
  },
  emptyWrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 60,
  },
  emptyText: {
    fontSize: 15,
    marginTop: 12,
    marginBottom: 16,
  },
  emptyAddBtn: {
    backgroundColor: "#6c63ff",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
  },
  emptyAddBtnText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
  },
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: "#00000088",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 6,
    marginTop: 10,
  },
  modalInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 20,
  },
  modalCancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: "#adb5bd33",
  },
  modalSubmitBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: "#6c63ff",
  },
  modalCancelText: {
    color: "#495057",
    fontWeight: "600",
  },
  modalSubmitText: {
    color: "#fff",
    fontWeight: "700",
  },
  allowancePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    alignSelf: "flex-start",
    marginTop: 4,
  },
  allowancePillText: {
    color: "#74c0fc",
    fontSize: 11,
    fontWeight: "600",
  },
  freqRow: {
    flexDirection: "row",
    gap: 6,
    marginTop: 2,
  },
  freqChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
  },
  freqChipText: {
    fontSize: 12,
  },
});
