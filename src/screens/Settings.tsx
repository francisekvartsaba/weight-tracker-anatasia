import React, { useEffect, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { ChevronDown, ChevronRight, CodeXml, ExternalLink, Mail, Send } from 'lucide-react-native';
import { useDerived } from '../derived';
import { useFmt, useStore, useT } from '../store';
import { Activity, Gender, GoalType, age, cmToIn, generateDemo, goalBmiWarning, num, paceInfo, weekdayLabels } from '../logic';
import { remindersSupported, syncReminders } from '../services';
import { BackHeader, Btn, DateInput, Dialog, Field, Glass, Input, RadioRow, Row, Seg, T, Tag, Toggle } from '../ui';
import { LANG_NAMES, LangSetting } from '../i18n';
import { FEEDBACK_EMAIL, privacyUrlFor } from '../config';
import { SOURCES } from '../sources';
import { C, F, FS } from '../theme';

type Open = null | 'profile' | 'goal' | 'units' | 'reminders' | 'language' | 'about';

const CONTACTS = [
  { Icon: Mail, title: 'email', value: FEEDBACK_EMAIL, url: 'mailto:' + FEEDBACK_EMAIL },
  { Icon: Send, title: 'Telegram', value: '@Franzishek', url: 'https://t.me/Franzishek' },
  { Icon: CodeXml, title: 'GitHub', value: 'francisekvartsaba', url: 'https://github.com/francisekvartsaba' },
];

/** Поле ввода, которое сохраняет значение по окончании редактирования. */
function CommitInput({ value, onCommit, ...rest }: { value: string; onCommit: (t: string) => void } & React.ComponentProps<typeof Input>) {
  const [t, setT] = useState(value);
  useEffect(() => setT(value), [value]);
  return <Input {...rest} value={t} onChangeText={setT} onEndEditing={() => onCommit(t)} onBlur={() => onCommit(t)} />;
}

function Section({ title, sub, open, onToggle, children }: { title: string; sub?: string; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <Glass padding={0} style={{ gap: 0 }}>
      <Pressable onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded: open }}
        style={{ minHeight: 60, paddingHorizontal: 20, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <T v="body">{title}</T>
          {sub ? <T v="caption" numberOfLines={1}>{sub}</T> : null}
        </View>
        {open ? <ChevronDown color={C.text3} size={18} strokeWidth={2.75} /> : <ChevronRight color={C.text3} size={18} strokeWidth={2.75} />}
      </Pressable>
      {open ? <View style={{ paddingHorizontal: 20, paddingBottom: 20, gap: 14 }}>{children}</View> : null}
    </Glass>
  );
}

export function Settings({ onAdvanced, onPinSetup, onLock, onReportError, toast }: { onAdvanced: () => void; onPinSetup: () => void; onLock: () => void; onReportError: () => void; toast: (m: string) => void }) {
  const { profile, settings, updateProfile, updateSettings, resetAll, lang } = useStore();
  const d = useDerived();
  const f = useFmt();
  const t = useT();
  const [open, setOpen] = useState<Open>(null);
  const [privacy, setPrivacy] = useState(false);
  const [resetAsk, setResetAsk] = useState(false);
  const p = profile!;
  const tog = (k: Open) => setOpen((o) => (o === k ? null : k));

  const reminders = async (patch: Partial<typeof settings>) => {
    const next = { ...settings, ...patch };
    updateSettings(patch);
    const ok = await syncReminders(next.remindersOn, next.reminderTime, next.reminderDays);
    if (!ok) { toast(remindersSupported ? t.remindersDenied : t.remindersExpoGo); updateSettings({ remindersOn: false }); }
  };

  const a = age(p.birthDate);
  // Рост: в см — одно поле; в футах — футы и дюймы отдельно (5′7″), а не десятичные футы, чтобы не путать 5.6 и 5′6″
  const totalIn = p.height ? Math.round(cmToIn(p.height)) : 0;
  const heightVal = p.height ? String(Math.round(p.height)) : '';
  const heightFt = p.height ? String(Math.floor(totalIn / 12)) : '';
  const heightInch = p.height ? String(totalIn % 12) : '';
  const setFtIn = (ft: number, inch: number) => { const cm = (ft * 12 + inch) * 2.54; if (cm > 50) updateProfile({ height: cm }); };
  const bmiWarn = p.goalType !== 'maintain' ? goalBmiWarning(p.goalWeight, p.height) : null;
  const pct = (v: number) => { const i = paceInfo(d.current, v); return i.pct == null ? '' : `${i.pct.toFixed(1)}%`; };
  const [hh, mm] = settings.reminderTime.split(':');

  return (
    <View style={{ gap: 10 }}>
      <T v="title" style={{ marginBottom: 4 }}>{t.settingsTitle}</T>

      <Section title={t.profile} sub={`${p.name || t.noName} · ${p.gender === 'f' ? t.female : t.male}, ${a} ${t.years(a)} · ${f.h(p.height)}`} open={open === 'profile'} onToggle={() => tog('profile')}>
        <Field label={t.name}><CommitInput value={p.name} onCommit={(v) => updateProfile({ name: v.trim() })} placeholder={t.namePh} /></Field>
        <Field label={t.gender}>
          <Seg options={[{ label: t.female, value: 'f' as Gender }, { label: t.male, value: 'm' as Gender }]} value={p.gender} onChange={(g) => updateProfile({ gender: g })} />
        </Field>
        <Field label={t.birthDate}><DateInput value={p.birthDate} onChange={(iso) => iso && updateProfile({ birthDate: iso })} /></Field>
        <Field label={t.heightIn(settings.unitHeight === 'cm' ? t.cm : t.ftIn)}>
          {settings.unitHeight === 'cm' ? (
            <CommitInput value={heightVal} keyboardType="decimal-pad" placeholder="170"
              onCommit={(x) => { const v = num(x); if (v > 50) updateProfile({ height: v }); }} />
          ) : (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <CommitInput style={{ flex: 1 }} value={heightFt} keyboardType="number-pad" placeholder={t.feetPh} accessibilityLabel={t.feet}
                onCommit={(x) => setFtIn(num(x) || 0, num(heightInch) || 0)} />
              <CommitInput style={{ flex: 1 }} value={heightInch} keyboardType="number-pad" placeholder={t.inchPh} accessibilityLabel={t.inches}
                onCommit={(x) => setFtIn(num(heightFt) || 0, Math.min(11, num(x) || 0))} />
            </View>
          )}
        </Field>
        <Field label={t.activity}>
          <Seg options={(['sedentary', 'light', 'moderate', 'active'] as Activity[]).map((v) => ({ label: t.actShort[v], value: v }))}
            value={p.activity} onChange={(v) => updateProfile({ activity: v })} />
        </Field>
      </Section>

      <Section title={t.goal} open={open === 'goal'} onToggle={() => tog('goal')}
        sub={`${t.goalKind[p.goalType]} · ${f.w(p.goalWeight)}${p.goalType === 'lose' ? ' · ' + (p.pace ? p.pace + ' ' + t.kgWk : t.paceNotSet) : ''}`}>
        <Seg options={(['lose', 'gain', 'maintain'] as GoalType[]).map((v) => ({ label: t.goalSeg[v], value: v }))}
          value={p.goalType} onChange={(g) => updateProfile({ goalType: g, pace: g === 'lose' ? p.pace ?? 0.5 : g === 'gain' ? 0.5 : null, goalWeight: g === 'maintain' && d.current != null ? d.current : p.goalWeight })} />
        {p.goalType !== 'maintain' ? (
          <Field label={t.goalWeightIn(f.unit)}>
            <CommitInput value={p.goalWeight != null ? f.wNum(p.goalWeight) : ''} keyboardType="decimal-pad"
              onCommit={(x) => { const v = num(x); if (v > 0) updateProfile({ goalWeight: f.toKg(v) }); }} />
          </Field>
        ) : null}
        {bmiWarn ? <T v="caption" style={{ color: C.warn }}>{bmiWarn}</T> : null}
        {p.goalType === 'lose' ? (
          <Field label={t.paceKgWk}>
            <Seg options={[{ label: '0.25', value: 0.25 }, { label: '0.5', value: 0.5 }, { label: '0.75', value: 0.75 }, { label: t.none, value: 0 }]}
              value={p.pace ?? 0} onChange={(v) => updateProfile({ pace: v || null })} />
            {d.current != null ? <T v="caption">{t.pctOfBody(pct(0.25), pct(0.5), pct(0.75))}</T> : null}
          </Field>
        ) : <T v="caption">{t.paceOnlyLose}</T>}
        {p.goalType === 'lose' && paceInfo(d.current, p.pace).warn ? <T v="caption" style={{ color: C.warn }}>{t.paceWarn}</T> : null}
      </Section>

      <Section title={t.units} open={open === 'units'} onToggle={() => tog('units')} sub={`${settings.unitWeight === 'kg' ? t.kg : t.lb} · ${settings.unitHeight === 'cm' ? t.cm : t.ftIn}`}>
        <Field label={t.weight}><Seg options={[{ label: t.kg, value: 'kg' as const }, { label: t.lb, value: 'lb' as const }]} value={settings.unitWeight} onChange={(v) => updateSettings({ unitWeight: v })} /></Field>
        <Field label={t.height}><Seg options={[{ label: t.cm, value: 'cm' as const }, { label: t.ftIn, value: 'ft' as const }]} value={settings.unitHeight} onChange={(v) => updateSettings({ unitHeight: v })} /></Field>
      </Section>

      <Section title={t.language} open={open === 'language'} onToggle={() => tog('language')}
        sub={settings.language === 'auto' ? `${t.langAuto} · ${LANG_NAMES[lang]}` : LANG_NAMES[settings.language]}>
        <View style={{ gap: 8 }}>
          {(['auto', 'ru', 'en', 'zh'] as LangSetting[]).map((l) => (
            <RadioRow key={l} label={l === 'auto' ? t.langAuto : LANG_NAMES[l]} checked={settings.language === l}
              onPress={() => updateSettings({ language: l })} />
          ))}
        </View>
      </Section>

      <Section title={t.reminders} open={open === 'reminders'} onToggle={() => tog('reminders')} sub={settings.remindersOn ? t.remindersOn(settings.reminderTime) : t.remindersOff}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T v="body">{t.enable}</T>
          <Toggle label={t.reminders} value={settings.remindersOn} onChange={(v) => reminders({ remindersOn: v })} />
        </View>
        <Field label={t.timeLbl}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <CommitInput value={hh} keyboardType="number-pad" maxLength={2} style={{ width: 72, textAlign: 'center' }} accessibilityLabel={t.hours}
              onCommit={(x) => { const h = Math.min(23, Math.max(0, parseInt(x, 10) || 0)); reminders({ reminderTime: `${String(h).padStart(2, '0')}:${mm}` }); }} />
            <T v="value">:</T>
            <CommitInput value={mm} keyboardType="number-pad" maxLength={2} style={{ width: 72, textAlign: 'center' }} accessibilityLabel={t.minutes}
              onCommit={(x) => { const m = Math.min(59, Math.max(0, parseInt(x, 10) || 0)); reminders({ reminderTime: `${hh}:${String(m).padStart(2, '0')}` }); }} />
          </View>
        </Field>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {weekdayLabels('mon').map((l, i) => {
            const on = settings.reminderDays[i] === 1;
            return (
              <Pressable key={l} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={l}
                onPress={() => { const nd = settings.reminderDays.slice(); nd[i] = nd[i] ? 0 : 1; reminders({ reminderDays: nd }); }}
                style={{ width: 40, height: 44, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.primary : C.glass, borderWidth: 1, borderColor: on ? 'rgba(255,255,255,0.28)' : C.glassBorder }}>
                <Text style={{ fontFamily: F.body, fontSize: FS.caption, color: C.text }}>{l}</Text>
              </Pressable>
            );
          })}
        </View>
      </Section>

      <Glass padding={0} style={{ gap: 0, marginTop: 6 }}>
        <Row first title={t.firstDay} right={
          <Seg style={{ width: 120 }} options={[{ label: t.wdMon[0], value: 'mon' as const }, { label: t.wdMon[6], value: 'sun' as const }]} value={settings.firstDayOfWeek} onChange={(v) => updateSettings({ firstDayOfWeek: v })} />
        } />
      </Glass>

      <Glass padding={0} style={{ gap: 0 }}>
        <Row first title={t.pin} right={
          <Toggle label={t.pin} value={settings.pinEnabled} onChange={(v) => (v ? onPinSetup() : updateSettings({ pinEnabled: false, pin: '' }))} />
        } />
        {settings.pin ? (
          <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingBottom: 16 }}>
            <Btn variant="secondary" title={t.changePin} style={{ flex: 1 }} onPress={onPinSetup} />
            <Btn variant="secondary" title={t.lock} style={{ flex: 1 }} onPress={onLock} />
          </View>
        ) : null}
      </Glass>

      <Glass padding={0} style={{ gap: 0 }}>
        <Row first title={t.profiles} right={<Tag text={t.soon} />} onPress={() => toast(t.profilesSoon)} />
      </Glass>

      <Glass padding={0} style={{ gap: 0 }}>
        <Row first title={t.privacy} right={<ChevronRight color={C.text3} size={18} strokeWidth={2.75} />} onPress={() => setPrivacy(true)} />
        <Row title={t.advanced} right={<ChevronRight color={C.text3} size={18} strokeWidth={2.75} />} onPress={onAdvanced} />
        <Row title={t.errors.settingsRow} sub={t.errors.settingsSub} right={<ChevronRight color={C.text3} size={18} strokeWidth={2.75} />} onPress={onReportError} />
        <Pressable onPress={() => setResetAsk(true)} accessibilityRole="button"
          style={{ minHeight: 56, paddingHorizontal: 20, justifyContent: 'center', borderTopWidth: 1, borderTopColor: C.divider }}>
          <T v="body" style={{ color: C.warn }}>{t.resetAll}</T>
        </Pressable>
      </Glass>

      <Section title={t.about} sub={t.version(Constants.expoConfig?.version ?? '1.0.0')} open={open === 'about'} onToggle={() => tog('about')}>
        <View style={{ gap: 4 }}>
          <Text style={{ fontFamily: F.heading, fontSize: FS.body, color: C.text }}>{t.appName}</Text>
          <T v="caption">{t.version(Constants.expoConfig?.version ?? '1.0.0')}</T>
        </View>
        <T v="body" style={{ color: C.text2 }}>{t.aboutText}</T>
        <T v="caption" style={{ marginTop: 4 }}>{t.contacts}</T>
        <View style={{ gap: 8 }}>
          {CONTACTS.map(({ Icon, title: rawTitle, value, url }) => { const title = rawTitle === 'email' ? t.email : rawTitle; return (
            <Pressable key={title} accessibilityRole="link" accessibilityLabel={`${title}: ${value}`}
              onPress={() => Linking.openURL(url).catch(() => toast(t.linkFailed))}
              style={({ pressed }) => ({ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, borderRadius: 16,
                backgroundColor: C.glass, borderWidth: 1, borderColor: C.glassBorder, opacity: pressed ? 0.75 : 1 })}>
              <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: C.glassStrong }}>
                <Icon color={C.accent} size={18} strokeWidth={2.5} />
              </View>
              <View style={{ flex: 1 }}>
                <T v="caption">{title}</T>
                <T v="body" numberOfLines={1}>{value}</T>
              </View>
              <ChevronRight color={C.text3} size={18} strokeWidth={2.75} />
            </Pressable>
          ); })}
        </View>

        {/* Сноска: исследования, на которых основаны расчёты */}
        <View style={{ marginTop: 6, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.divider, gap: 2 }}>
          <T v="caption">{t.sourcesTitle}</T>
          <T v="caption" style={{ color: C.text3, fontSize: 12, lineHeight: 17, marginBottom: 4 }}>{t.sourcesNote}</T>
          {SOURCES.map((s) => {
            const title = s.key ? t[s.key] : s.title;
            return (
              <Pressable key={s.url} accessibilityRole="link" accessibilityLabel={`${t.sourceTopics[s.topic]}: ${title}`}
                onPress={() => Linking.openURL(s.url).catch(() => toast(t.linkFailed))}
                style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, opacity: pressed ? 0.7 : 1 })}>
                <View style={{ flex: 1 }}>
                  <T v="caption" style={{ color: C.text3, fontSize: 12, lineHeight: 16 }}>{t.sourceTopics[s.topic]}</T>
                  <T v="caption" style={{ color: C.accent, lineHeight: 18 }}>{title}</T>
                </View>
                <ExternalLink color={C.text3} size={14} strokeWidth={2.5} />
              </Pressable>
            );
          })}
        </View>
      </Section>

      <Dialog visible={privacy} title={t.privacy} onClose={() => setPrivacy(false)}
        body={t.privacyText}
        actions={[
          { title: t.privacyFull, variant: 'secondary', onPress: () => { setPrivacy(false); Linking.openURL(privacyUrlFor(lang)).catch(() => toast(t.linkFailed)); } },
          { title: t.gotIt, onPress: () => setPrivacy(false) },
        ]} />
      <Dialog visible={resetAsk} title={t.resetAsk} onClose={() => setResetAsk(false)}
        body={t.resetText}
        actions={[{ title: t.cancel, variant: 'secondary', onPress: () => setResetAsk(false) }, { title: t.reset, onPress: async () => { setResetAsk(false); await syncReminders(false, '09:00', []); await resetAll(); } }]} />
    </View>
  );
}

export function SettingsAdvanced({ onBack, toast }: { onBack: () => void; toast: (m: string) => void }) {
  const { settings, updateSettings, profile, entries, replaceEntries } = useStore();
  const d = useDerived();
  const t = useT();
  const [demoAsk, setDemoAsk] = useState(false);
  const base = d.current ?? profile?.goalWeight ?? 70;
  return (
    <View style={{ gap: 12 }}>
      <BackHeader title={t.advancedTitle} onBack={onBack} />
      <T v="caption" style={{ marginTop: 2 }}>{t.graphTitle}</T>
      <Glass padding={0} style={{ gap: 0 }}>
        <Row first title={t.trendLineOpt} right={<Toggle label={t.trendLineOpt} value={settings.showTrendLine} onChange={(v) => updateSettings({ showTrendLine: v })} />} />
        <Row title={t.fluctOpt} right={<Toggle label={t.fluctOpt} value={settings.showFluctBand} onChange={(v) => updateSettings({ showFluctBand: v })} />} />
        <Row title={t.plateauOpt} right={<Toggle label={t.plateauOpt} value={settings.showPlateau} onChange={(v) => updateSettings({ showPlateau: v })} />} />
      </Glass>
      <T v="caption">{t.integrations}</T>
      <Glass padding={0} style={{ gap: 0 }}>
        <Row first title={t.smartScales} right={<Tag text={t.soon} />} onPress={() => toast(t.scalesSoon)} />
        <Row title={t.aiRecs} right={<Tag text={t.soon} />} onPress={() => toast(t.aiSoon)} />
      </Glass>
      <T v="caption">{t.forDev}</T>
      <Glass padding={0} style={{ gap: 0 }}>
        <Row first title={t.demoFill} sub={t.demoSub} onPress={() => setDemoAsk(true)} />
      </Glass>
      <Dialog visible={demoAsk} title={t.demoAsk} onClose={() => setDemoAsk(false)}
        body={t.demoText(entries.length, base.toFixed(1))}
        actions={[{ title: t.cancel, variant: 'secondary', onPress: () => setDemoAsk(false) },
          { title: t.replace, onPress: () => { replaceEntries(generateDemo(base, profile?.goalType || 'lose')); setDemoAsk(false); toast(t.demoAdded); } }]} />
    </View>
  );
}

