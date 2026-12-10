"use client";

import { useEffect } from "react";

export function ThemeInit() {
  useEffect(() => {
    try {
      let theme = localStorage.getItem("tcm_theme");
      if (!theme) {
        theme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
      }
      if (theme === "dark") {
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.classList.remove("dark");
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  return null;
}
