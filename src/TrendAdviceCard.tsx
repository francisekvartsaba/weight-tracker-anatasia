// Карточка «Динамика и рекомендации»: тренд за неделю и месяц относительно цели и плана,
// оценка (по плану / медленно / плато / уходит от цели) и шаги, как вернуться в траекторию.
import React, { useMemo } from 'react';
import { View } from 'react-native';
import { Target, TrendingDown, TrendingUp } from 'lucide-react-native';
import { useDerived } from './derived';
import { useFmt, useStore, useT } from './store';
import { cycleStatus, fmtDate, trendAdvice } from './logic';
import { deltaColor } from './screens/Graph';
import { Glass, T } from './ui';
import { C, R, tabular } from './theme';

const LEVEL_STYLE = {
  good: { borderColor: 'rgba(200,247,176,0.45)', backgroundColor: undefined },
  ok: { borderColor: undefined, backgroundColor: undefined },
  watch: { borderColor: 'rgba(255,228,168,0.45)', backgroundColor: 'rgba(255,228,168,0.06)' },
  off: { borderColor: 'rgba(255,228,168,0.75)', backgroundColor: 'rgba(255,228,168,0.12)' },
} as const;

export function TrendAdviceCard() {
  const d = useDerived();
  const f = useFmt();
  const t = useT();
  const a = t.advice;
  const { settings } = useStore();
  const cycle = cycleStatus(settings);
  const adv = useMemo(() => trendAdvice(d.p, d.trend, cycle), [d.p, d.trend, cycle?.phase, cycle?.day]); // eslint-disable-line react-hooks/exhaustive-deps
  const goal = d.p.goalType;

  const wTxt = adv.week ? `${f.wSigned(adv.week.perWeek)}` : null;
  const mTxt = adv.month ? `${f.wSigned(adv.month.delta)}` : null;
  const planTxt = adv.expectedPerWeek != null ? f.wSigned(adv.expectedPerWeek) : '';
  const cur = wTxt ?? (adv.month ? f.wSigned(adv.month.perWeek) : '');

  let text: string;
  switch (adv.state) {
    case 'reached': text = a.reached; break;
    case 'onTrack': text = a.onTrack(cur, planTxt); break;
    case 'slow': text = a.slow(cur, planTxt); break;
    case 'stall': text = a.stall; break;
    case 'tooFast': text = a.tooFast(cur); break;
    case 'awayWeek': text = a.awayWeek(wTxt ?? cur); break;
    case 'awayWeekCycle': text = a.awayWeekCycle(wTxt ?? cur, cycle ? t.cycle.phases[cycle.phase] : ''); break;
    case 'awayMonth': text = a.awayMonth(wTxt ?? '—', mTxt ?? '—'); break;
    case 'maintainOk': text = a.maintainOk(mTxt ?? cur); break;
    case 'maintainDrift': text = a.maintainDrift(f.wSigned(adv.drift), mTxt ?? cur); break;
    default: text = a.noData;
  }

  // Отставание или опережение плана и как успеть
  const planLines: string[] = [];
  if (adv.behind != null && adv.planToday != null && !['reached', 'noData'].includes(adv.state)) {
    if (adv.behind > 0.5) {
      planLines.push(a.behind(f.w(adv.behind), f.w(adv.planToday)));
      if (adv.catchUpPace != null && adv.targetDate) planLines.push(a.catchUp(f.w(adv.catchUpPace), fmtDate(adv.targetDate, true)));
      else if (adv.newTargetDate) planLines.push(a.newDate(fmtDate(adv.newTargetDate, true)));
    } else if (adv.behind < -0.5) planLines.push(a.ahead(f.w(-adv.behind)));
  }

  // Шаги «вернуться в траекторию» — когда вес реально уходит от цели или плато затянулось
  const showSteps = adv.state === 'awayMonth' || adv.state === 'awayWeek' || adv.state === 'maintainDrift' || (adv.state === 'stall' && adv.level === 'watch');
  const needDown = goal === 'lose' || (goal === 'maintain' && (adv.drift ?? 0) > 0);
  const cal = d.cal ? `${d.cal.target} ${t.kcal}` : null;
  const steps = showSteps ? (needDown ? a.stepsDown(cal) : a.stepsUp(cal)) : [];

  const away = adv.state.startsWith('away') || adv.state === 'maintainDrift';
  const Icon = adv.state === 'reached' || adv.state === 'maintainOk' ? Target
    : (away ? (needDown ? TrendingUp : TrendingDown) : (goal === 'gain' ? TrendingUp : TrendingDown));
  const ls = LEVEL_STYLE[adv.level];
  const iconColor = adv.level === 'off' || adv.level === 'watch' ? C.warn : C.accent;

  const pill = (label: string, value: string | null, delta: number | null) => (
    <View style={{ flex: 1, paddingVertical: 8, paddingHorizontal: 12, borderRadius: R.control, backgroundColor: C.glass, borderWidth: 1, borderColor: C.glassBorder }}>
      <T v="caption">{label}</T>
      <T v="body" style={{ ...tabular, color: delta != null ? deltaColor(delta, goal) : C.text3, fontWeight: '600' }}>{value ?? a.few}</T>
    </View>
  );

  return (
    <Glass style={{ gap: 10 }}>
      {ls.borderColor ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: R.card, borderWidth: 1.5, borderColor: ls.borderColor, backgroundColor: ls.backgroundColor }} /> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon color={iconColor} size={16} strokeWidth={2.75} />
        <T v="caption" style={{ color: iconColor }}>{a.title}</T>
      </View>
      {adv.state !== 'noData' ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {pill(a.week, wTxt ? `${wTxt}` : null, adv.week?.perWeek ?? null)}
          {pill(a.month, mTxt, adv.month?.delta ?? null)}
        </View>
      ) : null}
      <T v="body" style={{ lineHeight: 21 }}>{text}</T>
      {planLines.length ? <T v="caption" style={{ color: C.text, lineHeight: 19 }}>{planLines.join(' ')}</T> : null}
      {steps.length ? (
        <View style={{ gap: 4, marginTop: 2 }}>
          <T v="caption" style={{ color: C.warn }}>{a.stepsTitle}</T>
          {steps.map((s, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
              <T v="caption" style={{ color: C.text2, width: 16, ...tabular }}>{i + 1}.</T>
              <T v="caption" style={{ color: C.text, flex: 1, lineHeight: 19 }}>{s}</T>
            </View>
          ))}
        </View>
      ) : null}
    </Glass>
  );
}
