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
        CREATE TABLE IF NOT EXISTS transactions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          date TEXT NOT NULL,
          description TEXT NOT NULL,
          type TEXT NOT NULL,
          amount REAL NOT NULL,
          cash_effect REAL NOT NULL DEFAULT 0,
          online_effect REAL NOT NULL DEFAULT 0,
          cash_balance REAL NOT NULL,
          online_balance REAL NOT NULL
        );
      `);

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

export const getOpeningBalances = async () => {
  const cash = parseFloat((await getSetting("opening_cash")) || "0");
  const online = parseFloat((await getSetting("opening_online")) || "0");
  return { cash, online };
};

export const updateOpeningBalances = async (cash, online) => {
  await setSetting("opening_cash", Number(cash) || 0);
  await setSetting("opening_online", Number(online) || 0);
};

export const getBalances = async () => {
  await initDb();
  const dbConnection = await getDb();
  const row = await dbConnection.getFirstAsync(
    "SELECT cash_balance, online_balance FROM transactions ORDER BY id DESC LIMIT 1",
  );
  if (row) return { cash: row.cash_balance, online: row.online_balance };
  return await getOpeningBalances();
};

export const addTransaction = async (
  description,
  type,
  amount,
  cashEffect,
  onlineEffect,
  txDate,
) => {
  await initDb();

  const dbConnection = await getDb();

  const balances = await getBalances();

  const newCash = balances.cash + cashEffect;
  const newOnline = balances.online + onlineEffect;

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
      cash_balance,
      online_balance
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      date,
      description,
      type,
      amount,
      cashEffect,
      onlineEffect,
      newCash,
      newOnline,
    ],
  );
};

export const getTransactions = async (limit = 50, offset = 0) => {
  await initDb();
  const dbConnection = await getDb();
  return await dbConnection.getAllAsync(
    "SELECT * FROM transactions ORDER BY id DESC LIMIT ? OFFSET ?",
    [limit, offset],
  );
};

/**
 * kind:
 *  - "all"    => no cash/online filtering
 *  - "cash"   => cash_effect != 0
 *  - "online" => online_effect != 0
 */
export const getTransactionsFiltered = async ({
  limit = 50,
  offset = 0,
  kind = "all",
  startDate = null,
  endDate = null,
} = {}) => {
  await initDb();
  const dbConnection = await getDb();

  const where = [];
  const params = [];

  if (kind === "cash") {
    where.push("cash_effect != 0");
  } else if (kind === "online") {
    where.push("online_effect != 0");
  }

  if (startDate) {
    where.push("date >= ?");
    params.push(startDate);
  }
  if (endDate) {
    where.push("date <= ?");
    params.push(endDate);
  }

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  return await dbConnection.getAllAsync(
    `SELECT * FROM transactions ${whereSql} ORDER BY id DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );
};

export const getTransactionsByDateRange = async (startDate, endDate) => {
  await initDb();
  const dbConnection = await getDb();
  return await dbConnection.getAllAsync(
    "SELECT * FROM transactions WHERE date >= ? AND date <= ? ORDER BY id ASC",
    [startDate, endDate],
  );
};

export const updateTransaction = async (id, description, amount, txDate) => {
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
  }

  await dbConnection.runAsync(
    `
    UPDATE transactions 
    SET 
      description=?,
      amount=?,
      cash_effect=?,
      online_effect=?,
      date=?
    WHERE id=?
    `,
    [
      description,
      amount,
      newCashEffect,
      newOnlineEffect,
      txDate || target.date,
      id,
    ],
  );

  // Recalculate balances
  const prev = await dbConnection.getFirstAsync(
    "SELECT * FROM transactions WHERE id < ? ORDER BY id DESC LIMIT 1",
    [id],
  );

  const base = prev
    ? {
        cash: prev.cash_balance,
        online: prev.online_balance,
      }
    : {
        cash: parseFloat((await getSetting("opening_cash")) || "0"),
        online: parseFloat((await getSetting("opening_online")) || "0"),
      };

  const affected = await dbConnection.getAllAsync(
    "SELECT * FROM transactions WHERE id >= ? ORDER BY id ASC",
    [id],
  );

  let running = { ...base };

  for (const t of affected) {
    const newCash = running.cash + t.cash_effect;
    const newOnline = running.online + t.online_effect;

    await dbConnection.runAsync(
      `
      UPDATE transactions
      SET cash_balance=?, online_balance=?
      WHERE id=?
      `,
      [newCash, newOnline, t.id],
    );

    running = {
      cash: newCash,
      online: newOnline,
    };
  }
};

export const deleteTransaction = async (id) => {
  await initDb();
  const dbConnection = await getDb();
  const target = await dbConnection.getFirstAsync(
    "SELECT * FROM transactions WHERE id = ?",
    [id],
  );
  if (!target) return;
  const after = await dbConnection.getAllAsync(
    "SELECT * FROM transactions WHERE id > ? ORDER BY id ASC",
    [id],
  );
  await dbConnection.runAsync("DELETE FROM transactions WHERE id = ?", [id]);
  if (after.length === 0) return;

  let prev = await getBalances();
  for (const t of after) {
    const newCash = prev.cash + t.cash_effect;
    const newOnline = prev.online + t.online_effect;
    await dbConnection.runAsync(
      "UPDATE transactions SET cash_balance=?, online_balance=? WHERE id=?",
      [newCash, newOnline, t.id],
    );
    prev = { cash: newCash, online: newOnline };
  }
};

export const getAllData = async () => {
  await initDb();
  const dbConnection = await getDb();
  const transactions = await dbConnection.getAllAsync(
    "SELECT * FROM transactions ORDER BY id ASC",
  );
  const settings = await dbConnection.getAllAsync("SELECT * FROM settings");
  return { transactions, settings };
};

export const restoreData = async (data) => {
  await initDb();
  const dbConnection = await getDb();
  await dbConnection.execAsync(
    "DELETE FROM transactions; DELETE FROM settings;",
  );
  for (const s of data.settings) {
    await dbConnection.runAsync(
      "INSERT INTO settings (key, value) VALUES (?, ?)",
      [s.key, s.value],
    );
  }
  for (const t of data.transactions) {
    await dbConnection.runAsync(
      `INSERT INTO transactions (id, date, description, type, amount, cash_effect, online_effect, cash_balance, online_balance)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        t.id,
        t.date,
        t.description,
        t.type,
        t.amount,
        t.cash_effect,
        t.online_effect,
        t.cash_balance,
        t.online_balance,
      ],
    );
  }
};
