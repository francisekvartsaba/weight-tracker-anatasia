import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Entry, Measurement, Profile, kgToLb, cmToIn, newId, todayISO, sortEntries } from './logic';
import { Dict, Lang, LangSetting, dictFor, resolveLang, setCurrentLang } from './i18n';
import type { Backup } from './backup';

export interface Settings {
  unitWeight: 'kg' | 'lb';
  unitHeight: 'cm' | 'ft';
  firstDayOfWeek: 'mon' | 'sun';
  remindersOn: boolean;
  reminderTime: string; // HH:MM
  reminderDays: number[]; // 7 флагов, Пн..Вс
  pinEnabled: boolean;
  pin: string;
  showTrendLine: boolean;
  showFluctBand: boolean;
  showPlateau: boolean;
  // фон
  bgMode: 'preset' | 'custom';
  bgIndex: number;
  customBgUri: string | null;
  bgOpacity: number; // 1 = без затемнения
  language: LangSetting; // 'auto' = язык телефона
  showCaloriesHome: boolean; // рекомендуемые калории на главном экране
  aiWanted: boolean; // уже нажимали «Хочу» у ИИ-рекомендаций
  aiWantPending: string | null; // язык голоса, который не ушёл (нет сети) — отправим при следующем запуске
  // учёт менструального цикла
  cycleEnabled: boolean;
  cyclePrompted: boolean; // уже спрашивали «учитывать цикл?» — больше не предлагаем
  cycleStarts: string[]; // даты начала менструаций (YYYY-MM-DD)
  cycleLength: number; // длина цикла, если отмечено меньше двух начал
  periodLength: number; // длительность менструации
  privacyAccepted: boolean; // пользователь принял политику конфиденциальности при первом запуске
}

export interface Photos { before: string | null; after: string | null }

export interface Data {
  profile: Profile | null;
  entries: Entry[];
  measurements: Measurement[];
  settings: Settings;
  photos: Photos;
}

export const defaultSettings = (): Settings => ({
  unitWeight: 'kg', unitHeight: 'cm', firstDayOfWeek: 'mon', remindersOn: false, reminderTime: '09:00',
  reminderDays: [1, 1, 1, 1, 1, 1, 1], pinEnabled: false, pin: '', showTrendLine: true, showFluctBand: true, showPlateau: true,
  bgMode: 'preset', bgIndex: 0, customBgUri: null, bgOpacity: 1, language: 'auto', showCaloriesHome: false, aiWanted: false, aiWantPending: null,
  cycleEnabled: false, cyclePrompted: false, cycleStarts: [], cycleLength: 28, periodLength: 5, privacyAccepted: false,
});

const emptyData = (): Data => ({ profile: null, entries: [], measurements: [], settings: defaultSettings(), photos: { before: null, after: null } });

const STORE_KEY = 'plavno_weight_v1';

interface Ctx extends Data {
  loaded: boolean;
  lang: Lang;
  setProfile: (p: Profile) => void;
  updateProfile: (patch: Partial<Profile>) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  setPhotos: (patch: Partial<Photos>) => void;
  /** Записать вес за сегодня (заменяет запись за этот день). */
  addTodayEntry: (weightKg: number, extra?: { calories?: number; steps?: number }) => void;
  editEntry: (id: string, weightKg: number) => void;
  deleteEntry: (id: string) => void;
  replaceEntries: (entries: Entry[]) => void;
  addTodayMeasurement: (m: Omit<Measurement, 'id' | 'date'>) => void;
  resetAll: () => Promise<void>;
  /** Восстановить резервную копию: заменяет профиль, записи, замеры и настройки (PIN, своё фото фона и фото «до/после» остаются). */
  restoreBackup: (b: Backup) => void;
}

const StoreCtx = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<Data>(emptyData);
  const [loaded, setLoaded] = useState(false);
  const skipSave = useRef(true);
  // Держим язык для tr() (чистые функции) в синхроне с настройками — до рендера детей
  const lang = resolveLang(data.settings.language);
  setCurrentLang(lang);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORE_KEY);
        if (raw) {
          const d = JSON.parse(raw);
          setData({
            profile: d.profile || null,
            entries: d.entries || [],
            measurements: d.measurements || [],
            settings: { ...defaultSettings(), ...(d.settings || {}) },
            photos: { before: null, after: null, ...(d.photos || {}) },
          });
        }
      } catch {}
      setLoaded(true);
    })();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    if (skipSave.current) { skipSave.current = false; return; }
    AsyncStorage.setItem(STORE_KEY, JSON.stringify(data)).catch(() => {});
  }, [data, loaded]);

  const setProfile = useCallback((p: Profile) => setData((d) => ({ ...d, profile: p })), []);
  const updateProfile = useCallback((patch: Partial<Profile>) => setData((d) => (d.profile ? { ...d, profile: { ...d.profile, ...patch } } : d)), []);
  const updateSettings = useCallback((patch: Partial<Settings>) => setData((d) => ({ ...d, settings: { ...d.settings, ...patch } })), []);
  const setPhotos = useCallback((patch: Partial<Photos>) => setData((d) => ({ ...d, photos: { ...d.photos, ...patch } })), []);

  const addTodayEntry = useCallback((weightKg: number, extra?: { calories?: number; steps?: number }) => {
    setData((d) => {
      const iso = todayISO();
      const entries = d.entries.filter((e) => e.date !== iso);
      const entry: Entry = { id: newId('e'), date: iso, weight: Math.round(weightKg * 10) / 10 };
      if (extra?.calories) entry.calories = Math.round(extra.calories);
      if (extra?.steps) entry.steps = Math.round(extra.steps);
      entries.push(entry);
      let profile = d.profile;
      // Первое взвешивание становится точкой старта (если в онбординге вес не указали)
      if (profile && profile.startWeight == null) {
        profile = { ...profile, startWeight: entry.weight, startDate: iso };
        if (profile.goalType === 'maintain' && profile.goalWeight == null) profile.goalWeight = entry.weight;
      }
      return { ...d, entries, profile };
    });
  }, []);

  const editEntry = useCallback((id: string, weightKg: number) =>
    setData((d) => ({ ...d, entries: d.entries.map((e) => (e.id === id ? { ...e, weight: Math.round(weightKg * 10) / 10 } : e)) })), []);
  const deleteEntry = useCallback((id: string) => setData((d) => ({ ...d, entries: d.entries.filter((e) => e.id !== id) })), []);
  const replaceEntries = useCallback((entries: Entry[]) =>
    setData((d) => {
      const s = sortEntries(entries);
      const profile = d.profile && s.length ? { ...d.profile, startWeight: s[0].weight, startDate: s[0].date } : d.profile;
      return { ...d, entries: s, profile };
    }), []);

  const addTodayMeasurement = useCallback((m: Omit<Measurement, 'id' | 'date'>) =>
    setData((d) => {
      const iso = todayISO();
      return { ...d, measurements: [...d.measurements.filter((x) => x.date !== iso), { id: newId('m'), date: iso, ...m }] };
    }), []);

  const restoreBackup = useCallback((b: Backup) =>
    setData((d) => {
      const entries = sortEntries(b.entries);
      let profile = b.profile;
      if (profile && profile.startWeight == null && entries.length) profile = { ...profile, startWeight: entries[0].weight, startDate: entries[0].date };
      const keep = { pin: d.settings.pin, pinEnabled: d.settings.pinEnabled, customBgUri: d.settings.customBgUri, aiWantPending: d.settings.aiWantPending, privacyAccepted: d.settings.privacyAccepted };
      const bgMode = d.settings.bgMode === 'custom' && d.settings.customBgUri ? 'custom' as const : (b.settings.bgMode ?? 'preset');
      return { ...d, profile, entries, measurements: b.measurements, settings: { ...defaultSettings(), ...b.settings, ...keep, bgMode } };
    }), []);

  const resetAll = useCallback(async () => {
    await AsyncStorage.removeItem(STORE_KEY).catch(() => {});
    skipSave.current = true;
    setData(emptyData());
  }, []);

  const value = useMemo<Ctx>(() => ({
    ...data, loaded, lang, setProfile, updateProfile, updateSettings, setPhotos, addTodayEntry, editEntry, deleteEntry, replaceEntries, addTodayMeasurement, resetAll, restoreBackup,
  }), [data, loaded, lang, setProfile, updateProfile, updateSettings, setPhotos, addTodayEntry, editEntry, deleteEntry, replaceEntries, addTodayMeasurement, resetAll, restoreBackup]);

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const c = useContext(StoreCtx);
  if (!c) throw new Error('useStore outside provider');
  return c;
}

/** Строки интерфейса на выбранном языке. */
export function useT(): Dict {
  return dictFor(useStore().lang);
}

/** Форматтеры с учётом выбранных единиц. */
export function useFmt() {
  const { settings, lang } = useStore();
  return useMemo(() => {
    const t = dictFor(lang);
    const u = settings.unitWeight;
    const unit = u === 'kg' ? t.kg : t.lb;
    const conv = (kg: number) => (u === 'kg' ? kg : kgToLb(kg));
    return {
      unit,
      w: (kg: number | null | undefined) => (kg == null || isNaN(kg) ? '—' : conv(kg).toFixed(1) + ' ' + unit),
      wNum: (kg: number | null | undefined) => (kg == null || isNaN(kg) ? '—' : conv(kg).toFixed(1)),
      wSigned: (kg: number | null | undefined) => {
        if (kg == null || isNaN(kg)) return '—';
        const v = conv(kg);
        return (v > 0 ? '+' : '') + v.toFixed(1) + ' ' + unit;
      },
      toKg: (v: number) => (u === 'kg' ? v : v / 2.20462),
      h: (cm: number | null | undefined) => {
        if (!cm) return '—';
        if (settings.unitHeight === 'cm') return Math.round(cm) + ' ' + t.cm;
        const tin = cmToIn(cm); const ft = Math.floor(tin / 12); const inch = Math.round(tin % 12);
        return ft + "'" + inch + '"';
      },
    };
  }, [settings.unitWeight, settings.unitHeight, lang]);
}
