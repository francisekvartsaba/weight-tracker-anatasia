// Сводка динамики веса для отправки в любой ИИ-сервис (Claude, ChatGPT и т. д.) через «Поделиться».
// Текст собирается на языке приложения; веса — в выбранных единицах.
import type { Derived } from './derived';
import type { Dict } from './i18n';
import { CycleStatus, DAY_MS, activityLabel, age, fmtDate, parseISO, todayISO } from './logic';

type Fmt = {
  w: (kg: number | null | undefined) => string;
  wSigned: (kg: number | null | undefined) => string;
  h: (cm: number | null | undefined) => string;
};

const PERIODS = [
  { k: 'week' as const, days: 7 },
  { k: 'month' as const, days: 30 },
  { k: 'year' as const, days: 365 },
];

export function buildAiSummary(d: Derived, f: Fmt, t: Dict, includePersonal: boolean, cycle: CycleStatus | null = null): string {
  const s = t.sum;
  const p = d.p;
  const L: string[] = [];
  const withCycle = includePersonal && cycle != null;
  L.push(s.prompt + (withCycle ? t.cycle.aiPrompt : ''), '');

  // Профиль и цель
  L.push('## ' + s.profile);
  const goalParts = [t.goalKind[p.goalType]];
  if (p.goalWeight != null) goalParts.push(f.w(p.goalWeight));
  if (p.goalType !== 'maintain' && p.pace) goalParts.push(`${p.pace} ${t.kgWk}`);
  L.push(`- ${t.goal}: ${goalParts.join(', ')}`);
  if (p.startWeight != null) L.push(`- ${s.start}: ${f.w(p.startWeight)}${p.startDate ? ` (${p.startDate})` : ''}`);
  if (includePersonal) {
    L.push(`- ${t.gender}: ${p.gender === 'f' ? t.female : t.male}`);
    if (p.birthDate) L.push(`- ${s.age}: ${age(p.birthDate)}`);
    if (p.height) L.push(`- ${t.height}: ${f.h(p.height)}`);
  }
  L.push(`- ${t.activity}: ${activityLabel(p.activity)}`);
  if (d.bmiNow != null && includePersonal) L.push(`- ${t.bmi}: ${d.bmiNow.toFixed(1)}`);
  if (withCycle) L.push(t.cycle.aiLine(cycle!.day, cycle!.length, t.cycle.phases[cycle!.phase], fmtDate(cycle!.nextStart)));
  L.push('');

  // Сейчас
  L.push('## ' + s.now);
  L.push(`- ${t.currentWeight}: ${f.w(d.current)}`);
  L.push(`- ${s.trendWeight}: ${f.w(d.trendLast)}`);
  if (d.remaining != null && p.goalType !== 'maintain') L.push(`- ${s.toGoal}: ${f.w(Math.abs(d.remaining))}`);
  L.push(`- ${s.totalEntries}: ${d.sorted.length}`);
  L.push('');

  // Периоды
  const today = parseISO(todayISO()).getTime();
  for (const per of PERIODS) {
    L.push('## ' + s.periods[per.k]);
    const from = today - (per.days - 1) * DAY_MS;
    const pts = d.trend.filter((e) => parseISO(e.date).getTime() >= from);
    if (!pts.length) { L.push('- ' + s.noData, ''); continue; }
    const ws = pts.map((e) => e.weight);
    const avg = ws.reduce((a, b) => a + b, 0) / ws.length;
    const first = pts[0], last = pts[pts.length - 1];
    L.push(`- ${s.entries}: ${pts.length}`);
    L.push(`- ${s.fromTo}: ${f.w(first.weight)} (${first.date}) → ${f.w(last.weight)} (${last.date})`);
    if (pts.length > 1) L.push(`- ${s.trendChange}: ${f.wSigned(last.trend - first.trend)}`);
    L.push(`- ${s.avgMinMax}: ${f.w(avg)} · ${f.w(Math.min(...ws))} – ${f.w(Math.max(...ws))}`);
    const cals = pts.filter((e) => e.calories).map((e) => e.calories!);
    const steps = pts.filter((e) => e.steps).map((e) => e.steps!);
    if (cals.length) L.push(`- ${s.avgCalories}: ${Math.round(cals.reduce((a, b) => a + b, 0) / cals.length)} ${t.kcal} (${cals.length})`);
    if (steps.length) L.push(`- ${s.avgSteps}: ${Math.round(steps.reduce((a, b) => a + b, 0) / steps.length)} (${steps.length})`);
    L.push('');
  }

  // Последние взвешивания — для подробного анализа
  const recentFrom = today - 29 * DAY_MS;
  const recent = d.sorted.filter((e) => parseISO(e.date).getTime() >= recentFrom);
  if (recent.length) {
    L.push('## ' + s.recent);
    recent.forEach((e) => L.push(`- ${e.date}: ${f.w(e.weight)}`));
    L.push('');
  }

  L.push(s.footer(t.appName));
  return L.join('\n');
}
