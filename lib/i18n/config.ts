/** Languages the UI is translated into. FR is planned: add it here plus a
 * dictionary file and it lights up everywhere (settings picker included). */
export const LOCALES = ["en", "nl", "de"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "locale";

export const LOCALE_LABELS: Record<Locale, string> = {
  en: "English",
  nl: "Nederlands",
  de: "Deutsch",
};

/** BCP-47 tag for Intl date/number formatting per UI language. */
export const INTL_LOCALE: Record<Locale, string> = { en: "en-GB", nl: "nl-BE", de: "de-DE" };
export const intlLocale = (locale: string): string => INTL_LOCALE[locale as Locale] ?? "en-GB";

export function isLocale(value: string | undefined | null): value is Locale {
  return !!value && (LOCALES as readonly string[]).includes(value);
}

export const THEMES = ["system", "dark", "light"] as const;
export type Theme = (typeof THEMES)[number];
export const DEFAULT_THEME: Theme = "dark";
export const THEME_COOKIE = "theme";

export function isTheme(value: string | undefined | null): value is Theme {
  return !!value && (THEMES as readonly string[]).includes(value);
}

export const FLAIR_COOKIE = "flair";
