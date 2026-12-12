import type { Palette, ThemePref } from "./types";

/**
 * Runs before the page paints (inlined in <head>) so there's no flash of the wrong theme.
 * Reads the same localStorage key as the settings store.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var s=JSON.parse(localStorage.getItem("glinted.settings.v1")||"{}");var t=s.theme||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.dataset.theme=d?"dark":"light";r.dataset.palette=s.palette||"iris";}catch(e){}})();`;

export function resolveTheme(pref: ThemePref): "light" | "dark" {
  if (pref !== "system") return pref;
  return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function applyTheme(pref: ThemePref, palette: Palette) {
  const r = document.documentElement;
  r.dataset.theme = resolveTheme(pref);
  r.dataset.palette = palette;
}

export const PALETTE_INFO: Record<Palette, { label: string; swatch: string[] }> = {
  iris: { label: "Iris", swatch: ["#a9b8ff", "#d6bcff", "#ffc8e4", "#bfe6ff"] },
  sorbet: { label: "Sorbet", swatch: ["#ffb8c6", "#ffd3b0", "#f7a8d0", "#c9ecc0"] },
  lime: { label: "Lime", swatch: ["#d9f26b", "#b6f0a0", "#f3ffb0", "#a8dcff"] },
};
