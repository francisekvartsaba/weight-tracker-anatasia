// Работа с устройством: фото, экспорт CSV, напоминания.
import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { File, Directory, Paths } from 'expo-file-system';
import type { Entry } from './logic';
import { tr } from './i18n';
import { ABACUS_NAMESPACE, ABACUS_URL, wantAiKey } from './config';

/** Выбрать фото из галереи и скопировать в папку приложения (кэш пикера может очиститься). */
export async function pickAndKeepImage(name: string): Promise<string | null> {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85, allowsEditing: false });
  if (res.canceled || !res.assets?.length) return null;
  const src = res.assets[0].uri;
  if (Platform.OS === 'web') return src;
  try {
    const dir = new Directory(Paths.document, 'photos');
    if (!dir.exists) dir.create({ intermediates: true });
    const ext = (src.split('.').pop() || 'jpg').split('?')[0].slice(0, 5);
    const dest = new File(dir, `${name}-${Date.now()}.${ext}`);
    await new File(src).copy(dest);
    return dest.uri;
  } catch {
    return src;
  }
}

export async function exportCSV(sorted: Entry[]): Promise<'shared' | 'downloaded' | 'unavailable'> {
  const t = tr();
  const rows = [t.csvHeaders.slice()];
  sorted.forEach((e) => rows.push([e.date, String(e.weight), e.calories ? String(e.calories) : '', e.steps ? String(e.steps) : '']));
  const csv = '﻿' + rows.map((r) => r.join(';')).join('\n');

  if (Platform.OS === 'web') {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = t.csvFile;
    document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
    return 'downloaded';
  }
  const file = new File(Paths.cache, t.csvFile);
  if (file.exists) file.delete();
  file.create();
  await file.write(csv);
  if (!(await Sharing.isAvailableAsync())) return 'unavailable';
  await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text', dialogTitle: t.exportDialog });
  return 'shared';
}

// ---------- напоминания ----------
// expo-notifications подгружается лениво: в Expo Go на Android нет его нативной части
// (ExpoTopicSubscriptionModule), и статический импорт ронял приложение при старте.
type NotificationsModule = typeof import('expo-notifications');
let notifCache: NotificationsModule | null | undefined;

const isExpoGoAndroid = Platform.OS === 'android' && Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

/** Доступны ли напоминания в текущей среде. */
export const remindersSupported = Platform.OS !== 'web' && !isExpoGoAndroid;

function getNotifications(): NotificationsModule | null {
  if (notifCache !== undefined) return notifCache;
  if (!remindersSupported) return (notifCache = null);
  try {
    const N: NotificationsModule = require('expo-notifications');
    N.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
    });
    notifCache = N;
  } catch {
    notifCache = null;
  }
  return notifCache;
}

/** Пересоздаёт еженедельные напоминания. days — 7 флагов Пн..Вс. Возвращает false, если нет разрешения или модуля. */
export async function syncReminders(on: boolean, time: string, days: number[]): Promise<boolean> {
  if (Platform.OS === 'web') return true;
  const N = getNotifications();
  if (!N) return !on;
  try {
    await N.cancelAllScheduledNotificationsAsync();
    if (!on) return true;
    const perm = await N.requestPermissionsAsync();
    if (!perm.granted) return false;
    const [hh, mm] = time.split(':').map((x) => parseInt(x, 10));
    for (let i = 0; i < 7; i++) {
      if (!days[i]) continue;
      // В expo-notifications 1 = воскресенье; у нас индекс 0 = понедельник
      const weekday = ((i + 1) % 7) + 1;
      await N.scheduleNotificationAsync({
        content: { title: tr().notifTitle, body: tr().notifBody },
        trigger: { type: N.SchedulableTriggerInputTypes.WEEKLY, weekday, hour: hh || 9, minute: mm || 0 },
      });
    }
    return true;
  } catch {
    return false;
  }
}

// ---------- интерес к ИИ-рекомендациям ----------
/** Язык телефона для счётчика «Хочу»: ru, en, zh или other — все остальные языки вместе. */
export function voteLang(): string {
  try {
    const l = Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase().slice(0, 2);
    return l === "ru" || l === "en" || l === "zh" ? l : "other";
  } catch {
    return "other";
  }
}

/**
 * «Хочу ИИ-рекомендации»: +1 к анонимному счётчику своего языка. Ничего, кроме самого запроса, не отправляется.
 * Возвращает true, если счётчик принял голос.
 */
export async function sendAiInterest(lang: string = voteLang()): Promise<boolean> {
  try {
    const res = await fetch(`${ABACUS_URL}/hit/${ABACUS_NAMESPACE}/${wantAiKey(lang)}`);
    return res.ok;
  } catch {
    return false;
  }
}
