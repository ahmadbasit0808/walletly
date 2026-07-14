import React, { createContext, useContext, useState, useEffect } from "react";
import { getSetting, setSetting } from "../db/database";

export const THEMES = {
  dark: {
    bg: "#0f0f1a",
    card: "#1a1a2e",
    cardAlt: "#1e1e35",
    border: "#2a2a4a",
    text: "#ffffff",
    textSecondary: "#bbbbbb",
    textMuted: "#999999",
    tabBar: "#1a1a2e",
    header: "#1a1a2e",
    input: "#0f0f1a",
    placeholder: "#555555",
  },
  light: {
    bg: "#f2f2f7",
    card: "#ffffff",
    cardAlt: "#f8f8ff",
    border: "#e0e0e0",
    text: "#000000",
    textSecondary: "#555555",
    textMuted: "#999999",
    tabBar: "#ffffff",
    header: "#ffffff",
    input: "#f2f2f7",
    placeholder: "#aaaaaa",
  },
};

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    getSetting("theme").then((val) => {
      if (val !== null) setIsDark(val === "dark");
    });
  }, []);

  const toggleTheme = async () => {
    const next = !isDark;
    setIsDark(next);
    await setSetting("theme", next ? "dark" : "light");
  };

  return (
    <ThemeContext.Provider
      value={{
        isDark,
        theme: isDark ? THEMES.dark : THEMES.light,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
