// A locale as the switcher offers it.
export interface LocaleOption {
  value: string;
  // ISO 3166-1 alpha-2 region whose flag stands for the locale. For "system", the
  // region of the locale the browser resolves to.
  flag: string;
  // Name of a concrete locale; null for "system", which the caller translates.
  name: string | null;
}
