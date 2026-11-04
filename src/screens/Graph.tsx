import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useDerived } from '../derived';
import { useFmt, useStore, useT } from '../store';
import { CAL_COLORS, buildCalendar, buildChart, fmtDate, isoLocal, monthsAhead, parseISO, planWeightOn, todayISO, weekdayLabels, cycleDayMark, cycleStatus } from '../logic';
import { Glass, Seg, T } from '../ui';
import { C, F, FS, R, S, tabular } from '../theme';

type Tab = 'chart' | 'calendar' | 'list';
type Range = 'week' | 'month' | '3mo' | 'year' | 'all';
const RANGES: { k: Range; days: number }[] = [
  { k: 'week', days: 7 }, { k: 'month', days: 30 }, { k: '3mo', days: 90 },
  { k: 'year', days: 365 }, { k: 'all', days: 1e6 },
];

/** Цвет дельты с учётом цели: шаг к цели — светло-зелёный, от цели — тёплый. */
export function deltaColor(delta: number, goal: 'lose' | 'gain' | 'maintain') {
  if (Math.abs(delta) <= 0.05 || goal === 'maintain') return C.text2;
  const good = goal === 'lose' ? delta < 0 : delta > 0;
  return good ? C.accent : C.warn;
}

export function Graph({ onEditEntry }: { onEditEntry: (id: string) => void }) {
  const d = useDerived();
  const f = useFmt();
  const t = useT();
  const { settings, measurements } = useStore();
  const [tab, setTab] = useState<Tab>('chart');
  const [range, setRange] = useState<Range>('month');
  const [w, setW] = useState(0);
  const [monthOffset, setMonthOffset] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (range === 'all') return d.trend;
    const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - RANGES.find((r) => r.k === range)!.days);
    return d.trend.filter((e) => parseISO(e.date) >= cutoff);
  }, [d.trend, range]);
  const H = 180;
  const chart = filtered.length >= 2 && w > 0 ? buildChart(filtered, d.band, d.p.goalWeight, w, H) : null;

  const cells = buildCalendar(monthOffset, d.sorted, settings.firstDayOfWeek, d.p.goalType, d.p.goalWeight);
  const now = new Date();
  const cm = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const selEntry = selected ? d.sorted.find((e) => e.date === selected) : null;
  const maxOffset = monthsAhead(d.targetD);
  const cycle = cycleStatus(settings);
  const today = todayISO();
  const hasPlan = d.p.goalType === 'maintain' ? d.p.goalWeight != null : !!d.targetD;
  const selPlan = selected ? planWeightOn(selected, d.p) : null;

  return (
    <View style={{ gap: S.l }}>
      <T v="title">{t.graphTitle}</T>
      <Seg options={[{ label: t.graphTabs.chart, value: 'chart' as Tab }, { label: t.graphTabs.calendar, value: 'calendar' as Tab }, { label: t.graphTabs.list, value: 'list' as Tab }]} value={tab} onChange={setTab} />

      {tab === 'chart' && (
        <View style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {RANGES.map((r) => {
              const on = range === r.k;
              return (
                <Pressable key={r.k} onPress={() => setRange(r.k)} accessibilityRole="button" accessibilityState={{ selected: on }}
                  style={{ flex: 1, minHeight: 44, paddingHorizontal: 4, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.primary : C.glass,
                    borderWidth: 1, borderColor: on ? 'rgba(255,255,255,0.28)' : C.glassBorder }}>
                  <Text numberOfLines={1} style={{ fontFamily: F.body, fontWeight: on ? '600' : '400', fontSize: FS.caption, color: C.text }}>{t.ranges[r.k]}</Text>
                </Pressable>
              );
            })}
          </View>

          <Glass padding={16}>
            <View onLayout={(e) => setW(Math.floor(e.nativeEvent.layout.width))} style={{ height: chart || filtered.length < 2 ? undefined : H }}>
              {chart ? (
                <Svg width={w} height={H} accessibilityLabel={t.chartA11y}>
                  {settings.showFluctBand ? <Path d={chart.bandPath} fill="rgba(200,247,176,0.16)" /> : null}
                  {chart.goalY != null ? <Line x1={0} x2={w} y1={chart.goalY} y2={chart.goalY} stroke={C.warn} strokeOpacity={0.8} strokeWidth={1} strokeDasharray="4,4" /> : null}
                  <Path d={chart.rawPath} fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth={1.5} strokeDasharray="3,3" />
                  {settings.showTrendLine ? <Path d={chart.trendPath} fill="none" stroke={C.accent} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" /> : null}
                  {chart.dots.length <= 60 && chart.dots.map((p) => <Circle key={p.key} cx={p.cx} cy={p.cy} r={3} fill="#ffffff" />)}
                </Svg>
              ) : filtered.length < 2 ? (
                <T v="caption" style={{ textAlign: 'center', paddingVertical: 40 }}>{t.needMoreChart}</T>
              ) : null}
            </View>
            {chart ? (
              <>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <T v="caption">{fmtDate(filtered[0].date)}</T>
                  <T v="caption">{fmtDate(filtered[filtered.length - 1].date)}</T>
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                  <Legend color={C.accent} label={t.trend} />
                  <Legend color="#ffffff" label={t.weighIns} dot />
                  {settings.showFluctBand ? <Legend color="rgba(200,247,176,0.4)" label={t.fluctBand} /> : null}
                  {chart.goalY != null ? <Legend color={C.warn} label={t.goal} /> : null}
                </View>
                {chart.goalOffChart ? <T v="caption">{t.goalOffChart(f.w(d.p.goalWeight), chart.goalOffChart === 'below')}</T> : null}
              </>
            ) : null}
          </Glass>

          {d.plateau.active && settings.showPlateau ? (
            <Glass padding={16} strong>
              <T v="caption" style={{ color: C.accentSoft }}>{t.plateauShort(d.plateau.range!, d.plateau.days!)}</T>
            </Glass>
          ) : null}

          <Glass style={{ flexDirection: 'row' }}>
            <View style={{ flex: 1, alignItems: 'center' }}><T v="caption">{t.thisMonth}</T><T v="value" adjustsFontSizeToFit numberOfLines={1}>{f.w(d.monthCmp.thisAvg)}</T></View>
            <View style={{ flex: 1, alignItems: 'center' }}><T v="caption">{t.prevShort}</T><T v="value" adjustsFontSizeToFit numberOfLines={1}>{f.w(d.monthCmp.lastAvg)}</T></View>
            <View style={{ flex: 1, alignItems: 'center' }}><T v="caption">{t.diff}</T><T v="value" adjustsFontSizeToFit numberOfLines={1}>{f.wSigned(d.monthCmp.delta)}</T></View>
          </Glass>

          <Glass style={{ gap: 0 }}>
            <T v="caption" style={{ marginBottom: 6 }}>{t.weeklyAvg}</T>
            {d.weekly.length === 0 ? <T v="caption">{t.noData}</T> : null}
            {d.weekly.map((wk, i) => {
              const prev = d.weekly[i - 1];
              const dl = prev ? wk.avg - prev.avg : 0;
              return (
                <View key={wk.key} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 40, borderTopWidth: i ? 1 : 0, borderTopColor: C.divider }}>
                  <T v="caption">{t.weekFrom(fmtDate(wk.key))}</T>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={{ color: deltaColor(dl, d.p.goalType), fontSize: 12 }}>{dl > 0.05 ? '▲' : dl < -0.05 ? '▼' : '–'}</Text>
                    <T v="body" style={tabular}>{f.w(wk.avg)}</T>
                  </View>
                </View>
              );
            })}
          </Glass>
        </View>
      )}

      {tab === 'calendar' && (
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Pressable onPress={() => { setMonthOffset((m) => m - 1); setSelected(null); }} accessibilityRole="button" accessibilityLabel={t.prevMonth} style={navBtn}>
              <ChevronLeft color={C.text} size={24} strokeWidth={2.75} />
            </Pressable>
            <Text style={{ fontFamily: F.heading, fontSize: FS.body, color: C.text }}>
              {t.monthTitle(cm.getMonth(), cm.getFullYear())}
            </Text>
            <Pressable onPress={() => { setMonthOffset((m) => Math.min(maxOffset, m + 1)); setSelected(null); }} disabled={monthOffset >= maxOffset}
              accessibilityRole="button" accessibilityLabel={t.nextMonth} style={[navBtn, monthOffset >= maxOffset && { opacity: 0.3 }]}>
              <ChevronRight color={C.text} size={24} strokeWidth={2.75} />
            </Pressable>
          </View>
          <Glass padding={12}>
            <View style={{ flexDirection: 'row' }}>
              {weekdayLabels(settings.firstDayOfWeek).map((l) => (
                <T key={l} v="caption" style={{ flex: 1, textAlign: 'center' }}>{l}</T>
              ))}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {cells.map((c) => {
                const plan = c.iso ? planWeightOn(c.iso, d.p) : null;
                const isToday = c.iso === today;
                const isSel = selected === c.iso;
                const mark = c.iso ? cycleDayMark(c.iso, settings, cycle) : null;
                return (
                  <View key={c.key} style={{ width: `${100 / 7}%`, padding: 2 }}>
                    <Pressable disabled={!c.iso} onPress={() => c.iso && setSelected(isSel ? null : c.iso)}
                      accessibilityLabel={c.dayNum ? t.dayA11y(c.dayNum, c.hasEntry, plan != null ? f.w(plan) : null) : undefined}
                      style={{ aspectRatio: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg,
                        borderWidth: isSel ? 2 : isToday ? 1 : 0, borderColor: isSel ? '#ffffff' : 'rgba(255,255,255,0.6)' }}>
                      <Text style={{ fontFamily: F.body, fontSize: FS.caption, lineHeight: 16, color: C.text, ...tabular }}>{c.dayNum}</Text>
                      {plan != null ? (
                        <Text numberOfLines={1} adjustsFontSizeToFit
                          style={{ fontFamily: F.body, fontSize: 10, lineHeight: 12, color: c.hasEntry ? C.text : C.text2, ...tabular }}>{f.wNum(plan)}</Text>
                      ) : null}
                      {mark ? <View style={{ position: 'absolute', bottom: 3, left: '25%', right: '25%', height: 3, borderRadius: 2,
                        backgroundColor: mark === 'period' ? '#ff9ecb' : 'rgba(255,158,203,0.45)' }} /> : null}
                    </Pressable>
                  </View>
                );
              })}
            </View>
          </Glass>
          <View style={{ flexDirection: 'row', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Legend color={CAL_COLORS.onPlanBig} label={t.onPlan} dot />
            <Legend color={CAL_COLORS.backBig} label={t.setback} dot />
            <Legend color="rgba(255,255,255,0.25)" label={t.noEntry} dot />
            {settings.cycleEnabled ? <Legend color="#ff9ecb" label={t.cycle.legendPeriod} /> : null}
            {settings.cycleEnabled ? <Legend color="rgba(255,158,203,0.45)" label={t.cycle.legendPredicted} /> : null}
          </View>
          <T v="caption" style={{ textAlign: 'center' }}>
            {hasPlan
              ? t.planHint(f.unit, f.w(d.p.goalWeight), d.targetD ? fmtDate(isoLocal(d.targetD), true) : null)
              : t.planNeedsGoal}
          </T>
          {selected ? (
            <Glass padding={16} style={{ gap: 4 }}>
              <T v="caption">{fmtDate(selected, true)}</T>
              {selEntry ? (
                <T v="body" style={tabular}>
                  {t.fact}: {f.w(selEntry.weight)}{selEntry.calories ? ` · ${selEntry.calories} ${t.kcal}` : ''}{selEntry.steps ? ` · ${t.stepsN(selEntry.steps)}` : ''}
                </T>
              ) : null}
              {selPlan != null ? <T v="body" style={tabular}>{t.recommended}: {f.w(selPlan)}</T> : null}
              {selEntry && selPlan != null ? (
                <T v="caption" style={{ color: deltaColor(selEntry.weight - selPlan, d.p.goalType), ...tabular }}>
                  {Math.abs(selEntry.weight - selPlan) < 0.05 ? t.exactPlan : t.fromPlan(f.wSigned(selEntry.weight - selPlan))}
                </T>
              ) : null}
              {!selEntry && selPlan == null ? <T v="caption">{t.noEntryNoPlan}</T> : null}
            </Glass>
          ) : null}
        </View>
      )}

      {tab === 'list' && (
        <View style={{ gap: 8 }}>
          {d.sorted.length === 0 ? <T v="caption" style={{ textAlign: 'center', paddingVertical: 24 }}>{t.noEntriesYet}</T> : null}
          {d.sorted.slice().reverse().map((e) => {
            const idx = d.sorted.findIndex((x) => x.id === e.id);
            const prev = idx > 0 ? d.sorted[idx - 1] : null;
            const dl = prev ? e.weight - prev.weight : 0;
            const hasMeasure = measurements.some((m) => m.date === e.date);
            return (
              <Glass key={e.id} padding={16} onPress={() => onEditEntry(e.id)} accessibilityLabel={t.editA11y(fmtDate(e.date), f.w(e.weight))}
                style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View>
                  <Text style={{ fontFamily: F.heading, fontSize: FS.caption, color: C.text }}>{fmtDate(e.date)}</Text>
                  {hasMeasure ? <T v="caption">{t.plusMeasures}</T> : null}
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <T v="body" style={tabular}>{f.w(e.weight)}</T>
                  {prev ? <T v="caption" style={{ color: deltaColor(dl, d.p.goalType), ...tabular }}>{f.wSigned(dl)}</T> : null}
                </View>
              </Glass>
            );
          })}
        </View>
      )}
    </View>
  );
}

const navBtn = { width: 44, height: 44, alignItems: 'center' as const, justifyContent: 'center' as const };

function Legend({ color, label, dot }: { color: string; label: string; dot?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={dot ? { width: 8, height: 8, borderRadius: 4, backgroundColor: color } : { width: 14, height: 3, borderRadius: 2, backgroundColor: color }} />
      <T v="caption">{label}</T>
    </View>
  );
}
