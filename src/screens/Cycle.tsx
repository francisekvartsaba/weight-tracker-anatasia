// Инструмент «Учёт цикла»: включение, отметки начала менструации, длина цикла, текущая фаза и пояснения.
import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { CalendarPlus, Minus, Plus, Trash2 } from 'lucide-react-native';
import { useStore, useT } from '../store';
import { cycleAvgLength, cycleStatus, fmtDate, todayISO } from '../logic';
import { BackHeader, Btn, DateInput, Glass, Row, T, Toggle } from '../ui';
import { C, F, FS, R, tabular } from '../theme';

function Stepper({ value, min, max, onChange, label }: { value: number; min: number; max: number; onChange: (v: number) => void; label: string }) {
  const btn = (Icon: typeof Plus, delta: number, a11y: string) => (
    <Pressable onPress={() => onChange(Math.max(min, Math.min(max, value + delta)))} accessibilityRole="button" accessibilityLabel={a11y}
      disabled={(delta < 0 && value <= min) || (delta > 0 && value >= max)}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: C.glassStrong,
        borderWidth: 1, borderColor: C.glassBorder, opacity: pressed ? 0.7 : 1 })}>
      <Icon color={C.text} size={18} strokeWidth={2.75} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }} accessibilityLabel={`${label}: ${value}`}>
      {btn(Minus, -1, `${label} −1`)}
      <Text style={{ fontFamily: F.heading, fontSize: FS.value, color: C.text, minWidth: 36, textAlign: 'center', ...tabular }}>{value}</Text>
      {btn(Plus, 1, `${label} +1`)}
    </View>
  );
}

export function CycleTool({ onBack, toast }: { onBack: () => void; toast: (m: string) => void }) {
  const { settings, updateSettings } = useStore();
  const t = useT();
  const c = t.cycle;
  const [otherDate, setOtherDate] = useState('');
  const today = todayISO();
  const st = useMemo(() => cycleStatus(settings, today), [settings, today]);
  const avg = cycleAvgLength(settings.cycleStarts, settings.cycleLength);
  const starts = [...settings.cycleStarts].sort().reverse();

  const addStart = (iso: string) => {
    if (!iso || iso > today) { toast(c.badDate); return; }
    if (settings.cycleStarts.includes(iso)) { toast(c.already); return; }
    updateSettings({ cycleStarts: [...settings.cycleStarts, iso].sort(), cycleEnabled: true, cyclePrompted: true });
    toast(c.added);
  };

  return (
    <View style={{ gap: 12 }}>
      <BackHeader title={c.tool} onBack={onBack} />

      <Glass padding={0} style={{ gap: 0 }}>
        <Row first title={c.enable} sub={c.enableSub}
          right={<Toggle label={c.enable} value={settings.cycleEnabled} onChange={(v) => updateSettings({ cycleEnabled: v, cyclePrompted: true })} />} />
      </Glass>
      <T v="caption">{c.privacy}</T>

      {settings.cycleEnabled ? (
        <>
          {st ? (
            <Glass strong style={{ gap: 6 }}>
              <T v="caption">{c.dayOf(st.day, st.length)}</T>
              <T v="h2" style={{ textTransform: 'none' }}>{c.phases[st.phase][0].toUpperCase() + c.phases[st.phase].slice(1)}</T>
              <T v="body" style={{ color: C.text2 }}>{c.phaseInfo[st.phase]}</T>
              <T v="caption" style={{ color: C.text, marginTop: 4 }}>
                {st.late ? c.late(st.late) : c.next(fmtDate(st.nextStart), st.daysToNext)}
              </T>
              {st.normFrom && st.normTo ? <T v="caption" style={{ color: C.accent }}>{c.norm(fmtDate(st.normFrom), fmtDate(st.normTo))}</T> : null}
            </Glass>
          ) : (
            <Glass><T v="body">{c.noStart}</T></Glass>
          )}

          <Btn title={c.startedToday} icon={<CalendarPlus color={C.text} size={18} strokeWidth={2.5} />} onPress={() => addStart(today)} />

          <Glass style={{ gap: 10 }}>
            <T v="caption">{c.otherDate}</T>
            <DateInput value={otherDate} onChange={setOtherDate} />
            <Btn variant="secondary" title={c.add} disabled={!otherDate} onPress={() => { addStart(otherDate); }} />
          </Glass>

          <Glass style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <T v="body" style={{ flex: 1 }}>{c.lengthLbl}</T>
              {avg.fromHistory
                ? <Text style={{ fontFamily: F.heading, fontSize: FS.value, color: C.text, ...tabular }}>{avg.length}</Text>
                : <Stepper label={c.lengthLbl} value={settings.cycleLength} min={21} max={45} onChange={(v) => updateSettings({ cycleLength: v })} />}
            </View>
            <T v="caption">{avg.fromHistory ? c.lengthAuto(avg.length) : c.lengthHint}</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <T v="body" style={{ flex: 1 }}>{c.periodLbl}</T>
              <Stepper label={c.periodLbl} value={settings.periodLength} min={2} max={10} onChange={(v) => updateSettings({ periodLength: v })} />
            </View>
          </Glass>

          {starts.length ? (
            <Glass padding={16} style={{ gap: 0 }}>
              <T v="caption" style={{ marginBottom: 4 }}>{c.history}</T>
              {starts.slice(0, 12).map((iso, i) => (
                <View key={iso} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, borderTopWidth: i ? 1 : 0, borderTopColor: C.divider }}>
                  <T v="body" style={tabular}>{fmtDate(iso, true)}</T>
                  <Pressable onPress={() => updateSettings({ cycleStarts: settings.cycleStarts.filter((x) => x !== iso) })}
                    accessibilityRole="button" accessibilityLabel={`${c.remove}: ${fmtDate(iso, true)}`} hitSlop={6}
                    style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                    <Trash2 color={C.text3} size={18} strokeWidth={2.5} />
                  </Pressable>
                </View>
              ))}
            </Glass>
          ) : null}
        </>
      ) : null}

      <Glass style={{ gap: 8 }}>
        <T v="caption" style={{ color: C.accent }}>{c.howTitle}</T>
        <T v="caption" style={{ color: C.text, lineHeight: 19 }}>{c.howText}</T>
        <View style={{ marginTop: 4, padding: 12, borderRadius: R.control, backgroundColor: 'rgba(255,228,168,0.12)', borderWidth: 1, borderColor: 'rgba(255,228,168,0.35)' }}>
          <T v="caption" style={{ color: C.text, lineHeight: 19 }}>{c.caveat}</T>
        </View>
      </Glass>
    </View>
  );
}
