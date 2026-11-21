import React, { useMemo, useState } from 'react';
import { useLayout } from '../layout';
import { useImportFlow } from '../ImportFlow';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';
import { Activity, Gender, GoalType, Profile, goalBmiWarning, lbToKg, num, paceInfo, todayISO } from '../logic';
import { useStore, useT } from '../store';
import { LANG_NAMES, Lang } from '../i18n';
import { Btn, DateInput, Field, Glass, GlassFill, Input, RadioRow, Seg, T, UnitBtn } from '../ui';
import { C, F, S } from '../theme';

const PACE_VALUES = [0.25, 0.5, 0.75, 1.0];

export function Onboarding() {
  const insets = useSafeAreaInsets();
  const lay = useLayout(24);
  const { setProfile, updateSettings, addTodayEntry, lang, entries } = useStore();
  // Можно начать с файла: резервная копия сразу открывает приложение, таблица CSV — подгружает историю веса
  const [ioMsg, setIoMsg] = useState<string | null>(null);
  const imp = useImportFlow('onboarding', setIoMsg, (n) => setIoMsg(t.io.onbCsvLoaded(n, t.records(n))));
  const t = useT();
  const [step, setStep] = useState(0);
  const [unitWeight, setUnitWeight] = useState<'kg' | 'lb'>('kg');
  const [unitHeight, setUnitHeight] = useState<'cm' | 'ft'>('cm');
  const [weightInput, setWeightInput] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [heightFt, setHeightFt] = useState('');
  const [heightIn, setHeightIn] = useState('');
  const [gender, setGender] = useState<Gender>('f');
  const [birthDate, setBirthDate] = useState('');
  const [name, setName] = useState('');
  const [goalType, setGoalType] = useState<GoalType>('lose');
  const [goalInput, setGoalInput] = useState('');
  const [paceMode, setPaceMode] = useState<'preset' | 'custom' | 'none'>('preset');
  const [pace, setPace] = useState<number | null>(0.5);
  const [paceCustom, setPaceCustom] = useState('');
  const [paceInfoOpen, setPaceInfoOpen] = useState(false);
  const [activity, setActivity] = useState<Activity>('light');

  const toKg = (v: number) => (unitWeight === 'kg' ? v : lbToKg(v));
  const weightKg = useMemo(() => { const v = num(weightInput); return v > 0 ? toKg(v) : null; }, [weightInput, unitWeight]);
  const heightVal = useMemo(() => {
    if (unitHeight === 'cm') { const v = num(heightCm); return v > 0 ? v : null; }
    const t = ((num(heightFt) || 0) * 12 + (num(heightIn) || 0)) * 2.54;
    return t > 0 ? t : null;
  }, [unitHeight, heightCm, heightFt, heightIn]);
  const goalKg = useMemo(() => { const v = num(goalInput); return v > 0 ? toKg(v) : null; }, [goalInput, unitWeight]);
  const bmiWarn = goalType !== 'maintain' ? goalBmiWarning(goalKg, heightVal) : null;
  // Если вес не ввели, но загрузили историю — берём последнее взвешивание
  const lastKg = entries.length ? entries[entries.length - 1].weight : null;
  const curKg = weightKg ?? lastKg;
  const paceWarn = goalType === 'lose' && paceMode !== 'none' && paceInfo(curKg, pace).warn;

  const canNext = step === 2 ? !!birthDate : step === 3 ? goalType === 'maintain' || (goalKg != null && goalKg > 0) : true;

  const finish = () => {
    const profile: Profile = {
      name: name.trim(), gender, birthDate, height: heightVal, goalType,
      goalWeight: goalType === 'maintain' ? (curKg != null ? Math.round(curKg * 10) / 10 : null) : goalKg,
      pace: goalType === 'lose' ? (paceMode === 'none' ? null : pace) : goalType === 'gain' ? 0.5 : null,
      activity,
      startWeight: entries.length ? entries[0].weight : weightKg != null ? Math.round(weightKg * 10) / 10 : null,
      startDate: entries.length ? entries[0].date : weightKg != null ? todayISO() : null,
    };
    updateSettings({ unitWeight, unitHeight });
    setProfile(profile);
    // В отличие от прототипа, не генерируем выдуманную историю: только реальное первое взвешивание.
    if (weightKg != null) addTodayEntry(weightKg);
  };

  const wUnit = unitWeight === 'kg' ? t.kg : t.lb;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, paddingTop: insets.top }}>
      <View style={{ paddingHorizontal: 24, paddingTop: 8 }}>
        <View style={{ height: 44, justifyContent: 'center', marginBottom: 10 }}>
          {step > 0 ? (
            <Pressable onPress={() => setStep((s) => Math.max(0, s - 1))} accessibilityRole="button" accessibilityLabel={t.back}
              style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -12 }}>
              <ChevronLeft color="#ffffff" size={28} strokeWidth={2.75} />
            </Pressable>
          ) : null}
        </View>
        <View style={{ height: 4, borderRadius: 999, backgroundColor: C.track, overflow: 'hidden', marginRight: 56 }}
          accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 4, now: step }}>
          <View style={{ height: 4, width: `${(step / 4) * 100}%`, backgroundColor: '#ffffff', borderRadius: 999 }} />
        </View>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, paddingVertical: 24, paddingLeft: lay.padL, paddingRight: lay.padR, gap: 22 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {step === 0 && (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18, paddingBottom: 40 }}>
            <View style={{ width: 88, height: 88, borderRadius: 44, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
              <GlassFill radius={44} strong />
              <Text style={{ fontFamily: F.heading, fontSize: 40, color: '#fff' }}>{t.logoLetter}</Text>
            </View>
            <Text style={{ fontFamily: F.heading, fontSize: 28, lineHeight: 36, color: '#fff', textAlign: 'center' }}>{t.appName}</Text>
            <T v="body" style={{ color: C.text2, textAlign: 'center', maxWidth: 290 }}>{t.welcomeText}</T>
            {/* Выбор языка сразу на первом экране; по умолчанию — язык телефона */}
            <Seg style={{ alignSelf: 'stretch', marginTop: 12 }} options={(['ru', 'en', 'zh'] as Lang[]).map((l) => ({ label: LANG_NAMES[l], value: l }))}
              value={lang} onChange={(l) => updateSettings({ language: l })} />
          </View>
        )}

        {step === 1 && (
          <>
            <View style={{ gap: 4 }}>
              <T v="title">{t.inputData}</T>
              <T v="caption">{t.unitsLater}</T>
            </View>
            <Field label={t.currentWeight} hint={t.canLater}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Input style={{ flex: 1 }} keyboardType="decimal-pad" placeholder={unitWeight === 'kg' ? '70' : '154'} value={weightInput} onChangeText={setWeightInput} accessibilityLabel={t.currentWeight} />
                <UnitBtn label={t.kg} active={unitWeight === 'kg'} onPress={() => setUnitWeight('kg')} />
                <UnitBtn label={t.lb} active={unitWeight === 'lb'} onPress={() => setUnitWeight('lb')} />
              </View>
            </Field>
            <Field label={t.height} hint={t.canLater}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {unitHeight === 'cm' ? (
                  <Input style={{ flex: 1 }} keyboardType="decimal-pad" placeholder="170" value={heightCm} onChangeText={setHeightCm} accessibilityLabel={t.heightCmA11y} />
                ) : (
                  <>
                    <Input style={{ flex: 1 }} keyboardType="number-pad" placeholder={t.feetPh} value={heightFt} onChangeText={setHeightFt} accessibilityLabel={t.feet} />
                    <Input style={{ flex: 1 }} keyboardType="number-pad" placeholder={t.inchPh} value={heightIn} onChangeText={setHeightIn} accessibilityLabel={t.inches} />
                  </>
                )}
                <UnitBtn label={t.cm} active={unitHeight === 'cm'} onPress={() => setUnitHeight('cm')} />
                <UnitBtn label={t.ft} active={unitHeight === 'ft'} onPress={() => setUnitHeight('ft')} />
              </View>
            </Field>
          </>
        )}

        {step === 2 && (
          <>
            <T v="title">{t.genderAge}</T>
            <Field label={t.gender}>
              <Seg options={[{ label: t.female, value: 'f' as Gender }, { label: t.male, value: 'm' as Gender }]} value={gender} onChange={setGender} />
            </Field>
            <Field label={t.birthDate} hint={birthDate ? undefined : t.needForCalories}>
              <DateInput value={birthDate} onChange={setBirthDate} />
            </Field>
            <Field label={t.nameOptional}>
              <Input placeholder={t.namePh} value={name} onChangeText={setName} autoCapitalize="words" />
            </Field>
          </>
        )}

        {step === 3 && (
          <>
            <T v="title">{t.goal}</T>
            <Field label={t.goalType}>
              <Seg options={(['lose', 'gain', 'maintain'] as GoalType[]).map((v) => ({ label: t.goalSeg[v], value: v }))}
                value={goalType} onChange={setGoalType} />
            </Field>
            {goalType !== 'maintain' && (
              <Field label={t.goalWeightIn(wUnit)}>
                <Input keyboardType="decimal-pad" placeholder={unitWeight === 'kg' ? '65' : '143'} value={goalInput} onChangeText={setGoalInput} />
              </Field>
            )}
            {bmiWarn ? <T v="caption" style={{ color: C.warn, marginTop: -8 }}>{bmiWarn}</T> : null}

            {goalType === 'lose' ? (
              <Field label={t.paceLose}>
                <View style={{ gap: 8 }}>
                  {PACE_VALUES.map((val, idx) => {
                    const i = paceInfo(weightKg, val);
                    return (
                      <RadioRow key={val} checked={paceMode === 'preset' && pace === val}
                        onPress={() => { setPaceMode('preset'); setPace(val); }}
                        label={`${t.paceTiers[idx]} — ${val} ${t.kgWk}${i.pct == null ? '' : ` (~${i.pct.toFixed(2)}%)`}`} />
                    );
                  })}
                  <RadioRow label={t.ownPace} checked={paceMode === 'custom'} onPress={() => { setPaceMode('custom'); setPace(num(paceCustom) || 0.5); }} />
                  {paceMode === 'custom' && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 32 }}>
                      <Input style={{ width: 120 }} keyboardType="decimal-pad" placeholder="0.5" value={paceCustom}
                        onChangeText={(x) => { setPaceCustom(x); setPace(num(x) || 0); }} accessibilityLabel={t.ownPaceA11y} />
                      <T v="caption">{t.kgWk}{(() => { const i = paceInfo(weightKg, pace); return i.pct != null ? ` (~${i.pct.toFixed(2)}%)` : ''; })()}</T>
                    </View>
                  )}
                  <RadioRow label={t.dontSpecify} checked={paceMode === 'none'} onPress={() => { setPaceMode('none'); setPace(null); }} />
                </View>
                {paceWarn ? <T v="caption" style={{ color: C.warn, marginTop: 6 }}>{t.paceWarn}</T> : null}
                <Btn variant="ghost" title={paceInfoOpen ? t.hidePaceInfo : t.paceInfoMore} onPress={() => setPaceInfoOpen((o) => !o)} />
                {paceInfoOpen && (
                  <Glass padding={16}>
                    <T v="caption" style={{ color: 'rgba(255,255,255,0.85)', lineHeight: 20 }}>{t.paceInfo}</T>
                  </Glass>
                )}
              </Field>
            ) : (
              <T v="caption">{t.paceOnlyLose}</T>
            )}
          </>
        )}

        {step === 4 && (
          <>
            <View style={{ gap: 4 }}>
              <T v="title">{t.activityLevel}</T>
              <T v="caption">{t.activityForCalories}</T>
            </View>
            <View style={{ gap: 8 }}>
              <RadioRow label={t.actLong.sedentary} checked={activity === 'sedentary'} onPress={() => setActivity('sedentary')} />
              <RadioRow label={t.actLong.light} checked={activity === 'light'} onPress={() => setActivity('light')} />
              <RadioRow label={t.actLong.moderate} checked={activity === 'moderate'} onPress={() => setActivity('moderate')} />
              <RadioRow label={t.actLong.active} checked={activity === 'active'} onPress={() => setActivity('active')} />
            </View>
          </>
        )}
      </ScrollView>

      {/* Главное действие — в нижней трети экрана */}
      <View style={{ paddingLeft: lay.padL, paddingRight: lay.padR, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 16) + 10 }}>
        {step === 0 && (
          <View style={{ gap: 8 }}>
            {ioMsg ? <T v="caption" style={{ textAlign: 'center', color: C.text }}>{ioMsg}</T> : null}
            <Btn title={t.start} onPress={() => setStep(1)} />
            <Btn title={t.io.onbRestore} variant="ghost" onPress={imp.start} disabled={imp.busy} style={{ alignSelf: "center" }} />
          </View>
        )}
        {step > 0 && step < 4 && <Btn title={t.next} disabled={!canNext} onPress={() => canNext && setStep((s) => s + 1)} />}
        {step === 4 && <Btn title={t.startTracking} onPress={finish} />}
      </View>
    </KeyboardAvoidingView>
  );
}
