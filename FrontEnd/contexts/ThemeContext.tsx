"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

export type ThemePref = "light" | "dark" | "system";
const KEY = "cf-theme";

/** Inline script run in <head> so the right theme is set before paint. */
export const THEME_BOOT_SCRIPT = `(function(){try{var p=localStorage.getItem('${KEY}')||'light';var d=p==='dark'||(p==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=d?'dark':'light';}catch(e){}})();`;

interface ThemeValue {
  pref: ThemePref;
  resolved: "light" | "dark";
  setPref: (p: ThemePref) => void;
}

const ThemeContext = createContext<ThemeValue>({ pref: "light", resolved: "light", setPref: () => {} });

function resolve(pref: ThemePref): "light" | "dark" {
  if (pref === "system") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return pref;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Nothing this provider renders depends on the theme, so reading
  // localStorage during the first client render can't cause a hydration mismatch.
  const [pref, setPrefState] = useState<ThemePref>(() =>
    typeof window === "undefined" ? "light" : ((localStorage.getItem(KEY) as ThemePref | null) ?? "light"),
  );
  const [resolved, setResolved] = useState<"light" | "dark">(() =>
    typeof window === "undefined" ? "light" : resolve(pref),
  );

  useEffect(() => {
    // Transitions off for the frame the theme changes, so every colour lands at once.
    const root = document.documentElement;
    if (root.dataset.theme === resolved) return;
    root.classList.add("theme-changing");
    root.dataset.theme = resolved;
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("theme-changing")));
  }, [resolved]);

  useEffect(() => {
    if (pref !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => setResolved(resolve("system"));
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [pref]);

  const setPref = useCallback((p: ThemePref) => {
    localStorage.setItem(KEY, p);
    setPrefState(p);
    setResolved(resolve(p));
  }, []);

  return <ThemeContext.Provider value={{ pref, resolved, setPref }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
