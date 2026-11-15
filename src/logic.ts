// Чистые функции расчётов. Перенесены 1-в-1 из класса Component прототипа
// (design/Плавно.dc.html), где это главный источник правды по формулам.

import { tr } from './i18n';

export type GoalType = 'lose' | 'gain' | 'maintain';
export type Activity = 'sedentary' | 'light' | 'moderate' | 'active';
export type Gender = 'f' | 'm';

export interface Entry { id: string; date: string; weight: number; calories?: number; steps?: number }
export interface TrendPoint extends Entry { trend: number }
export interface Measurement { id: string; date: string; waist?: number; chest?: number; hip?: number }

export interface Profile {
  name: string;
  gender: Gender;
  birthDate: string; // YYYY-MM-DD
  height: number | null; // см
  goalType: GoalType;
  goalWeight: number | null; // кг
  pace: number | null; // кг/нед, null = «не указывать»
  activity: Activity;
  startWeight: number | null;
  startDate: string | null;
}

export const DAY_MS = 86400000;
/** Подписи дней недели на текущем языке, начиная с понедельника или воскресенья. */
export const weekdayLabels = (firstDay: 'mon' | 'sun') => {
  const w = tr().wdMon;
  return firstDay === 'mon' ? w : [w[6], ...w.slice(0, 6)];
};

// ---------- даты ----------
export const isoLocal = (d: Date) =>
  d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const todayISO = () => isoLocal(new Date());
export const parseISO = (iso: string) => new Date(iso + 'T00:00:00');
export const fmtDate = (iso: string, withYear = false) => tr().fmtDay(parseISO(iso), withYear);
export const fmtDateObj = (d: Date) => tr().fmtDay(d, false);

export function age(birthDate: string): number {
  if (!birthDate) return 30;
  const b = parseISO(birthDate), t = new Date();
  let a = t.getFullYear() - b.getFullYear();
  if (t.getMonth() < b.getMonth() || (t.getMonth() === b.getMonth() && t.getDate() < b.getDate())) a--;
  return a;
}

export function plural(n: number, one: string, few: string, many: string) {
  const m = n % 100;
  if (m >= 11 && m <= 14) return many;
  const l = n % 10;
  if (l === 1) return one;
  if (l >= 2 && l <= 4) return few;
  return many;
}
export const dayWord = (n: number) => tr().days(n);
export const recordWord = (n: number) => tr().records(n);
export const yearWord = (n: number) => tr().years(n);

// ---------- единицы ----------
export const kgToLb = (kg: number) => kg * 2.20462;
export const lbToKg = (lb: number) => lb / 2.20462;
export const cmToIn = (cm: number) => cm / 2.54;
/** Парсит число, понимая и запятую (русская клавиатура), и точку. */
export const num = (s: string | number | null | undefined): number => {
  if (s == null) return NaN;
  if (typeof s === 'number') return s;
  const t = s.trim().replace(',', '.');
  return t === '' ? NaN : parseFloat(t);
};

// ---------- предупреждения цели/темпа ----------
export function paceInfo(weightKg: number | null, paceKg: number | null) {
  if (!weightKg || weightKg <= 0 || paceKg == null) return { pct: null as number | null, warn: false };
  const pct = (paceKg / weightKg) * 100;
  return { pct, warn: pct > 1.5 };
}

export function goalBmiWarning(goalKg: number | null, heightCm: number | null): string | null {
  if (!(goalKg && goalKg > 0) || !(heightCm && heightCm > 0)) return null;
  const m = heightCm / 100, bmi = goalKg / (m * m);
  if (bmi >= 18.5) return null;
  const minKg = Math.round(18.5 * m * m * 10) / 10;
  return tr().goalBmiWarn(bmi.toFixed(1), minKg);
}

// ---------- тренд, коридор, плато, стрик ----------
export const sortEntries = (entries: Entry[]) =>
  entries.slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

export function computeTrend(sorted: Entry[]): TrendPoint[] {
  const alpha = 0.25;
  let ema: number | null = null;
  return sorted.map((e) => {
    ema = ema == null ? e.weight : alpha * e.weight + (1 - alpha) * ema;
    return { ...e, trend: Math.round(ema * 100) / 100 };
  });
}

export function computeBand(trend: TrendPoint[]) {
  const last = trend.slice(-14);
  if (last.length < 3) return 0.4;
  const res = last.map((p) => p.weight - p.trend);
  const mean = res.reduce((a, b) => a + b, 0) / res.length;
  const va = res.reduce((a, b) => a + (b - mean) * (b - mean), 0) / res.length;
  return Math.max(0.25, Math.sqrt(va) * 1.4);
}

export function detectPlateau(trend: TrendPoint[]): { active: boolean; days?: number; range?: string } {
  if (trend.length < 8) return { active: false };
  const recent = trend.slice(-12);
  const span = recent[recent.length - 1].trend - recent[0].trend;
  const pct = (Math.abs(span) / recent[0].trend) * 100;
  if (pct < 0.6) {
    const d1 = parseISO(recent[0].date), d2 = parseISO(recent[recent.length - 1].date);
    const days = Math.max(1, Math.round((d2.getTime() - d1.getTime()) / DAY_MS));
    return { active: true, days, range: (Math.abs(span) / 2).toFixed(1) };
  }
  return { active: false };
}

export function computeStreak(sorted: Entry[]) {
  if (!sorted.length) return 0;
  const dates = new Set(sorted.map((e) => e.date));
  const cur = new Date();
  if (!dates.has(isoLocal(cur))) cur.setDate(cur.getDate() - 1);
  let n = 0;
  while (dates.has(isoLocal(cur))) { n++; cur.setDate(cur.getDate() - 1); }
  return n;
}

export function computeWeeklyAverages(sorted: Entry[], firstDay: 'mon' | 'sun' = 'mon') {
  const byWeek: Record<string, number[]> = {};
  sorted.forEach((e) => {
    const d = parseISO(e.date);
    const dow = firstDay === 'mon' ? (d.getDay() + 6) % 7 : d.getDay();
    const start = new Date(d); start.setDate(d.getDate() - dow);
    const key = isoLocal(start);
    (byWeek[key] = byWeek[key] || []).push(e.weight);
  });
  return Object.keys(byWeek).sort()
    .map((k) => ({ key: k, avg: byWeek[k].reduce((a, b) => a + b, 0) / byWeek[k].length }))
    .slice(-6);
}

export function computeMonthCompare(sorted: Entry[]) {
  const buckets: Record<string, number[]> = {};
  sorted.forEach((e) => { const d = parseISO(e.date); const k = d.getFullYear() + '-' + d.getMonth(); (buckets[k] = buckets[k] || []).push(e.weight); });
  const now = new Date();
  const thisKey = now.getFullYear() + '-' + now.getMonth();
  const ld = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastKey = ld.getFullYear() + '-' + ld.getMonth();
  const avg = (a?: number[]) => (a && a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  const thisAvg = avg(buckets[thisKey]), lastAvg = avg(buckets[lastKey]);
  return { thisAvg, lastAvg, delta: thisAvg != null && lastAvg != null ? thisAvg - lastAvg : null };
}

// ---------- прогноз ----------
export function goalForecast(trend: TrendPoint[], goalKg: number | null): { label: string; explain: string } {
  const t = tr().fc;
  if (goalKg == null) return { label: '—', explain: t.noGoal };
  if (trend.length < 5) return { label: t.needMore, explain: t.need4w };
  const lastT = parseISO(trend[trend.length - 1].date).getTime();
  const pts = trend.map((e) => ({ x: (parseISO(e.date).getTime() - lastT) / DAY_MS, y: e.trend })).filter((p) => p.x >= -28);
  const n = pts.length, span = n ? -pts[0].x : 0;
  if (n < 5 || span < 7) return { label: t.needMore, explain: t.needWeek };
  const mx = pts.reduce((s, p) => s + p.x, 0) / n, my = pts.reduce((s, p) => s + p.y, 0) / n;
  let sxx = 0, sxy = 0;
  pts.forEach((p) => { sxx += (p.x - mx) ** 2; sxy += (p.x - mx) * (p.y - my); });
  const slope = sxy / sxx, icpt = my - slope * mx;
  let sse = 0;
  pts.forEach((p) => { sse += (p.y - (icpt + slope * p.x)) ** 2; });
  const se = Math.sqrt(sse / Math.max(1, n - 2) / sxx);
  const now = icpt, remaining = goalKg - now, perWeek = slope * 7;
  const base = t.base(n, Math.round(span), (perWeek > 0 ? '+' : '') + perWeek.toFixed(2), (se * 7).toFixed(2));
  if (Math.abs(remaining) < 0.2) return { label: t.reached, explain: base + t.reachedExplain };
  if (Math.abs(slope) < 0.005 || Math.sign(slope) !== Math.sign(remaining))
    return { label: t.notApproaching, explain: base + t.notApproachingExplain };
  const d = remaining / slope;
  const fast = Math.abs(slope) + se, slow = Math.max(0.002, Math.abs(slope) - se);
  const dEarly = Math.abs(remaining) / fast, dLate = Math.abs(remaining) / slow;
  const fmt = (days: number) => { const dt = new Date(); dt.setDate(dt.getDate() + Math.round(days)); return fmtDateObj(dt); };
  const tooFar = dLate > 730;
  const label = tooFar ? '≈ ' + fmt(d) : fmt(dEarly) + ' – ' + fmt(dLate);
  return { label, explain: base + t.range(Math.abs(remaining).toFixed(1), Math.round(d), tooFar) };
}

// ---------- ИМТ ----------
// Цвета категорий — в новой палитре (холодные = ниже нормы, зелёный = норма, тёплые = выше).
// Названия категорий берутся из словаря на текущем языке (геттеры label/short).
const bmiCat = (i: number, max: number, color: string, range: string) => ({
  i, max, color, range,
  get label() { return tr().bmiCats[i][0]; },
  get short() { return tr().bmiCats[i][1]; },
});
export const BMI_CATEGORIES = [
  bmiCat(0, 16, '#a9dcff', '< 16.0'),
  bmiCat(1, 16.9, '#c3e7ff', '16.0 – 16.9'),
  bmiCat(2, 18.4, '#dcf1ff', '17.0 – 18.4'),
  bmiCat(3, 24.9, '#53D53C', '18.5 – 24.9'),
  bmiCat(4, 29.9, '#ffe4a8', '25.0 – 29.9'),
  bmiCat(5, 34.9, '#ffd387', '30.0 – 34.9'),
  bmiCat(6, 39.9, '#ffbf73', '35.0 – 39.9'),
  bmiCat(7, Infinity, '#ffa27a', '≥ 40.0'),
];
export const bmiOf = (w: number, hCm: number) => { const h = hCm / 100; return w / (h * h); };
export const categoryFor = (bmi: number) => BMI_CATEGORIES.find((c) => bmi <= c.max) || BMI_CATEGORIES[BMI_CATEGORIES.length - 1];

// ---------- калории, идеальный вес ----------
export const ACTIVITY_MULT: Record<Activity, number> = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725 };
export const activityLabel = (a: Activity) => tr().activityLabel[a];

export function computeCalories(p: Profile, weight: number | null) {
  if (weight == null || !p.height) return null;
  const a = age(p.birthDate);
  const bmr = p.gender === 'm' ? 10 * weight + 6.25 * p.height - 5 * a + 5 : 10 * weight + 6.25 * p.height - 5 * a - 161;
  const tdee = bmr * (ACTIVITY_MULT[p.activity] || 1.375);
  const adj = (p.pace || 0) * 1100;
  let target = tdee;
  if (p.goalType === 'lose') target = tdee - adj;
  else if (p.goalType === 'gain') target = tdee + adj;
  // Безопасный минимум при похудении без наблюдения врача (NIH/NHLBI): 1200 ккал для женщин, 1500 — для мужчин
  const minCal = p.gender === 'm' ? 1500 : 1200;
  let rounded = Math.round(target / 10) * 10;
  const floored = rounded < minCal;
  if (floored) rounded = minCal;
  return { bmr: Math.round(bmr), tdee: Math.round(tdee), target: rounded, floored, minCal, age: a, weight };
}

export const MACROS = { balanced: [0.3, 0.3, 0.4], highprotein: [0.4, 0.3, 0.3], lowcarb: [0.35, 0.4, 0.25] } as const;
export type MacroPreset = keyof typeof MACROS;

export function computeIdeal(p: Profile) {
  if (!p.height) return null;
  const inch = p.height / 2.54, over = Math.max(0, inch - 60), isM = p.gender === 'm';
  const devine = (isM ? 50 : 45.5) + 2.3 * over;
  const robinson = (isM ? 52 : 49) + 1.9 * over;
  const miller = (isM ? 56.2 : 53.1) + 1.41 * over;
  const hM = p.height / 100;
  return { avg: (devine + robinson + miller) / 3, low: 18.5 * hM * hM, high: 24.9 * hM * hM };
}

// ---------- план по дням ----------
/** Дата, к которой цель достигается при заданном темпе (та же формула, что в derived.ts). */
export function planTargetDate(p: Pick<Profile, 'goalType' | 'goalWeight' | 'startWeight' | 'startDate' | 'pace'>): Date | null {
  if (!p.startDate || p.goalType === 'maintain' || !p.pace || p.pace <= 0 || p.goalWeight == null || p.startWeight == null) return null;
  const weeks = Math.abs(p.goalWeight - p.startWeight) / p.pace;
  const t = parseISO(p.startDate); t.setDate(t.getDate() + Math.round(weeks * 7));
  return t;
}

/**
 * Рекомендованный вес на день: прямая от стартового веса (дата старта) до цели (дата по темпу).
 * До старта — null; после даты цели — сам целевой вес. Для «поддержания» — целевой вес.
 */
export function planWeightOn(iso: string, p: Pick<Profile, 'goalType' | 'goalWeight' | 'startWeight' | 'startDate' | 'pace'>): number | null {
  if (p.goalWeight == null) return null;
  if (p.goalType === 'maintain') return p.goalWeight;
  const target = planTargetDate(p);
  if (!target || !p.startDate || p.startWeight == null) return null;
  const start = parseISO(p.startDate).getTime();
  const day = parseISO(iso).getTime();
  if (day < start) return null;
  const total = Math.max(1, Math.round((target.getTime() - start) / DAY_MS));
  const k = Math.min(1, Math.round((day - start) / DAY_MS) / total);
  return Math.round((p.startWeight + (p.goalWeight - p.startWeight) * k) * 10) / 10;
}

/** Сколько месяцев вперёд от текущего можно листать календарь (до месяца достижения цели). */
export function monthsAhead(target: Date | null) {
  if (!target) return 0;
  const now = new Date();
  return Math.max(0, (target.getFullYear() - now.getFullYear()) * 12 + target.getMonth() - now.getMonth());
}

// ---------- менструальный цикл ----------
// Основа: White et al., 2011 (765 циклов): задержка воды максимальна в 1-й день менструации, минимальна
// в середине фолликулярной фазы, немного растёт около овуляции. Am J Hum Biol, 2023: вес во время менструации
// в среднем на ~0.45 кг выше (внеклеточная вода). Watson & Robinson, 1965: пик у начала менструации, затем снижение.
export interface CycleCfg { cycleEnabled: boolean; cycleStarts: string[]; cycleLength: number; periodLength: number }
export type CyclePhase = 'menstrual' | 'follicular' | 'ovulation' | 'luteal' | 'premenstrual';
export interface CycleStatus {
  day: number; length: number; phase: CyclePhase; lastStart: string; nextStart: string; daysToNext: number;
  late: number; // на сколько дней позже расчёта (0 — не опаздывает)
  normFrom: string | null; normTo: string | null; // ожидаемое возвращение веса к обычному
  fromHistory: boolean; // длина цикла посчитана по отметкам
}

export const addDaysISO = (iso: string, n: number) => { const d = parseISO(iso); d.setDate(d.getDate() + n); return isoLocal(d); };
export const diffDaysISO = (a: string, b: string) => Math.round((parseISO(b).getTime() - parseISO(a).getTime()) / DAY_MS);

/** Средняя длина цикла по последним (до 6) интервалам 21–45 дней; иначе — значение из настроек. */
export function cycleAvgLength(starts: string[], fallback: number) {
  const s = [...starts].sort();
  const iv: number[] = [];
  for (let i = 1; i < s.length; i++) { const d = diffDaysISO(s[i - 1], s[i]); if (d >= 21 && d <= 45) iv.push(d); }
  const last = iv.slice(-6);
  return last.length ? { length: Math.round(last.reduce((a, b) => a + b, 0) / last.length), fromHistory: true } : { length: fallback, fromHistory: false };
}

export function cycleStatus(cfg: CycleCfg, today = todayISO()): CycleStatus | null {
  if (!cfg.cycleEnabled || !cfg.cycleStarts.length) return null;
  const past = [...cfg.cycleStarts].sort().filter((x) => x <= today);
  const lastStart = past[past.length - 1];
  if (!lastStart) return null;
  const { length, fromHistory } = cycleAvgLength(cfg.cycleStarts, cfg.cycleLength);
  const P = Math.max(2, Math.min(10, cfg.periodLength || 5));
  const day = diffDaysISO(lastStart, today) + 1;
  const plannedNext = addDaysISO(lastStart, length);
  let daysToNext = diffDaysISO(today, plannedNext);
  const late = daysToNext < 0 ? -daysToNext : 0;
  if (late) daysToNext = 0;
  const nextStart = late ? today : plannedNext;
  const ov = length - 14; // лютеиновая фаза относительно постоянна (~14 дней)
  let phase: CyclePhase;
  if (day <= P) phase = 'menstrual';
  else if (daysToNext <= 5) phase = 'premenstrual';
  else if (Math.abs(day - ov) <= 2) phase = 'ovulation';
  else if (day < ov - 2) phase = 'follicular';
  else phase = 'luteal';
  // Вода уходит в течение менструации: ориентир — 3–7-й день от её начала
  let normFrom: string | null = null, normTo: string | null = null;
  if (phase === 'menstrual' && day <= 7) {
    normFrom = addDaysISO(lastStart, 3); normTo = addDaysISO(lastStart, 7);
    if (normFrom < today) normFrom = addDaysISO(today, 1);
    if (normFrom > normTo) normTo = normFrom;
  } else if (phase === 'premenstrual') {
    normFrom = addDaysISO(nextStart, 3); normTo = addDaysISO(nextStart, 7);
  }
  return { day, length, phase, lastStart, nextStart, daysToNext, late, normFrom, normTo, fromHistory };
}

/** Нужно ли прокомментировать рост веса с учётом цикла. rise — прибавка к минимуму прошлой недели, кг. */
export function cycleWeightNote(st: CycleStatus | null, sorted: Entry[], today = todayISO()): { kind: 'pre' | 'men' | 'ovu'; rise: number } | null {
  if (!st || sorted.length < 2) return null;
  const last = sorted[sorted.length - 1];
  if (diffDaysISO(last.date, today) > 2) return null; // комментируем только свежие взвешивания
  const weekAgo = addDaysISO(last.date, -7);
  const prior = sorted.filter((e) => e.date >= weekAgo && e.date < last.date);
  if (!prior.length) return null;
  const rise = last.weight - Math.min(...prior.map((e) => e.weight));
  const jump = last.weight - sorted[sorted.length - 2].weight;
  if ((st.phase === 'premenstrual') && (rise >= 0.3 || jump >= 0.3)) return { kind: 'pre', rise: Math.max(rise, jump) };
  if (st.phase === 'menstrual' && st.day <= 5 && (rise >= 0.3 || jump >= 0.3)) return { kind: 'men', rise: Math.max(rise, jump) };
  if (st.phase === 'ovulation' && jump >= 0.4) return { kind: 'ovu', rise: jump };
  return null;
}

/** Отметка дня в календаре: отмеченная менструация или ожидаемая. */
export function cycleDayMark(iso: string, cfg: CycleCfg, st: CycleStatus | null): 'period' | 'predicted' | null {
  if (!cfg.cycleEnabled) return null;
  const P = Math.max(2, Math.min(10, cfg.periodLength || 5));
  for (const s of cfg.cycleStarts) { const d = diffDaysISO(s, iso); if (d >= 0 && d < P) return 'period'; }
  if (st) { const d = diffDaysISO(st.nextStart, iso); if (d >= 0 && d < P && iso >= todayISO() && !cfg.cycleStarts.includes(st.nextStart)) return 'predicted'; }
  return null;
}

// ---------- оценка динамики: неделя и месяц ----------
// Тренд (EMA) уже отфильтровывает разовые скачки воды, поэтому устойчивый рост тренда — это реальное изменение веса.
export interface TrendWindow { days: number; perWeek: number; delta: number; points: number }

/** Наклон тренда за последние `days` дней (МНК по точкам тренда), кг/нед и изменение за окно. */
export function trendWindow(trend: TrendPoint[], days: number, today = todayISO()): TrendWindow | null {
  const from = addDaysISO(today, -(days - 1));
  const pts = trend.filter((e) => e.date >= from && e.date <= today);
  const minPts = days <= 7 ? 3 : 5, minSpan = days <= 7 ? 4 : 14;
  if (pts.length < minPts || diffDaysISO(pts[0].date, pts[pts.length - 1].date) < minSpan) return null;
  const xs = pts.map((e) => diffDaysISO(from, e.date)), ys = pts.map((e) => e.trend);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let sxx = 0, sxy = 0;
  xs.forEach((x, i) => { sxx += (x - mx) ** 2; sxy += (x - mx) * (ys[i] - my); });
  const slope = sxx ? sxy / sxx : 0; // кг/день
  return { days, perWeek: slope * 7, delta: slope * days, points: pts.length };
}

export type AdviceState =
  | 'noData' | 'reached' | 'onTrack' | 'slow' | 'stall' | 'tooFast'
  | 'awayWeek' | 'awayWeekCycle' | 'awayMonth' | 'maintainOk' | 'maintainDrift';
export type AdviceLevel = 'good' | 'ok' | 'watch' | 'off';

export interface TrendAdvice {
  state: AdviceState; level: AdviceLevel;
  week: TrendWindow | null; month: TrendWindow | null;
  expectedPerWeek: number | null; // плановый темп, кг/нед со знаком
  planToday: number | null; behind: number | null; // отставание от плана на сегодня, кг (>0 — отстаёте, <0 — опережаете)
  catchUpPace: number | null; // какой темп нужен, чтобы успеть к дате цели
  newTargetDate: string | null; // куда сдвинется цель при плановом темпе
  targetDate: string | null; drift: number | null; // для «Баланса»: отклонение тренда от целевого веса
}

/**
 * Оценка динамики относительно цели. Пороги:
 * — «уходит от цели» за неделю: тренд ≥ 0.2 кг/нед в обратную сторону; за месяц: ≥ 0.15 кг/нед устойчиво (≈0.6 кг/мес);
 * — плато: |темп| ≤ 0.1 кг/нед; медленно: меньше половины планового темпа;
 * — слишком быстро (похудение): > 1% массы тела в неделю (и не меньше 1 кг/нед).
 */
export function trendAdvice(p: Profile, trend: TrendPoint[], cycle: CycleStatus | null, today = todayISO()): TrendAdvice {
  const week = trendWindow(trend, 7, today), month = trendWindow(trend, 30, today);
  const base: TrendAdvice = { state: 'noData', level: 'ok', week, month, expectedPerWeek: null, planToday: null, behind: null, catchUpPace: null, newTargetDate: null, targetDate: null, drift: null };
  if (!trend.length || p.goalWeight == null || (!week && !month)) return base;
  const now = trend[trend.length - 1].trend;
  const goal = p.goalWeight;

  if (p.goalType === 'maintain') {
    const drift = now - goal;
    const m = month ?? week!;
    const driftingAway = Math.abs(drift) > 1.5 || (Math.abs(m.delta) > 1 && Math.sign(m.delta) === Math.sign(drift));
    return { ...base, drift, state: driftingAway ? 'maintainDrift' : 'maintainOk', level: driftingAway ? (Math.abs(drift) > 2.5 ? 'off' : 'watch') : 'good' };
  }

  const dir = p.goalType === 'lose' ? -1 : 1; // знак движения к цели
  if (dir * (goal - now) <= 0.2) return { ...base, state: 'reached', level: 'good' };
  const pace = p.pace && p.pace > 0 ? p.pace : 0.25;
  const expectedPerWeek = dir * pace;
  // Сравнение с планом на сегодня и путь назад в траекторию
  const planToday = planWeightOn(today, p);
  const target = planTargetDate(p);
  let behind: number | null = null, catchUpPace: number | null = null, newTargetDate: string | null = null;
  const targetIso = target ? isoLocal(target) : null;
  if (planToday != null) {
    behind = dir === -1 ? now - planToday : planToday - now;
    if (behind > 0.5) {
      const left = Math.abs(goal - now);
      const weeksLeft = targetIso ? diffDaysISO(today, targetIso) / 7 : 0;
      const need = weeksLeft > 0 ? left / weeksLeft : Infinity;
      if (need <= Math.min(1, now * 0.01)) catchUpPace = need;
      else newTargetDate = addDaysISO(today, Math.round((left / pace) * 7));
    }
  }
  const prog = (w: TrendWindow | null) => (w ? dir * w.perWeek : null); // >0 — движение к цели, кг/нед
  const pw = prog(week), pm = prog(month);
  const res = { ...base, expectedPerWeek, planToday, behind, catchUpPace, newTargetDate, targetDate: targetIso };
  const cyclePhase = cycle && (cycle.phase === 'premenstrual' || (cycle.phase === 'menstrual' && cycle.day <= 5));

  if (pm != null && pm <= -0.15 && (pw == null || pw <= 0)) return { ...res, state: 'awayMonth', level: 'off' };
  if (pw != null && pw <= -0.2) return { ...res, state: cyclePhase ? 'awayWeekCycle' : 'awayWeek', level: cyclePhase ? 'ok' : 'watch' };
  const cur = pw ?? pm!;
  if (dir === -1 && cur > Math.max(1, now * 0.01)) return { ...res, state: 'tooFast', level: 'watch' };
  if (Math.abs(cur) <= 0.1) return { ...res, state: 'stall', level: behind != null && behind > 1 ? 'watch' : 'ok' };
  if (cur < pace * 0.5) return { ...res, state: 'slow', level: 'ok' };
  return { ...res, state: 'onTrack', level: 'good' };
}

// ---------- календарь ----------
export const CAL_COLORS = {
  onPlanBig: 'rgba(83,213,60,0.78)',
  onPlan: 'rgba(83,213,60,0.42)',
  backBig: 'rgba(255,228,168,0.72)',
  back: 'rgba(255,228,168,0.38)',
  flat: 'rgba(255,255,255,0.24)',
  empty: 'rgba(255,255,255,0.08)',
};

export interface CalCell { key: string; dayNum: string; bg: string; iso?: string; hasEntry: boolean }

export function buildCalendar(monthOffset: number, sorted: Entry[], firstDay: 'mon' | 'sun', goalType: GoalType, goalWeight: number | null): CalCell[] {
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth() + monthOffset;
  const first = new Date(y, m, 1);
  const startPad = firstDay === 'mon' ? (first.getDay() + 6) % 7 : first.getDay();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const byDate: Record<string, Entry> = {};
  sorted.forEach((e) => (byDate[e.date] = e));
  const cells: CalCell[] = [];
  for (let i = 0; i < startPad; i++) cells.push({ key: 'pad' + i, dayNum: '', bg: 'transparent', hasEntry: false });
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = isoLocal(new Date(y, m, d));
    const entry = byDate[iso];
    let bg = CAL_COLORS.empty;
    if (entry) {
      const idx = sorted.findIndex((e) => e.date === iso);
      const prev = idx > 0 ? sorted[idx - 1] : null;
      const delta = prev ? entry.weight - prev.weight : 0;
      let aligned: boolean;
      if (goalType === 'maintain') aligned = goalWeight != null ? Math.abs(entry.weight - goalWeight) <= 2 : true;
      else if (goalType === 'lose') aligned = delta < 0;
      else aligned = delta > 0;
      const big = Math.abs(delta) > 0.3;
      if (Math.abs(delta) < 0.05) bg = CAL_COLORS.flat;
      else bg = aligned ? (big ? CAL_COLORS.onPlanBig : CAL_COLORS.onPlan) : big ? CAL_COLORS.backBig : CAL_COLORS.back;
    }
    cells.push({ key: iso, iso, dayNum: String(d), bg, hasEntry: !!entry });
  }
  return cells;
}

// ---------- график ----------
export function buildChart(filtered: TrendPoint[], band: number, goalWeight: number | null, W: number, H: number) {
  const vals: number[] = [];
  filtered.forEach((p) => vals.push(p.weight, p.trend));
  let min = Math.min(...vals), max = Math.max(...vals);
  // Цель расширяет шкалу, только если она рядом с данными — иначе линия веса сплющивается в полоску
  const span = Math.max(max - min, 1);
  const goalNear = goalWeight != null && goalWeight >= min - span * 1.5 && goalWeight <= max + span * 1.5;
  if (goalWeight != null && goalNear) { min = Math.min(min, goalWeight); max = Math.max(max, goalWeight); }
  let pad = (max - min) * 0.2; if (!pad) pad = 1;
  min -= pad; max += pad;
  const n = filtered.length;
  const x = (i: number) => (n === 1 ? W / 2 : (i / (n - 1)) * W);
  const y = (w: number) => H - ((w - min) / (max - min)) * H;
  const path = (pts: string[]) => 'M' + pts.join(' L');
  return {
    rawPath: path(filtered.map((p, i) => x(i).toFixed(1) + ',' + y(p.weight).toFixed(1))),
    trendPath: path(filtered.map((p, i) => x(i).toFixed(1) + ',' + y(p.trend).toFixed(1))),
    bandPath:
      path(filtered.map((p, i) => x(i).toFixed(1) + ',' + y(p.trend + band).toFixed(1))) + ' L' +
      filtered.slice().reverse().map((p, i) => x(n - 1 - i).toFixed(1) + ',' + y(p.trend - band).toFixed(1)).join(' L') + ' Z',
    dots: filtered.map((p, i) => ({ cx: x(i), cy: y(p.weight), key: p.id })),
    goalY: goalWeight != null && goalNear ? y(goalWeight) : null,
    goalOffChart: goalWeight != null && !goalNear ? (goalWeight < min ? 'below' as const : 'above' as const) : null,
  };
}

// ---------- демо-данные (только по явной кнопке в «Расширенных») ----------
export function generateDemo(currentKg: number, goalType: GoalType): Entry[] {
  const days = 35, plateauDays = 12;
  const dir = goalType === 'lose' ? 1 : goalType === 'gain' ? -1 : 0;
  const delta = dir !== 0 ? 2.2 : 0.3;
  const entries: Entry[] = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today); d.setDate(d.getDate() - i);
    const iso = isoLocal(d);
    let base: number;
    if (i <= plateauDays - 1) base = currentKg + (Math.random() - 0.5) * 0.3;
    else { const f = (i - (plateauDays - 1)) / (days - 1 - (plateauDays - 1)); base = currentKg + dir * delta * f + (Math.random() - 0.5) * 0.5; }
    if (i >= 7 && i !== days - 1 && Math.random() < 0.22) continue;
    const e: Entry = { id: newId('e'), date: iso, weight: Math.round(base * 10) / 10 };
    if (Math.random() < 0.5) e.calories = Math.round(1500 + Math.random() * 450);
    if (Math.random() < 0.5) e.steps = Math.round(3000 + Math.random() * 7000);
    entries.push(e);
  }
  return sortEntries(entries);
}

export const newId = (p: string) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
