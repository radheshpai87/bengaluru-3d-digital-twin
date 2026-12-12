/** The languages of the app. Not in i18n.ts: the server reads these too, and from a browser-only file it would get a reference instead of the values. */
export const LANGS = { en: "English", kn: "ಕನ್ನಡ", ml: "മലയാളം" } as const;
export type Lang = keyof typeof LANGS;
export const LANG_KEY = "naksha-lang";
