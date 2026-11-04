import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, Text, TextInput, View } from 'react-native';
import { Check, ChevronRight, Flame, Pencil, Ruler, Share2, Sparkles, Utensils, X } from 'lucide-react-native';
import { useDerived } from '../derived';
import { useFmt, useStore, useT } from '../store';
import { cycleStatus, cycleWeightNote, fmtDate, isoLocal, num, todayISO } from '../logic';
import { sendAiInterest } from '../services';
import { AiShareSheet } from '../AiShare';
import { Bar, Btn, Divider, Field, Glass, GlassFill, Input, T, Tag } from '../ui';
import { C, F, FS, R, S, tabular } from '../theme';

function NewLowBadge() {
  const t = useT();
  const glow = useRef(new Animated.Value(0.45)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(glow, { toValue: 0.9, duration: 1200, useNativeDriver: false }),
      Animated.timing(glow, { toValue: 0.45, duration: 1200, useNativeDriver: false }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [glow]);
  return (
    <Animated.View accessibilityLabel={t.newLowA11y}
      style={{ paddingHorizontal: 12, paddingVertical: 4, borderRadius: R.pill, backgroundColor: 'rgba(200,247,176,0.18)', borderWidth: 1, borderColor: 'rgba(200,247,176,0.45)',
        shadowColor: '#a0ff78', shadowOpacity: glow, shadowRadius: 14, shadowOffset: { width: 0, height: 0 } }}>
      <Text style={{ fontFamily: F.body, fontSize: FS.caption, color: C.accentSoft }}>{t.newLow}</Text>
    </Animated.View>
  );
}

/**
 * Запись веса прямо в карточке «Текущий вес» — без нижнего листа, который перекрывала клавиатура.
 * Карточка стоит вверху экрана, поэтому клавиатура её не закрывает.
 */
function WeightEditor({ onDone, onMeasure, toast }: { onDone: () => void; onMeasure: () => void; toast: (m: string) => void }) {
  const { addTodayEntry, entries } = useStore();
  const f = useFmt();
  const t = useT();
  const sortedDesc = entries.slice().sort((a, b) => (a.date < b.date ? 1 : -1));
  const last = sortedDesc[0];
  const todayEntry = entries.find((e) => e.date === todayISO());
  // Подставляем последний вес — чаще всего нужно поправить десятые
  const [w, setW] = useState(last ? f.wNum(last.weight) : '');
  const [cal, setCal] = useState('');
  const [steps, setSteps] = useState('');
  const [extra, setExtra] = useState(false);
  const ref = useRef<React.ComponentRef<typeof TextInput>>(null);

  const save = () => {
    const v = num(w);
    if (!(v > 0)) { toast(t.enterValidWeight); ref.current?.focus(); return; }
    addTodayEntry(f.toKg(v), { calories: num(cal) || undefined, steps: num(steps) || undefined });
    onDone();
    toast(t.weightSaved);
  };

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: 8, borderBottomWidth: 2, borderBottomColor: C.accent, paddingBottom: 2 }}>
          <TextInput ref={ref} value={w} onChangeText={setW} autoFocus selectTextOnFocus keyboardType="decimal-pad" returnKeyType="done"
            onSubmitEditing={save} accessibilityLabel={t.weightTodayA11y(f.unit)} placeholder="0.0" placeholderTextColor={C.text3}
            selectionColor={C.accent} cursorColor={C.accent} keyboardAppearance="dark" maxLength={6}
            style={{ flex: 1, minWidth: 0, padding: 0, fontFamily: F.heading, fontSize: 44, lineHeight: 54, color: C.text, letterSpacing: -1, ...tabular }} />
          <Text style={{ fontFamily: F.heading, fontSize: FS.value, color: C.text2 }}>{f.unit}</Text>
        </View>
        <Pressable onPress={onDone} accessibilityRole="button" accessibilityLabel={t.cancel} hitSlop={4}
          style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: C.glassStrong,
            borderWidth: 1, borderColor: C.glassBorder, opacity: pressed ? 0.7 : 1 })}>
          <X color={C.text} size={20} strokeWidth={2.75} />
        </Pressable>
        <Pressable onPress={save} accessibilityRole="button" accessibilityLabel={t.saveWeight} hitSlop={4}
          style={({ pressed }) => ({ width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: C.primary,
            borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)', shadowColor: C.bright, shadowOpacity: 0.5, shadowRadius: 12, shadowOffset: { width: 0, height: 4 },
            transform: [{ scale: pressed ? 0.94 : 1 }] })}>
          <Check color="#ffffff" size={24} strokeWidth={3} />
        </Pressable>
      </View>
      <T v="caption" style={{ color: C.text3 }}>
        {todayEntry ? t.alreadyToday(f.w(todayEntry.weight)) : t.entryForToday(fmtDate(todayISO()))}
      </T>
      {extra ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Field label={t.calories} style={{ flex: 1 }}><Input keyboardType="number-pad" value={cal} onChangeText={setCal} returnKeyType="done" onSubmitEditing={save} /></Field>
          <Field label={t.steps} style={{ flex: 1 }}><Input keyboardType="number-pad" value={steps} onChangeText={setSteps} returnKeyType="done" onSubmitEditing={save} /></Field>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 16, flexWrap: 'wrap' }}>
        {!extra ? (
          <Pressable onPress={() => setExtra(true)} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
            <T v="caption" style={{ color: C.accent }}>{t.addCalSteps}</T>
          </Pressable>
        ) : null}
        <Pressable onPress={onMeasure} accessibilityRole="button" style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ruler color={C.accent} size={14} strokeWidth={2.75} />
          <T v="caption" style={{ color: C.accent }}>{t.bodyMeasures}</T>
        </Pressable>
      </View>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <T v="caption">{label}</T>
      <T v="value" numberOfLines={1} adjustsFontSizeToFit>{value}</T>
    </View>
  );
}

export function Dashboard({ editing, setEditing, onMeasure, onOpenBmi, onOpenCalories, onOpenCycle, toast }: {
  editing: boolean; setEditing: (v: boolean) => void; onMeasure: () => void; onOpenBmi: () => void; onOpenCalories: () => void; onOpenCycle: () => void; toast: (m: string) => void;
}) {
  const d = useDerived();
  const f = useFmt();
  const { settings, updateSettings, lang } = useStore();
  const [aiShareOpen, setAiShareOpen] = useState(false);
  // Цикл: текущая фаза и комментарий к росту веса
  const cycle = cycleStatus(settings);
  const cycleNote = cycleWeightNote(cycle, d.sorted);
  // Голос засчитываем сразу; если сети нет — App.tsx дошлёт его при следующем запуске
  const wantAi = async () => {
    if (settings.aiWanted) return;
    updateSettings({ aiWanted: true, aiWantPending: lang });
    toast(t.wantThanks);
    if (await sendAiInterest(lang)) updateSettings({ aiWantPending: null });
  };
  const t = useT();
  const [forecastOpen, setForecastOpen] = useState(false);
  const p = d.p;

  // Инсайт недели
  let insight: string;
  if (d.plateau.active) insight = t.insightPlateau(d.plateau.range!, d.plateau.days!);
  else if (d.monthCmp.delta != null) {
    const kind = p.goalType === 'maintain' ? (Math.abs(d.monthCmp.delta) < 1 ? 'stable' : 'changed') : d.monthCmp.delta < 0 ? 'down' : 'up';
    insight = t.insightMonth(kind, Math.abs(d.monthCmp.delta) >= 0.1 ? f.w(Math.abs(d.monthCmp.delta)) : null);
  } else insight = t.insightEmpty;

  const header = (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingRight: 56, minHeight: 44 }}>
      <Text style={{ fontFamily: F.heading, fontSize: FS.body, color: C.text, flexShrink: 1 }} numberOfLines={2}>{t.appName}</Text>
      {d.streak > 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: R.pill, overflow: 'hidden' }}>
          <GlassFill radius={R.pill} strong />
          <Flame color={C.text} size={12} strokeWidth={2.75} />
          <Text style={{ fontFamily: F.body, fontSize: FS.caption, color: C.text, ...tabular }}>{t.streak(d.streak)}</Text>
        </View>
      ) : null}
    </View>
  );

  // Пустое состояние: вес ещё не записан
  if (d.current == null) {
    return (
      <View style={{ gap: S.l }}>
        {header}
        <Glass radius={R.hero} style={{ gap: S.l, alignItems: 'flex-start' }}>
          <T v="caption">{t.currentWeight}</T>
          {editing ? (
            <View style={{ alignSelf: 'stretch' }}><WeightEditor onDone={() => setEditing(false)} onMeasure={onMeasure} toast={toast} /></View>
          ) : (
            <>
              <T v="title">{t.noEntries}</T>
              <T v="body" style={{ color: C.text2 }}>{t.firstWeighHint}</T>
              <Btn title={t.addWeight} onPress={() => setEditing(true)} style={{ alignSelf: 'stretch' }} />
            </>
          )}
        </Glass>
      </View>
    );
  }

  const goalDateLabel = d.targetD ? fmtDate(isoLocal(d.targetD)) : p.goalType === 'maintain' ? t.goalBalance : t.paceNotSet;

  return (
    <View style={{ gap: S.l }}>
      {header}

      {/* Предложение учитывать цикл — один раз, если указан женский пол */}
      {d.p.gender === 'f' && !settings.cyclePrompted && !settings.cycleEnabled ? (
        <Glass strong style={{ gap: 10 }}>
          <T v="h2" style={{ fontSize: 17, lineHeight: 22 }}>{t.cycle.promptTitle}</T>
          <T v="caption" style={{ color: C.text, lineHeight: 19 }}>{t.cycle.promptText}</T>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Btn variant="secondary" title={t.cycle.promptNo} style={{ flex: 1 }}
              onPress={() => { updateSettings({ cyclePrompted: true }); toast(t.cycle.promptLater); }} />
            <Btn title={t.cycle.promptYes} style={{ flex: 1 }}
              onPress={() => { updateSettings({ cyclePrompted: true, cycleEnabled: true }); onOpenCycle(); }} />
          </View>
        </Glass>
      ) : null}

      {/* Hero-карточка */}
      <Glass radius={R.hero} style={{ gap: S.xl }} strong>
        <View style={{ gap: 4 }}>
          <T v="caption">{editing ? t.addWeight : t.currentWeight}</T>
          {editing ? (
            <WeightEditor onDone={() => setEditing(false)} onMeasure={onMeasure} toast={toast} />
          ) : (
            <Pressable onPress={() => setEditing(true)} accessibilityRole="button" accessibilityLabel={t.currentWeightA11y(f.w(d.current))}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 12, rowGap: 6, opacity: pressed ? 0.75 : 1 })}>
              <Text style={{ fontFamily: F.heading, fontSize: FS.kpi, lineHeight: 64, color: C.text, letterSpacing: -1, flexShrink: 1, ...tabular }}
                adjustsFontSizeToFit numberOfLines={1}>{f.w(d.current)}</Text>
              <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: C.glassStrong, borderWidth: 1, borderColor: C.glassBorder }}>
                <Pencil color={C.text} size={16} strokeWidth={2.75} />
              </View>
              {d.isNewLow ? <NewLowBadge /> : null}
            </Pressable>
          )}
          <T v="body" style={{ color: C.text2, ...tabular }}>
            {d.bmiNow != null ? `${t.bmi} ${d.bmiNow.toFixed(1)} · ` : ''}{t.pathDone(Math.round(d.progressPct))}
          </T>
          <T v="caption" style={{ color: C.text3, ...tabular }}>{t.trendLine(f.w(d.trendLast))}</T>
          {cycle ? (
            <Pressable onPress={onOpenCycle} accessibilityRole="button" hitSlop={6} style={{ minHeight: 28, justifyContent: 'center', alignSelf: 'flex-start' }}>
              <T v="caption" style={{ color: C.accentSoft, ...tabular }}>{t.cycle.heroLine(cycle.day, cycle.length, t.cycle.phases[cycle.phase])} ›</T>
            </Pressable>
          ) : null}
          {cycleNote && cycle ? (
            <View style={{ marginTop: 8, padding: 12, paddingHorizontal: 16, borderRadius: 16, backgroundColor: 'rgba(255,180,220,0.12)', borderWidth: 1, borderColor: 'rgba(255,180,220,0.35)' }}>
              <T v="caption" style={{ color: C.text, lineHeight: 19 }}>
                {(() => {
                  const rise = '+' + f.wNum(cycleNote.rise) + ' ' + f.unit;
                  const a = cycle.normFrom ? fmtDate(cycle.normFrom) : '', b = cycle.normTo ? fmtDate(cycle.normTo) : '';
                  if (cycleNote.kind === 'pre') return t.cycle.notePre(rise, a, b);
                  if (cycleNote.kind === 'men') return t.cycle.noteMen(rise, cycle.day, a, b);
                  return t.cycle.noteOvu(rise);
                })()}
              </T>
            </View>
          ) : d.showWaterHint ? (
            <View style={{ marginTop: 8, padding: 12, paddingHorizontal: 16, borderRadius: 16, backgroundColor: C.glass, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' }}>
              <T v="caption" style={{ color: C.text, lineHeight: 19 }}>
                {t.waterHint(f.wNum(d.jump), f.unit)}
              </T>
            </View>
          ) : null}
        </View>

        <View style={{ flexDirection: 'row', gap: 16 }}>
          <View style={{ flex: 1 }}>
            <T v="caption" style={{ color: C.text3 }}>{t.startLbl} · {p.startDate ? fmtDate(p.startDate) : '—'}</T>
            <T v="value">{f.w(p.startWeight)}</T>
          </View>
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <T v="caption" style={{ color: C.text3, textAlign: 'right' }}>{t.goal} · {goalDateLabel}</T>
            <T v="value">{f.w(p.goalWeight)}</T>
          </View>
        </View>

        <View style={{ gap: 2 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
            <T v="caption">{t.forecastByTrend}</T>
            <T v="body" style={{ textAlign: 'right', flexShrink: 1, ...tabular }}>{d.forecast.label}</T>
          </View>
          <Pressable onPress={() => setForecastOpen((o) => !o)} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
            <T v="caption">{forecastOpen ? t.hideCalc : t.howCalc}</T>
          </Pressable>
          {forecastOpen ? <T v="caption" style={{ lineHeight: 19 }}>{d.forecast.explain}</T> : null}
        </View>

        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T v="caption">{t.progress}</T><T v="caption" style={tabular}>{d.progressPct.toFixed(1)}%</T>
          </View>
          <Bar pct={d.progressPct} glow />
          {d.targetD ? (
            <>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
                <T v="caption">{t.time}</T><T v="caption" style={tabular}>{t.daysLeft(d.daysLeft!)}</T>
              </View>
              <Bar pct={d.timePct} dim />
            </>
          ) : null}
        </View>
      </Glass>

      {/* Сетка 2×2 + ИМТ */}
      <Glass style={{ gap: S.l }}>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <Stat label={t.avgDay} value={d.avgPerDay != null ? f.wSigned(d.avgPerDay) : '—'} />
          <Stat label={t.avgWeek} value={d.avgPerWeek != null ? f.wSigned(d.avgPerWeek) : '—'} />
        </View>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <Stat label={t.remaining} value={d.remaining != null ? f.w(Math.abs(d.remaining)) : '—'} />
          {/* Калории на Обзоре — только если включено в Инструменты → Калории; иначе число записей */}
          {settings.showCaloriesHome
            ? <Stat label={t.calPerDay} value={d.cal ? `${d.cal.target} ${t.kcal}` : '—'} />
            : <Stat label={t.entriesCount} value={String(d.sorted.length)} />}
        </View>
        <Divider />
        <Pressable onPress={onOpenBmi} accessibilityRole="button" accessibilityLabel={t.openBmiA11y}
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }}>
          <View>
            <T v="caption">{t.bmi}</T>
            <T v="value">{d.bmiNow != null ? d.bmiNow.toFixed(1) : '—'}</T>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {d.bmiCat ? <Tag text={d.bmiCat.short} bg={d.bmiCat.color} fg={C.dark} /> : <T v="caption">{t.enterHeight}</T>}
            <ChevronRight color={C.text3} size={18} strokeWidth={2.75} />
          </View>
        </Pressable>
      </Glass>

      {settings.showCaloriesHome ? (
        <Glass onPress={onOpenCalories} accessibilityLabel={t.calHomeTitle} style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Utensils color={C.accent} size={14} strokeWidth={2.75} />
            <T v="caption" style={{ color: C.accent, flex: 1 }}>{t.calHomeTitle}</T>
            <ChevronRight color={C.text3} size={18} strokeWidth={2.75} />
          </View>
          {d.cal ? (
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
              <T v="value" style={{ fontSize: 28, lineHeight: 34 }}>{d.cal.target}</T>
              <T v="body" style={{ color: C.text2 }}>{t.kcal} · {t.perDay}</T>
            </View>
          ) : <T v="body">{t.needHeight}</T>}
          <T v="caption" style={{ color: C.text3, fontSize: 12, lineHeight: 17 }}>{t.calDisclaimer}</T>
        </Glass>
      ) : null}

      <Glass>
        <T v="caption">{t.weekInsight}</T>
        <T v="body">{insight}</T>
      </Glass>

      {d.monthCmp.delta != null ? (
        <Glass style={{ flexDirection: 'row' }}>
          <View style={{ flex: 1, alignItems: 'center' }}><T v="caption">{t.thisMonth}</T><T v="value">{f.w(d.monthCmp.thisAvg)}</T></View>
          <View style={{ flex: 1, alignItems: 'center' }}><T v="caption">{t.lastMonth}</T><T v="value">{f.w(d.monthCmp.lastAvg)}</T></View>
        </Glass>
      ) : null}

      <Glass>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Sparkles color={C.accent} size={14} strokeWidth={2.75} />
            <T v="caption" style={{ color: C.accent }}>{t.aiRecs}</T>
          </View>
          {settings.aiWanted ? <Tag text={'✓ ' + t.wantDone} /> : (
            <Pressable onPress={wantAi} accessibilityRole="button" accessibilityLabel={`${t.aiRecs}: ${t.want}`} hitSlop={6}
              style={({ pressed }) => ({ minHeight: 36, paddingHorizontal: 16, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center',
                backgroundColor: C.primary, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', opacity: pressed ? 0.8 : 1 })}>
              <Text style={{ fontFamily: F.body, fontWeight: '600', fontSize: FS.caption, color: C.text }}>{t.want}</Text>
            </Pressable>
          )}
        </View>
        <T v="caption">{t.aiRecsSub}</T>
      </Glass>

      {/* Сводка в любой ИИ-сервис по выбору пользователя */}
      <Glass onPress={() => setAiShareOpen(true)} accessibilityLabel={t.aiShare} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: C.glassStrong }}>
          <Share2 color={C.accent} size={18} strokeWidth={2.5} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T v="body">{t.aiShare}</T>
          <T v="caption">{t.aiShareSub}</T>
        </View>
        <ChevronRight color={C.text3} size={18} strokeWidth={2.75} />
      </Glass>
      <AiShareSheet visible={aiShareOpen} onClose={() => setAiShareOpen(false)} toast={toast} />
    </View>
  );
}
