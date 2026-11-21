// Резервная копия и импорт. Всё происходит на устройстве: файл создаётся локально и уходит туда,
// куда его отправит сам пользователь; при восстановлении файл читается локально.
// В копию входят профиль, цели, записи веса, замеры, данные цикла и настройки.
// Не входят: PIN-код (безопасность) и фото (это отдельные файлы на устройстве).
import { Platform } from 'react-native';
import * as Sharing from 'expo-sharing';
import Constants from 'expo-constants';
import { File, Paths } from 'expo-file-system';
import { Entry, Measurement, Profile, newId, sortEntries, todayISO } from './logic';
import type { Data, Settings } from './store';

export const BACKUP_FORMAT = 'anatasia-weight-backup';
export const BACKUP_VERSION = 1;

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: number;
  appVersion: string;
  exportedAt: string;
  profile: Profile | null;
  entries: Entry[];
  measurements: Measurement[];
  settings: Partial<Settings>;
}

// Настройки, которые не переносим: PIN, своё фото фона и служебные поля
const SKIP_SETTINGS: (keyof Settings)[] = ['pin', 'pinEnabled', 'customBgUri', 'aiWantPending', 'privacyAccepted'];

export function buildBackup(d: Data): Backup {
  const settings: Partial<Settings> = { ...d.settings };
  SKIP_SETTINGS.forEach((k) => delete settings[k]);
  if (settings.bgMode === 'custom') settings.bgMode = 'preset';
  return {
    format: BACKUP_FORMAT, version: BACKUP_VERSION,
    appVersion: Constants.expoConfig?.version ?? '',
    exportedAt: new Date().toISOString(),
    profile: d.profile, entries: d.entries, measurements: d.measurements, settings,
  };
}

/** Записать файл в кэш и открыть «Поделиться» (на вебе — скачать). */
async function shareFile(name: string, text: string, mime: string, uti: string, title: string): Promise<'shared' | 'downloaded' | 'unavailable'> {
  if (Platform.OS === 'web') {
    const blob = new Blob([text], { type: `${mime};charset=utf-8;` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
    return 'downloaded';
  }
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  await file.write(text);
  if (!(await Sharing.isAvailableAsync())) return 'unavailable';
  await Sharing.shareAsync(file.uri, { mimeType: mime, UTI: uti, dialogTitle: title });
  return 'shared';
}

export function exportBackup(d: Data, title: string) {
  const name = `anatasia-weight-backup-${todayISO()}.json`;
  return shareFile(name, JSON.stringify(buildBackup(d), null, 1), 'application/json', 'public.json', title);
}

/** Открыть системный выбор файла и прочитать его как текст. null — пользователь передумал. */
export async function pickTextFile(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,.csv,.txt,application/json,text/csv,text/plain';
      input.onchange = () => {
        const f = input.files?.[0];
        if (!f) return resolve(null);
        const r = new FileReader();
        r.onload = () => resolve(String(r.result ?? ''));
        r.onerror = () => resolve(null);
        r.readAsText(f);
      };
      input.click();
    });
  }
  // Не ограничиваем типы: файлы из мессенджеров и облаков часто приходят без правильного MIME
  const res = await File.pickFileAsync({ mimeTypes: ['*/*'] });
  if (res.canceled || !res.result) return null;
  return await res.result.text();
}

// ---------- разбор ----------

const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const validDate = (s: string) => {
  if (!ISO.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d && y >= 1900 && s <= todayISO();
};
const numIn = (v: unknown, min: number, max: number) => typeof v === 'number' && isFinite(v) && v >= min && v <= max;

function cleanEntries(list: unknown): Entry[] {
  if (!Array.isArray(list)) return [];
  const byDate = new Map<string, Entry>();
  list.forEach((e) => {
    if (!isObj(e) || typeof e.date !== 'string' || !validDate(e.date) || !numIn(e.weight, 20, 400)) return;
    const out: Entry = { id: typeof e.id === 'string' ? e.id : newId('e'), date: e.date, weight: Math.round(e.weight * 10) / 10 };
    if (numIn(e.calories, 1, 20000)) out.calories = Math.round(e.calories);
    if (numIn(e.steps, 1, 200000)) out.steps = Math.round(e.steps);
    byDate.set(out.date, out);
  });
  return sortEntries([...byDate.values()]);
}

function cleanMeasurements(list: unknown): Measurement[] {
  if (!Array.isArray(list)) return [];
  const res: Measurement[] = [];
  list.forEach((m) => {
    if (!isObj(m) || typeof m.date !== 'string' || !validDate(m.date)) return;
    const out: Measurement = { id: typeof m.id === 'string' ? m.id : newId('m'), date: m.date };
    (['waist', 'chest', 'hip'] as const).forEach((k) => { if (numIn(m[k], 20, 300)) out[k] = m[k]; });
    if (out.waist || out.chest || out.hip) res.push(out);
  });
  return res;
}

function cleanProfile(p: unknown): Profile | null {
  if (!isObj(p)) return null;
  if (p.gender !== 'f' && p.gender !== 'm') return null;
  if (!['lose', 'gain', 'maintain'].includes(p.goalType)) return null;
  if (typeof p.birthDate !== 'string' || !validDate(p.birthDate)) return null;
  const activity = ['sedentary', 'light', 'moderate', 'active'].includes(p.activity) ? p.activity : 'light';
  const startDate = typeof p.startDate === 'string' && validDate(p.startDate) ? p.startDate : null;
  return {
    name: typeof p.name === 'string' ? p.name.slice(0, 60) : '',
    gender: p.gender, birthDate: p.birthDate,
    height: numIn(p.height, 80, 260) ? p.height : null,
    goalType: p.goalType,
    goalWeight: numIn(p.goalWeight, 20, 400) ? p.goalWeight : null,
    pace: numIn(p.pace, 0.05, 2) ? p.pace : null,
    activity,
    startWeight: numIn(p.startWeight, 20, 400) ? p.startWeight : null,
    startDate,
  };
}

function cleanSettings(s: unknown): Partial<Settings> {
  if (!isObj(s)) return {};
  const out: Partial<Settings> = {};
  const pick = <K extends keyof Settings>(k: K, ok: (v: any) => boolean) => { if (k in s && ok(s[k])) (out as any)[k] = s[k]; };
  pick('unitWeight', (v) => v === 'kg' || v === 'lb');
  pick('unitHeight', (v) => v === 'cm' || v === 'ft');
  pick('firstDayOfWeek', (v) => v === 'mon' || v === 'sun');
  pick('remindersOn', (v) => typeof v === 'boolean');
  pick('reminderTime', (v) => typeof v === 'string' && /^\d{2}:\d{2}$/.test(v));
  pick('reminderDays', (v) => Array.isArray(v) && v.length === 7 && v.every((x: unknown) => x === 0 || x === 1));
  (['showTrendLine', 'showFluctBand', 'showPlateau', 'showCaloriesHome', 'aiWanted', 'cycleEnabled', 'cyclePrompted'] as const)
    .forEach((k) => pick(k, (v) => typeof v === 'boolean'));
  pick('bgIndex', (v) => Number.isInteger(v) && v >= 0 && v < 20);
  pick('bgOpacity', (v) => numIn(v, 0.2, 1));
  pick('language', (v) => ['auto', 'ru', 'en', 'zh'].includes(v));
  pick('cycleStarts', (v) => Array.isArray(v) && v.every((x: unknown) => typeof x === 'string' && validDate(x)));
  pick('cycleLength', (v) => Number.isInteger(v) && v >= 21 && v <= 45);
  pick('periodLength', (v) => Number.isInteger(v) && v >= 2 && v <= 10);
  return out;
}

// CSV: наш экспорт («Дата;Вес (кг);Калории;Шаги») и похожие таблицы: разделитель ; , или табуляция,
// даты 2026-11-21 / 21.11.2026 / 21/11/2026, дробная часть через точку или запятую.
function parseCsvDate(raw: string): string | null {
  const s = raw.trim().replace(/^"|"$/g, '');
  let y: number, m: number, d: number;
  let mm = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (mm) { y = +mm[1]; m = +mm[2]; d = +mm[3]; }
  else if ((mm = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})/))) { d = +mm[1]; m = +mm[2]; y = +mm[3]; }
  else return null;
  const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return validDate(iso) ? iso : null;
}
const parseNum = (raw: string | undefined) => {
  if (!raw) return NaN;
  const s = raw.trim().replace(/^"|"$/g, '').replace(/\s/g, '').replace(',', '.');
  return s ? Number(s) : NaN;
};

export function parseCsv(text: string): Entry[] {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return [];
  const sep = lines[0].includes(';') ? ';' : lines[0].includes('\t') ? '\t' : ',';
  const head = lines[0].toLowerCase();
  const isLb = /\blb|lbs|фунт/.test(head) && !/\bkg|кг/.test(head);
  const raw: Entry[] = [];
  lines.forEach((line) => {
    const cells = line.split(sep);
    const date = parseCsvDate(cells[0] ?? '');
    if (!date) return; // заголовок или мусор
    let w = parseNum(cells[1]);
    if (isLb) w = w * 0.45359237;
    const e: any = { date, weight: w };
    const cal = parseNum(cells[2]); if (isFinite(cal)) e.calories = cal;
    const st = parseNum(cells[3]); if (isFinite(st)) e.steps = st;
    raw.push(e);
  });
  return cleanEntries(raw);
}

export type ParsedImport =
  | { kind: 'backup'; backup: Backup }
  | { kind: 'csv'; entries: Entry[] }
  | { kind: 'invalid' };

export function parseImport(text: string): ParsedImport {
  const s = text.replace(/^﻿/, '').trim();
  if (s.startsWith('{')) {
    try {
      const j = JSON.parse(s);
      if (!isObj(j) || j.format !== BACKUP_FORMAT) return { kind: 'invalid' };
      const backup: Backup = {
        format: BACKUP_FORMAT, version: Number(j.version) || 1,
        appVersion: typeof j.appVersion === 'string' ? j.appVersion : '',
        exportedAt: typeof j.exportedAt === 'string' ? j.exportedAt : '',
        profile: cleanProfile(j.profile),
        entries: cleanEntries(j.entries),
        measurements: cleanMeasurements(j.measurements),
        settings: cleanSettings(j.settings),
      };
      if (!backup.profile && !backup.entries.length) return { kind: 'invalid' };
      return { kind: 'backup', backup };
    } catch { return { kind: 'invalid' }; }
  }
  const entries = parseCsv(s);
  return entries.length ? { kind: 'csv', entries } : { kind: 'invalid' };
}

/** Объединить записи: из файла заменяют записи за те же дни. */
export function mergeEntries(current: Entry[], incoming: Entry[]): Entry[] {
  const map = new Map(current.map((e) => [e.date, e]));
  incoming.forEach((e) => map.set(e.date, { ...e, id: map.get(e.date)?.id ?? e.id }));
  return sortEntries([...map.values()]);
}
