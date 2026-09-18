import * as SQLite from "expo-sqlite";

let db = null;
let dbPromise = null;
let initPromise = null;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const getDb = async () => {
  if (db) return db;
  if (dbPromise) return dbPromise;

  dbPromise = (async () => {
    let lastError;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const connection = await SQLite.openDatabaseAsync("finance.db");
        db = connection;
        return connection;
      } catch (error) {
        lastError = error;
        if (attempt < 2) {
          await wait(250);
        }
      }
    }

    dbPromise = null;
    throw lastError;
  })();

  return dbPromise;
};

export const initDb = async () => {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const connection = await getDb();
      await connection.execAsync(`
        CREATE TABLE IF NOT EXISTS settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS debtors (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          phone TEXT,
          opening_balance REAL NOT NULL DEFAULT 0,
          allowance_amount REAL NOT NULL DEFAULT 0,
          allowance_frequency TEXT NOT NULL DEFAULT 'weekly',
          created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS transactions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          date TEXT NOT NULL,
          description TEXT NOT NULL,
          type TEXT NOT NULL,
          amount REAL NOT NULL,
          cash_effect REAL NOT NULL DEFAULT 0,
          online_effect REAL NOT NULL DEFAULT 0,
          pending_effect REAL NOT NULL DEFAULT 0,
          cash_balance REAL NOT NULL DEFAULT 0,
          online_balance REAL NOT NULL DEFAULT 0,
          pending_balance REAL NOT NULL DEFAULT 0,
          debtor_id INTEGER
        );
      `);

      // Column existence checks & migrations for older DBs
      const cols = await connection.getAllAsync(
        "PRAGMA table_info(transactions)",
      );
      const colNames = new Set(cols.map((c) => c.name));

      if (!colNames.has("cash_balance")) {
        await connection
          .execAsync(
            `ALTER TABLE transactions ADD COLUMN cash_balance REAL NOT NULL DEFAULT 0;`,
          )
          .catch(() => {});
      }
      if (!colNames.has("online_balance")) {
        await connection
          .execAsync(
            `ALTER TABLE transactions ADD COLUMN online_balance REAL NOT NULL DEFAULT 0;`,
          )
          .catch(() => {});
      }
      if (!colNames.has("pending_balance")) {
        await connection
          .execAsync(
            `ALTER TABLE transactions ADD COLUMN pending_balance REAL NOT NULL DEFAULT 0;`,
          )
          .catch(() => {});
      }
      if (!colNames.has("debtor_id")) {
        await connection
          .execAsync(
            `ALTER TABLE transactions ADD COLUMN debtor_id INTEGER;`,
          )
          .catch(() => {});
      }

      // Debtors table migrations for allowance columns
      const debtorCols = await connection.getAllAsync(
        "PRAGMA table_info(debtors)",
      );
      const debtorColNames = new Set(debtorCols.map((c) => c.name));
      if (!debtorColNames.has("allowance_amount")) {
        await connection
          .execAsync(
            `ALTER TABLE debtors ADD COLUMN allowance_amount REAL NOT NULL DEFAULT 0;`,
          )
          .catch(() => {});
      }
      if (!debtorColNames.has("allowance_frequency")) {
        await connection
          .execAsync(
            `ALTER TABLE debtors ADD COLUMN allowance_frequency TEXT NOT NULL DEFAULT 'weekly';`,
          )
          .catch(() => {});
      }

      // Seed legacy debtor only if legacy debt transactions or legacy opening pending exists
      const debtorCountRow = await connection.getFirstAsync(
        "SELECT COUNT(*) as cnt FROM debtors",
      );
      if (!debtorCountRow || debtorCountRow.cnt === 0) {
        const openingPendingRow = await connection.getFirstAsync(
          "SELECT value FROM settings WHERE key = 'opening_pending'",
        );
        const openingPending = parseFloat(openingPendingRow?.value || "0") || 0;
        const legacyTx = await connection.getFirstAsync(
          "SELECT id FROM transactions WHERE pending_effect != 0 OR type IN ('father_expense', 'father_pays_cash', 'father_pays_online', 'weekly_allowance', 'debt_expense', 'debt_paid_cash', 'debt_paid_online') LIMIT 1",
        );
        if (openingPending > 0 || legacyTx) {
          await connection.runAsync(
            "INSERT INTO debtors (name, phone, opening_balance, allowance_amount, allowance_frequency, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            ["Father", "", openingPending, 2000, "weekly", new Date().toISOString()],
          );
        }
      } else {
        // Ensure default Father debtor has 2000 allowance if legacy debtor without allowance
        await connection
          .runAsync(
            "UPDATE debtors SET allowance_amount = 2000 WHERE id = 1 AND allowance_amount = 0 AND name = 'Father'",
          )
          .catch(() => {});
      }

      // Assign existing legacy pending transactions to default debtor (id: 1)
      const firstDebtor = await connection.getFirstAsync(
        "SELECT id FROM debtors ORDER BY id ASC LIMIT 1",
      );
      if (firstDebtor) {
        await connection.runAsync(
          `UPDATE transactions SET debtor_id = ? WHERE debtor_id IS NULL AND (pending_effect != 0 OR type IN ('father_expense', 'father_pays_cash', 'father_pays_online', 'weekly_allowance', 'debt_expense', 'debt_paid_cash', 'debt_paid_online'))`,
          [firstDebtor.id],
        );
      }

      return connection;
    } catch (error) {
      db = null;
      dbPromise = null;
      initPromise = null;
      throw error;
    }
  })();

  return initPromise;
};

export const getSetting = async (key) => {
  await initDb();
  const dbConnection = await getDb();
  const row = await dbConnection.getFirstAsync(
    "SELECT value FROM settings WHERE key = ?",
    [key],
  );
  return row ? row.value : null;
};

export const setSetting = async (key, value) => {
  await initDb();
  const dbConnection = await getDb();
  await dbConnection.runAsync(
    "INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)",
    [key, String(value)],
  );
};

const DASHBOARD_HIDDEN_BALANCE_KEYS = {
  cash: "dashboard_hide_cash",
  online: "dashboard_hide_online",
};

export const getDashboardHiddenBalances = async () => {
  const [cash, online] = await Promise.all([
    getSetting(DASHBOARD_HIDDEN_BALANCE_KEYS.cash),
    getSetting(DASHBOARD_HIDDEN_BALANCE_KEYS.online),
  ]);

  return {
    cash: cash === "1",
    online: online === "1",
  };
};

export const setDashboardHiddenBalance = async (kind, hidden) => {
  const key = DASHBOARD_HIDDEN_BALANCE_KEYS[kind];
  if (!key) {
    throw new Error(`Invalid balance kind: ${kind}`);
  }
  await setSetting(key, hidden ? "1" : "0");
};

export const getOpeningBalances = async () => {
  const cash = parseFloat((await getSetting("opening_cash")) || "0");
  const online = parseFloat((await getSetting("opening_online")) || "0");
  const savings = parseFloat((await getSetting("opening_savings")) || "0");

  await initDb();
  const dbConnection = await getDb();
  const debtorSum = await dbConnection.getFirstAsync(
    "SELECT COALESCE(SUM(opening_balance), 0) as total FROM debtors",
  );
  const pending = debtorSum
    ? Number(debtorSum.total)
    : parseFloat((await getSetting("opening_pending")) || "0");

  return { cash, online, pending, savings };
};

export const updateOpeningBalances = async (
  cash,
  online,
  savings = 0,
  pending = null,
) => {
  await setSetting("opening_cash", Number(cash) || 0);
  await setSetting("opening_online", Number(online) || 0);
  await setSetting("opening_savings", Number(savings) || 0);

  if (pending !== null && pending !== undefined) {
    await setSetting("opening_pending", Number(pending) || 0);
  }

  // IMPORTANT: opening balance changes must re-base *all* stored balances.
  await recalculateAllBalances();
};

export const recalculateAllBalances = async () => {
  await initDb();
  const dbConnection = await getDb();

  const opening = await getOpeningBalances();
  let running = {
    cash: opening.cash,
    online: opening.online,
    pending: opening.pending,
  };

  const txs = await dbConnection.getAllAsync(
    "SELECT id, cash_effect, online_effect, pending_effect FROM transactions ORDER BY id ASC",
  );

  for (const t of txs) {
    const newCash = running.cash + t.cash_effect;
    const newOnline = running.online + t.online_effect;
    const newPending = running.pending + t.pending_effect;

    await dbConnection.runAsync(
      "UPDATE transactions SET cash_balance=?, online_balance=?, pending_balance=? WHERE id=?",
      [newCash, newOnline, newPending, t.id],
    );

    running = { cash: newCash, online: newOnline, pending: newPending };
  }
};

export const getBalances = async () => {
  await initDb();
  const dbConnection = await getDb();
  const row = await dbConnection.getFirstAsync(
    "SELECT cash_balance, online_balance, pending_balance FROM transactions ORDER BY id DESC LIMIT 1",
  );
  if (row)
    return {
      cash: row.cash_balance,
      online: row.online_balance,
      pending: row.pending_balance,
    };
  return await getOpeningBalances();
};

export const getSavingsBalance = async () => {
  await initDb();
  const dbConnection = await getDb();
  const row = await dbConnection.getFirstAsync(
    `SELECT COALESCE(
      SUM(
        CASE
          WHEN type = 'savings_add' THEN amount
          WHEN type = 'savings_withdraw' THEN -amount
          ELSE 0
        END
      ),
      0
    ) AS savings_total
    FROM transactions`,
  );
  const openingSavings = parseFloat(
    (await getSetting("opening_savings")) || "0",
  );
  return openingSavings + (Number(row?.savings_total) || 0);
};

export const getPrivateNetWorth = async () => {
  const [balances, savingsBalance] = await Promise.all([
    getBalances(),
    getSavingsBalance(),
  ]);

  return (
    (Number.isFinite(balances.cash) ? balances.cash : 0) +
    (Number.isFinite(balances.online) ? balances.online : 0) +
    (Number.isFinite(savingsBalance) ? savingsBalance : 0)
  );
};

const SAVINGS_PIN_KEY = "savings_pin";

export const isSavingsPinSet = async () => {
  const pin = await getSetting(SAVINGS_PIN_KEY);
  return typeof pin === "string" && pin.length > 0;
};

export const setSavingsPin = async (pin) => {
  const normalized = String(pin || "").trim();
  if (!/^\d{4}$/.test(normalized)) {
    throw new Error("Savings PIN must be exactly 4 digits.");
  }
  await setSetting(SAVINGS_PIN_KEY, normalized);
};

export const verifySavingsPin = async (pin) => {
  const savedPin = await getSetting(SAVINGS_PIN_KEY);
  if (!savedPin) return false;
  return savedPin === String(pin || "").trim();
};

/* =========================================================================
   DEBTORS / MULTI-PERSON SYSTEM
   ========================================================================= */

export const IS_DEBT_TYPE = (type) =>
  [
    "father_expense",
    "father_pays_cash",
    "father_pays_online",
    "weekly_allowance",
    "debt_expense",
    "debt_paid_cash",
    "debt_paid_online",
  ].includes(type);

export const getTypeLabel = (type, debtorName) => {
  const name = debtorName || "Person";
  switch (type) {
    case "my_expense":
      return "My Expense";
    case "cash_received":
      return "Others Cash";
    case "father_expense":
    case "debt_expense":
      return `${name}'s Expense`;
    case "father_pays_cash":
    case "debt_paid_cash":
      return `${name} Paid (Cash)`;
    case "father_pays_online":
    case "debt_paid_online":
      return `${name} Paid (Online)`;
    case "weekly_allowance":
      return debtorName ? `${name}'s Allowance` : "Allowance";
    case "online_received":
      return "Online Received";
    case "online_spent":
      return "Online Spent";
    case "cashout":
      return "Cashout (Online→Cash)";
    case "deposit":
      return "Deposit (Cash→Online)";
    case "savings_add":
      return "Added to Savings";
    case "savings_withdraw":
      return "Savings Withdrawn";
    default:
      return type;
  }
};

export const getDebtors = async () => {
  await initDb();
  const dbConnection = await getDb();
  const rows = await dbConnection.getAllAsync(`
    SELECT 
      d.id,
      d.name,
      d.phone,
      d.opening_balance,
      d.allowance_amount,
      d.allowance_frequency,
      d.created_at,
      COALESCE(SUM(t.pending_effect), 0) AS net_pending,
      (d.opening_balance + COALESCE(SUM(t.pending_effect), 0)) AS current_balance,
      COUNT(t.id) AS tx_count,
      COALESCE(SUM(CASE WHEN t.pending_effect > 0 THEN t.amount ELSE 0 END), 0) AS total_lent,
      COALESCE(SUM(CASE WHEN t.pending_effect < 0 THEN t.amount ELSE 0 END), 0) AS total_repaid
    FROM debtors d
    LEFT JOIN transactions t ON t.debtor_id = d.id
    GROUP BY d.id
    ORDER BY d.id ASC
  `);
  return rows.map((r) => ({
    ...r,
    opening_balance: Number(r.opening_balance) || 0,
    allowance_amount: Number(r.allowance_amount) || 0,
    allowance_frequency: r.allowance_frequency || "weekly",
    net_pending: Number(r.net_pending) || 0,
    current_balance: Number(r.current_balance) || 0,
    tx_count: Number(r.tx_count) || 0,
    total_lent: Number(r.total_lent) || 0,
    total_repaid: Number(r.total_repaid) || 0,
  }));
};

export const getDebtorById = async (id) => {
  await initDb();
  const dbConnection = await getDb();
  const row = await dbConnection.getFirstAsync(
    `
    SELECT 
      d.id,
      d.name,
      d.phone,
      d.opening_balance,
      d.allowance_amount,
      d.allowance_frequency,
      d.created_at,
      COALESCE(SUM(t.pending_effect), 0) AS net_pending,
      (d.opening_balance + COALESCE(SUM(t.pending_effect), 0)) AS current_balance,
      COUNT(t.id) AS tx_count,
      COALESCE(SUM(CASE WHEN t.pending_effect > 0 THEN t.amount ELSE 0 END), 0) AS total_lent,
      COALESCE(SUM(CASE WHEN t.pending_effect < 0 THEN t.amount ELSE 0 END), 0) AS total_repaid
    FROM debtors d
    LEFT JOIN transactions t ON t.debtor_id = d.id
    WHERE d.id = ?
    GROUP BY d.id
  `,
    [id],
  );
  if (!row) return null;
  return {
    ...row,
    opening_balance: Number(row.opening_balance) || 0,
    allowance_amount: Number(row.allowance_amount) || 0,
    allowance_frequency: row.allowance_frequency || "weekly",
    net_pending: Number(row.net_pending) || 0,
    current_balance: Number(row.current_balance) || 0,
    tx_count: Number(row.tx_count) || 0,
    total_lent: Number(row.total_lent) || 0,
    total_repaid: Number(row.total_repaid) || 0,
  };
};

export const addDebtor = async (
  name,
  openingBalance = 0,
  phone = "",
  allowanceAmount = 0,
  allowanceFrequency = "weekly",
) => {
  await initDb();
  const dbConnection = await getDb();
  const normalizedName = String(name || "").trim();
  if (!normalizedName) {
    throw new Error("Person name cannot be empty");
  }
  const ob = parseFloat(openingBalance) || 0;
  const allowAmt = parseFloat(allowanceAmount) || 0;
  const result = await dbConnection.runAsync(
    "INSERT INTO debtors (name, phone, opening_balance, allowance_amount, allowance_frequency, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    [
      normalizedName,
      String(phone || "").trim(),
      ob,
      allowAmt,
      String(allowanceFrequency || "weekly"),
      new Date().toISOString(),
    ],
  );
  await recalculateAllBalances();
  return result.lastInsertRowId;
};

export const updateDebtor = async (
  id,
  name,
  openingBalance = 0,
  phone = "",
  allowanceAmount = 0,
  allowanceFrequency = "weekly",
) => {
  await initDb();
  const dbConnection = await getDb();
  const normalizedName = String(name || "").trim();
  if (!normalizedName) {
    throw new Error("Person name cannot be empty");
  }
  const ob = parseFloat(openingBalance) || 0;
  const allowAmt = parseFloat(allowanceAmount) || 0;
  await dbConnection.runAsync(
    "UPDATE debtors SET name = ?, phone = ?, opening_balance = ?, allowance_amount = ?, allowance_frequency = ? WHERE id = ?",
    [
      normalizedName,
      String(phone || "").trim(),
      ob,
      allowAmt,
      String(allowanceFrequency || "weekly"),
      id,
    ],
  );
  await recalculateAllBalances();
};

export const updateDebtorAllowance = async (
  id,
  allowanceAmount = 0,
  allowanceFrequency = "weekly",
) => {
  await initDb();
  const dbConnection = await getDb();
  const allowAmt = parseFloat(allowanceAmount) || 0;
  await dbConnection.runAsync(
    "UPDATE debtors SET allowance_amount = ?, allowance_frequency = ? WHERE id = ?",
    [allowAmt, String(allowanceFrequency || "weekly"), id],
  );
};

export const deleteDebtor = async (id) => {
  await initDb();
  const dbConnection = await getDb();
  const countRow = await dbConnection.getFirstAsync(
    "SELECT COUNT(*) as cnt FROM transactions WHERE debtor_id = ?",
    [id],
  );
  if (countRow && countRow.cnt > 0) {
    throw new Error(
      `Cannot delete this person because they have ${countRow.cnt} transaction(s). Delete their transactions first.`,
    );
  }
  await dbConnection.runAsync("DELETE FROM debtors WHERE id = ?", [id]);
  await recalculateAllBalances();
};

export const getDebtorTransactions = async (
  debtorId,
  limit = 100,
  offset = 0,
) => {
  await initDb();
  const dbConnection = await getDb();
  return await dbConnection.getAllAsync(
    `SELECT t.*, d.name AS debtor_name 
     FROM transactions t 
     LEFT JOIN debtors d ON d.id = t.debtor_id 
     WHERE t.debtor_id = ? 
     ORDER BY t.date DESC, t.id DESC 
     LIMIT ? OFFSET ?`,
    [debtorId, limit, offset],
  );
};

/* =========================================================================
   TRANSACTIONS
   ========================================================================= */

export const addTransaction = async (
  description,
  type,
  amount,
  cashEffect,
  onlineEffect,
  pendingEffect,
  txDate,
  debtorId = null,
) => {
  await initDb();

  const dbConnection = await getDb();

  let finalDebtorId = debtorId;
  if ((pendingEffect !== 0 || IS_DEBT_TYPE(type)) && !finalDebtorId) {
    const first = await dbConnection.getFirstAsync(
      "SELECT id FROM debtors ORDER BY id ASC LIMIT 1",
    );
    finalDebtorId = first ? first.id : null;
  }

  const balances = await getBalances();

  const newCash = balances.cash + cashEffect;
  const newOnline = balances.online + onlineEffect;
  const newPending = balances.pending + pendingEffect;

  const date = txDate || new Date().toISOString();

  await dbConnection.runAsync(
    `INSERT INTO transactions 
    (
      date,
      description,
      type,
      amount,
      cash_effect,
      online_effect,
      pending_effect,
      cash_balance,
      online_balance,
      pending_balance,
      debtor_id
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      date,
      description,
      type,
      amount,
      cashEffect,
      onlineEffect,
      pendingEffect,
      newCash,
      newOnline,
      newPending,
      finalDebtorId,
    ],
  );
};

export const getTransactions = async (limit = 50, offset = 0) => {
  await initDb();
  const dbConnection = await getDb();
  return await dbConnection.getAllAsync(
    `SELECT t.*, d.name AS debtor_name 
     FROM transactions t 
     LEFT JOIN debtors d ON d.id = t.debtor_id 
     ORDER BY t.id DESC 
     LIMIT ? OFFSET ?`,
    [limit, offset],
  );
};

export const getTransactionsFiltered = async ({
  limit = 50,
  offset = 0,
  kind = "all",
  startDate = null,
  endDate = null,
  searchQuery = "",
  debtorId = null,
} = {}) => {
  await initDb();
  const dbConnection = await getDb();

  const where = [];
  const params = [];

  if (kind === "cash") {
    where.push("t.cash_effect != 0");
  } else if (kind === "online") {
    where.push("t.online_effect != 0");
  } else if (kind === "pending") {
    where.push("t.pending_effect != 0");
  }

  if (debtorId && debtorId !== "all") {
    where.push("t.debtor_id = ?");
    params.push(Number(debtorId));
  }

  if (startDate) {
    where.push("t.date >= ?");
    params.push(startDate);
  }
  if (endDate) {
    where.push("t.date <= ?");
    params.push(endDate);
  }

  const q = String(searchQuery || "").trim();
  if (q) {
    where.push("(t.type LIKE ? OR t.description LIKE ? OR d.name LIKE ?)");
    const like = `%${q}%`;
    params.push(like, like, like);
  }

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  return await dbConnection.getAllAsync(
    `SELECT t.*, d.name AS debtor_name 
     FROM transactions t 
     LEFT JOIN debtors d ON d.id = t.debtor_id 
     ${whereSql} 
     ORDER BY t.id DESC 
     LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );
};

export const getTransactionsByDateRange = async (startDate, endDate) => {
  await initDb();
  const dbConnection = await getDb();
  return await dbConnection.getAllAsync(
    `SELECT t.*, d.name AS debtor_name 
     FROM transactions t 
     LEFT JOIN debtors d ON d.id = t.debtor_id 
     WHERE t.date >= ? AND t.date <= ? 
     ORDER BY t.id ASC`,
    [startDate, endDate],
  );
};

export const updateTransaction = async (
  id,
  description,
  amount,
  txDate,
  debtorId = undefined,
) => {
  await initDb();

  const dbConnection = await getDb();

  const target = await dbConnection.getFirstAsync(
    "SELECT * FROM transactions WHERE id = ?",
    [id],
  );

  if (!target) return;

  const oldAmount = target.amount;

  let newCashEffect = target.cash_effect;
  let newOnlineEffect = target.online_effect;
  let newPendingEffect = target.pending_effect;

  // Avoid division by zero
  if (oldAmount !== 0) {
    const ratio = amount / oldAmount;

    newCashEffect =
      target.cash_effect !== 0
        ? parseFloat((target.cash_effect * ratio).toFixed(2))
        : 0;

    newOnlineEffect =
      target.online_effect !== 0
        ? parseFloat((target.online_effect * ratio).toFixed(2))
        : 0;

    newPendingEffect =
      target.pending_effect !== 0
        ? parseFloat((target.pending_effect * ratio).toFixed(2))
        : 0;
  }

  const finalDebtorId = debtorId !== undefined ? debtorId : target.debtor_id;

  await dbConnection.runAsync(
    `
    UPDATE transactions 
    SET 
      description=?,
      amount=?,
      cash_effect=?,
      online_effect=?,
      pending_effect=?,
      date=?,
      debtor_id=?
    WHERE id=?
    `,
    [
      description,
      amount,
      newCashEffect,
      newOnlineEffect,
      newPendingEffect,
      txDate || target.date,
      finalDebtorId,
      id,
    ],
  );

  // Recalculate balances
  const prev = await dbConnection.getFirstAsync(
    "SELECT * FROM transactions WHERE id < ? ORDER BY id DESC LIMIT 1",
  );

  const base = prev
    ? {
        cash: prev.cash_balance,
        online: prev.online_balance,
        pending: prev.pending_balance,
      }
    : await getOpeningBalances();

  const affected = await dbConnection.getAllAsync(
    "SELECT * FROM transactions WHERE id >= ? ORDER BY id ASC",
    [id],
  );

  let running = { ...base };

  for (const t of affected) {
    const newCash = running.cash + t.cash_effect;
    const newOnline = running.online + t.online_effect;
    const newPending = running.pending + t.pending_effect;

    await dbConnection.runAsync(
      `
      UPDATE transactions
      SET cash_balance=?, online_balance=?, pending_balance=?
      WHERE id=?
      `,
      [newCash, newOnline, newPending, t.id],
    );

    running = {
      cash: newCash,
      online: newOnline,
      pending: newPending,
    };
  }
};

export const deleteTransaction = async (id) => {
  await initDb();
  const dbConnection = await getDb();

  await dbConnection.runAsync("DELETE FROM transactions WHERE id = ?", [id]);
  await recalculateAllBalances();
};

export const getAllData = async () => {
  await initDb();
  const dbConnection = await getDb();
  const transactions = await dbConnection.getAllAsync(
    "SELECT * FROM transactions ORDER BY id ASC",
  );
  const settings = await dbConnection.getAllAsync("SELECT * FROM settings");
  const debtors = await dbConnection.getAllAsync(
    "SELECT * FROM debtors ORDER BY id ASC",
  );
  return { transactions, settings, debtors };
};

export const restoreData = async (data) => {
  await initDb();
  const dbConnection = await getDb();
  await dbConnection.execAsync(
    "DELETE FROM transactions; DELETE FROM debtors; DELETE FROM settings;",
  );

  for (const s of data.settings || []) {
    await dbConnection.runAsync(
      "INSERT INTO settings (key, value) VALUES (?, ?)",
      [s.key, s.value],
    );
  }

  if (data.debtors && Array.isArray(data.debtors)) {
    for (const d of data.debtors) {
      await dbConnection.runAsync(
        "INSERT INTO debtors (id, name, phone, opening_balance, allowance_amount, allowance_frequency, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [
          d.id,
          d.name,
          d.phone || "",
          Number(d.opening_balance) || 0,
          Number(d.allowance_amount) || 0,
          d.allowance_frequency || "weekly",
          d.created_at || new Date().toISOString(),
        ],
      );
    }
  }

  for (const t of data.transactions || []) {
    await dbConnection.runAsync(
      `INSERT INTO transactions (id, date, description, type, amount, cash_effect, online_effect, pending_effect, cash_balance, online_balance, pending_balance, debtor_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        t.id,
        t.date,
        t.description,
        t.type,
        t.amount,
        t.cash_effect,
        t.online_effect,
        t.pending_effect,
        t.cash_balance,
        t.online_balance,
        t.pending_balance,
        t.debtor_id ?? null,
      ],
    );
  }

  await recalculateAllBalances();
};

export const clearAllData = async () => {
  await initDb();
  const dbConnection = await getDb();
  await dbConnection.execAsync(
    "DELETE FROM transactions; DELETE FROM debtors; DELETE FROM settings;",
  );
};
