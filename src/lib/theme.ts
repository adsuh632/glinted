import type { Palette, ThemePref } from "./types";

/**
 * Runs before the page paints (inlined in <head>) so there's no flash of the wrong theme.
 * Reads the same localStorage key as the settings store.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var s=JSON.parse(localStorage.getItem(localStorage.getItem("glinted.space")==="demo"?"glinted.demo.settings.v1":"glinted.settings.v1")||"{}");var t=s.theme||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.dataset.theme=d?"dark":"light";r.dataset.palette="lime";}catch(e){}})();`;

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
  lime: { label: "Lime", swatch: ["#d9f26b", "#b6f0a0", "#f3ffb0", "#a8dcff"] },
};
