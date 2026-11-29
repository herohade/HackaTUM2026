/**
 * The app's languages: German when the phone is set to German, English
 * otherwise, unless the person picks one on their profile (Profile → Language).
 *
 * No native module on purpose (the app must keep working in Expo Go and in the
 * APK already built): the phone's language comes from Intl, which Hermes has.
 *
 * - `t('key', { name })` anywhere (reads the language at call time);
 * - `useT()` in components, so they re-render when the language changes;
 * - `dateFormat()` / `numberFormat()` for dates and numbers in the active locale.
 *
 * Add a string: put it in en.ts (the source of truth), then in de.ts; typecheck
 * fails until both have it. See en.ts for placeholders and plurals.
 */
import '@/lib/session-storage';

import { useSyncExternalStore } from 'react';

import type { Sport } from '@/features/courts/osm';

import { de } from './de';
import { en, type Key, type Plural } from './en';

export type { Key } from './en';

export type Lang = 'en' | 'de';
/** What the person picked on their profile; 'system' follows the phone. */
export type LangSetting = 'system' | Lang;
export type Params = Record<string, string | number>;
export type T = (key: Key, params?: Params) => string;

const DICTS: Record<Lang, Record<Key, string | Plural>> = { en, de };
const STORAGE_KEY = 'munich-sports.language';

/** The phone's language, read once: German if it's any German locale, English for everything else. */
function phoneLang(): Lang {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase().startsWith('de') ? 'de' : 'en';
  } catch {
    return 'en';
  }
}

function loadSetting(): LangSetting {
  try {
    const saved = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'de') return saved;
  } catch (e) {
    console.warn('Language setting unreadable; following the phone:', e);
  }
  return 'system';
}

const system = phoneLang();
let setting = loadSetting();
let lang: Lang = setting === 'system' ? system : setting;
const listeners = new Set<() => void>();

/** The language the app speaks right now. */
export function currentLang(): Lang {
  return lang;
}

/** The BCP 47 locale for Intl: 24-hour clock in both. */
export function locale(l: Lang = lang): string {
  return l === 'de' ? 'de-DE' : 'en-GB';
}

export function setLanguageSetting(next: LangSetting) {
  setting = next;
  lang = next === 'system' ? system : next;
  try {
    if (next === 'system') globalThis.localStorage?.removeItem(STORAGE_KEY);
    else globalThis.localStorage?.setItem(STORAGE_KEY, next);
  } catch (e) {
    console.warn('Language setting not saved; it applies until the app restarts:', e);
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function pick(entry: string | Plural, params: Params | undefined): string {
  if (typeof entry === 'string') return entry;
  const count = Number(params?.count ?? 0);
  if (count === 0 && entry.zero !== undefined) return entry.zero;
  // English and German both have just "one" and "other".
  return count === 1 ? entry.one : entry.other;
}

function translate(l: Lang, key: Key, params?: Params): string {
  const text = pick(DICTS[l][key], params);
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => {
    const value = params[name];
    if (value === undefined) return whole;
    return typeof value === 'number' ? numberFormat(undefined, l).format(value) : value;
  });
}

const translators: Record<Lang, T> = {
  en: (key, params) => translate('en', key, params),
  de: (key, params) => translate('de', key, params),
};

/** Translate in the current language. In components prefer `useT()`, which re-renders on a switch. */
export const t: T = (key, params) => translate(lang, key, params);

/** The language, re-rendering the component when it changes. */
export function useLang(): Lang {
  return useSyncExternalStore(subscribe, currentLang, currentLang);
}

/** `t` for components: a new function per language, so memoised values and effects update too. */
export function useT(): T {
  return translators[useLang()];
}

const getSetting = () => setting;
/** What the person picked: 'system', 'de' or 'en'. */
export function useLanguageSetting(): LangSetting {
  return useSyncExternalStore(subscribe, getSetting, getSetting);
}

const dateFormats = new Map<string, Intl.DateTimeFormat>();
/** A cached Intl.DateTimeFormat for the current (or given) language. */
export function dateFormat(options: Intl.DateTimeFormatOptions, l: Lang = lang): Intl.DateTimeFormat {
  const key = `${l}|${JSON.stringify(options)}`;
  let f = dateFormats.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(locale(l), options);
    dateFormats.set(key, f);
  }
  return f;
}

const numberFormats = new Map<string, Intl.NumberFormat>();
/** A cached Intl.NumberFormat for the current (or given) language. */
export function numberFormat(options?: Intl.NumberFormatOptions, l: Lang = lang): Intl.NumberFormat {
  const key = `${l}|${JSON.stringify(options ?? {})}`;
  let f = numberFormats.get(key);
  if (!f) {
    f = new Intl.NumberFormat(locale(l), options);
    numberFormats.set(key, f);
  }
  return f;
}

/** "a, b and c" / "a, b und c". */
export function listJoin(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return t('list.and', { rest: items.slice(0, -1).join(', '), last: items[items.length - 1] });
}

/** A sport's name ("Table tennis" / "Tischtennis"). */
export function sportLabel(sport: Sport): string {
  return t(`sport.${sport}`);
}

/** A label inside a sentence: lower case in English ("best of 3"), as is in German (nouns keep their capital). */
export function inSentence(label: string): string {
  return lang === 'de' ? label : label.toLocaleLowerCase('en-GB');
}

/** The sport's name inside a sentence: "playing table tennis" / "spielt Tischtennis". */
export function sportInSentence(sport: Sport): string {
  return inSentence(sportLabel(sport));
}

/** "3 tables" / "3 Platten": that many pitches of this sport. */
export function sportUnits(sport: Sport, count: number): string {
  return t('unit.amount', { count, unit: t(`unit.${sport}`, { count }) });
}

/** "tables (number unknown)", for a playground that only says it has table tennis. */
export function sportUnitsUnknown(sport: Sport): string {
  return t('unit.unknown', { unit: t(`unit.${sport}`, { count: 2 }) });
}

/** The sport's name in every language, so search finds "Tischtennis" in English too. */
export function sportNames(sport: Sport): string[] {
  return [translators.en(`sport.${sport}`), translators.de(`sport.${sport}`)];
}
