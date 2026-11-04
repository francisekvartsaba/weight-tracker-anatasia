// Журнал ошибок приложения — только на устройстве. Отправляет его сам пользователь (письмо или «Поделиться»).
// В записи — только технические данные: текст ошибки и стек. Вес, цели и другие записи сюда не попадают.
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { FEEDBACK_EMAIL } from './config';
import { getLang } from './i18n';

export interface ErrorRecord { time: string; kind: 'fatal' | 'js' | 'promise' | 'render'; message: string; stack?: string }

const KEY = 'plavno_errors_v1';
const MAX = 10;
let cache: { errors: ErrorRecord[]; crashPending: boolean } = { errors: [], crashPending: false };
let loaded: Promise<void> | null = null;
const listeners = new Set<(r: ErrorRecord) => void>();

function load() {
  if (!loaded) loaded = AsyncStorage.getItem(KEY).then((raw) => { if (raw) cache = { ...cache, ...JSON.parse(raw) }; }).catch(() => {});
  return loaded;
}
const save = () => AsyncStorage.setItem(KEY, JSON.stringify(cache)).catch(() => {});

function toRecord(e: unknown, kind: ErrorRecord['kind'], extraStack?: string): ErrorRecord {
  const err = e instanceof Error ? e : null;
  const message = err ? `${err.name}: ${err.message}` : typeof e === 'string' ? e : (() => { try { return JSON.stringify(e); } catch { return String(e); } })();
  const stack = [err?.stack, extraStack].filter(Boolean).join('\n--- component stack ---\n').slice(0, 2500) || undefined;
  return { time: new Date().toISOString(), kind, message: message.slice(0, 500), stack };
}

/** Записать ошибку в журнал и сообщить подписчикам (баннер «Отправить отчёт?»). */
export async function recordError(e: unknown, kind: ErrorRecord['kind'], extraStack?: string) {
  const rec = toRecord(e, kind, extraStack);
  await load();
  cache.errors = [...cache.errors, rec].slice(-MAX);
  if (kind === 'fatal') cache.crashPending = true;
  await save();
  if (kind !== 'fatal') listeners.forEach((f) => f(rec));
  return rec;
}

export function onError(cb: (r: ErrorRecord) => void) { listeners.add(cb); return () => { listeners.delete(cb); }; }
export async function getErrors() { await load(); return cache.errors.slice(); }
export async function clearErrors() { await load(); cache = { errors: [], crashPending: false }; await save(); }
/** Было ли аварийное закрытие в прошлый раз (сбрасывается при показе вопроса). */
export async function takeCrashPending() { await load(); const p = cache.crashPending; if (p) { cache.crashPending = false; await save(); } return p; }

let installed = false;
/** Перехват необработанных ошибок JS и отклонённых промисов. Вызывается один раз при старте. */
export function installErrorHandlers() {
  if (installed) return;
  installed = true;
  load();
  const EU = (globalThis as any).ErrorUtils;
  if (EU?.getGlobalHandler) {
    const prev = EU.getGlobalHandler();
    EU.setGlobalHandler((error: unknown, isFatal?: boolean) => {
      const saved = recordError(error, isFatal ? 'fatal' : 'js');
      // перед аварийным закрытием даём журналу сохраниться (не дольше 0.8 с)
      if (isFatal) Promise.race([saved, new Promise((r) => setTimeout(r, 800))]).finally(() => prev?.(error, isFatal));
      else prev?.(error, isFatal);
    });
  }
  // В отладке оставляем стандартные предупреждения RN об отклонённых промисах
  const H = (globalThis as any).HermesInternal;
  if (!__DEV__ && H?.enablePromiseRejectionTracker) {
    H.enablePromiseRejectionTracker({ allRejections: true, onUnhandled: (_id: number, reason: unknown) => { recordError(reason, 'promise'); }, onHandled: () => {} });
  }
}

/** Текст отчёта для разработчика (технический, на английском — одинаково читается из любой языковой версии). */
export function buildErrorReport(errors: ErrorRecord[], note: string) {
  const pc: any = (Platform as any).constants || {};
  const device = [pc.Brand, pc.Model].filter(Boolean).join(' ') || '—';
  const L = [
    `App: ${Constants.expoConfig?.name ?? 'Weight tracker'} ${Constants.expoConfig?.version ?? '?'}`,
    `Platform: ${Platform.OS} ${Platform.Version} · device: ${device} · lang: ${getLang()}`,
    `Report time: ${new Date().toISOString()}`,
    '',
    `User note: ${note.trim() || '—'}`,
    '',
    errors.length ? `Errors (last ${errors.length}, newest first):` : 'Errors: none recorded',
  ];
  errors.slice().reverse().forEach((e, i) => {
    L.push('', `${i + 1}) ${e.time} · ${e.kind}`, e.message);
    // первая строка стека обычно повторяет сообщение — пропускаем её
    if (e.stack) { const lines = e.stack.split('\n'); if (lines[0] === e.message) lines.shift(); L.push(lines.slice(0, 12).join('\n')); }
  });
  return L.join('\n');
}

export const errorReportSubject = () => `[Bug] Weight tracker ${Constants.expoConfig?.version ?? ''} (${Platform.OS})`;
export const errorReportMailto = (body: string) =>
  `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(errorReportSubject())}&body=${encodeURIComponent(body.slice(0, 6000))}`;
