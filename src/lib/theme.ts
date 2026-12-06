export type Theme = "light" | "dark" | "system";
export const THEME_KEY = "theme";

// Runs before the page paints, so a dark theme does not flash white.
export const themeInitScript = `(function(){try{var t=localStorage.getItem("${THEME_KEY}")||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);}catch(e){}})();`;

// Also before paint: sets <html lang> from the saved language (store key
// "lang", JSON), so a screen reader reads Hungarian pages in Hungarian from
// the first word. HtmlLang keeps it in step after that.
export const langInitScript = `(function(){try{var l=JSON.parse(localStorage.getItem("lang")||"null")||(/^hu/i.test(navigator.language)?"hu":null);if(l==="hu")document.documentElement.lang="hu";}catch(e){}})();`;

export function applyTheme(theme: Theme) {
  localStorage.setItem(THEME_KEY, theme);
  const dark =
    theme === "dark" ||
    (theme === "system" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}
