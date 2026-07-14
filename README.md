# Walletly — Finance Tracker (Expo + React Native)

Walletly is a simple finance tracker built with **Expo (React Native)**. It stores your data locally using **SQLite** (via `expo-sqlite`), supports basic transaction management, and includes backup/restore.

## Screenshots

|                   Dashboard                    |                Add Transaction                 |               Edit Transactions                |
| :--------------------------------------------: | :--------------------------------------------: | :--------------------------------------------: |
| <img src="docs/1784048127691.jpg" width="220"> | <img src="docs/1784048716730.jpg" width="220"> | <img src="docs/1784048215356.jpg" width="220"> |

|                    History                     |                    Summary                     |                    Settings                    |
| :--------------------------------------------: | :--------------------------------------------: | :--------------------------------------------: |
| <img src="docs/1784048174523.jpg" width="220"> | <img src="docs/1784048185368.jpg" width="220"> | <img src="docs/1784048194932.jpg" width="220"> |

|                  Data Backup                   |
| :--------------------------------------------: |
| <img src="docs/1784048204249.jpg" width="220"> |

## Features

- **Dashboard**: quick view of your cash and online balances + recent transactions
- **Add Transaction**: record expenses, income, and transfers (Cash ↔ Online)
- **History**: filter transactions by type and date range, with infinite scrolling
- **Summary**: weekly/monthly overview + breakdown by category
- **Settings**:
  - Toggle **light/dark** theme
  - **Edit Opening Balances**
  - **Export backup** to JSON (share)
  - **Restore backup** from a JSON file (replaces all local data)
- **Over-the-air updates** (Expo Updates) in production builds

## Tech Stack

- Expo SDK ~57
- React 19
- React Navigation (tabs + native stack)
- `expo-sqlite` (local persistent storage)
- `expo-updates` (OTA update checks)
- `@react-native-community/datetimepicker`

## Project Structure

- `App.js` — app entry, navigation, DB init, and setup gate
- `src/context/ThemeContext.js` — theme + persistence in SQLite
- `src/db/database.js` — SQLite schema + CRUD for transactions/settings
- `src/screens/*` — UI screens
- `src/hooks/useOTAUpdate.js` — OTA update checking logic

## Data Model (Local SQLite)

Walletly uses two tables:

- **settings**
  - `key` (TEXT PRIMARY KEY)
  - `value` (TEXT)
- **transactions**
  - `id` (INTEGER PRIMARY KEY AUTOINCREMENT)
  - `date` (TEXT)
  - `description` (TEXT)
  - `type` (TEXT)
  - `amount` (REAL)
  - `cash_effect` (REAL)
  - `online_effect` (REAL)
  - `cash_balance` (REAL)
  - `online_balance` (REAL)

Balances are recalculated when editing or deleting transactions.

## Getting Started

### Prerequisites

- Node.js
- Expo CLI (or use `npx expo ...`)

### Install

```bash
npm install
```

### Run

```bash
npm start
```

Then use:

- **Android**: `a`
- **iOS**: `i`
- **Web**: `w`

## Build & Release (EAS)

The project is configured for EAS.

```bash
eas build -p android
```

## Backup & Restore

- **Export Backup** (Settings):
  - Creates `finance_backup_<YYYY-MM-DD>.json` in the app cache
  - Shares it using the system share sheet
- **Restore Backup** (Settings):
  - Lets you pick a JSON file
  - Validates that `transactions` and `settings` exist
  - Replaces all current local data

## Scripts

- `npm start` — start Expo
- `npm run android` — start for Android
- `npm run ios` — start for iOS
- `npm run web` — start for web
