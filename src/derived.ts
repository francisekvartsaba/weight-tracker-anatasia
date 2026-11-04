import { useMemo } from 'react';
import { useStore } from './store';
import {
  DAY_MS, bmiOf, categoryFor, computeBand, computeCalories, computeMonthCompare, computeStreak, computeTrend,
  computeWeeklyAverages, detectPlateau, goalForecast, parseISO, planTargetDate, sortEntries,
} from './logic';

/** Все производные показатели — то, что прототип считал в renderVals(). */
export function useDerived() {
  const { profile, entries, settings, lang } = useStore();
  return useMemo(() => {
    const p = profile!;
    const sorted = sortEntries(entries);
    const trend = computeTrend(sorted);
    const current = sorted.length ? sorted[sorted.length - 1].weight : p.startWeight;
    const band = computeBand(trend);
    const plateau = detectPlateau(trend);
    const streak = computeStreak(sorted);
    const weekly = computeWeeklyAverages(sorted, settings.firstDayOfWeek);
    const monthCmp = computeMonthCompare(sorted);
    // Калории считаем от веса по тренду: разовый скачок воды не должен менять норму
    const trendW = trend.length ? trend[trend.length - 1].trend : current;
    const cal = computeCalories(p, trendW);
    const bmiNow = current != null && p.height ? bmiOf(current, p.height) : null;
    const bmiCat = bmiNow != null ? categoryFor(bmiNow) : null;

    let progressPct = 0;
    if (current != null && p.goalWeight != null) {
      if (p.goalType === 'maintain') progressPct = Math.max(0, 100 - Math.min(100, (Math.abs(current - p.goalWeight) / 2) * 100));
      else if (p.startWeight != null) {
        const total = p.goalWeight - p.startWeight;
        progressPct = total === 0 ? 100 : Math.max(0, Math.min(100, ((current - p.startWeight) / total) * 100));
      }
    }

    const now = new Date();
    const startD = p.startDate ? parseISO(p.startDate) : null;
    const targetD = planTargetDate(p);
    const timePct = startD && targetD && targetD.getTime() > startD.getTime()
      ? Math.max(0, Math.min(100, ((now.getTime() - startD.getTime()) / (targetD.getTime() - startD.getTime())) * 100)) : 0;
    const daysLeft = targetD ? Math.max(0, Math.round((targetD.getTime() - now.getTime()) / DAY_MS)) : null;
    const daysElapsed = startD ? Math.max(1, Math.round((now.getTime() - startD.getTime()) / DAY_MS)) : 1;
    const avgPerDay = current != null && p.startWeight != null ? (current - p.startWeight) / daysElapsed : null;
    const remaining = current != null && p.goalWeight != null ? p.goalWeight - current : null;
    const trendLast = trend.length ? trend[trend.length - 1].trend : current;
    const forecast = goalForecast(trend, p.goalWeight);

    const n = sorted.length;
    const jump = n >= 2 ? sorted[n - 1].weight - sorted[n - 2].weight : 0;
    const showWaterHint = jump >= 0.4 && p.goalType !== 'gain';
    const isNewLow = n > 2 && p.goalType !== 'gain' && current != null && current < Math.min(...sorted.slice(0, -1).map((e) => e.weight));

    return {
      p, sorted, trend, current, band, plateau, streak, weekly, monthCmp, cal, bmiNow, bmiCat, progressPct, targetD, timePct, daysLeft,
      avgPerDay, avgPerWeek: avgPerDay != null ? avgPerDay * 7 : null, remaining, trendLast, forecast, jump, showWaterHint, isNewLow,
    };
  }, [profile, entries, settings.firstDayOfWeek, lang]);
}

export type Derived = ReturnType<typeof useDerived>;
