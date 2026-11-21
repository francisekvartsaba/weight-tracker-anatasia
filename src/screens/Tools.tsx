import React, { useState } from 'react';
import { Image, Linking, Pressable, View } from 'react-native';
import { Archive, BookOpen, CalendarHeart, Calculator, ChevronRight, Download, Gauge, ImagePlus, Images, Leaf, Ruler, Upload } from 'lucide-react-native';
import { CycleTool } from './Cycle';
import { SOURCES } from '../sources';
import { useDerived } from '../derived';
import { useFmt, useStore, useT } from '../store';
import { BMI_CATEGORIES, MACROS, MacroPreset, activityLabel, age, computeIdeal, fmtDate } from '../logic';
import { exportCSV, pickAndKeepImage } from '../services';
import { exportBackup } from '../backup';
import { useImportFlow } from '../ImportFlow';
import { BackHeader, Btn, Divider, Glass, Row, Seg, T, Toggle } from '../ui';
import { C, F, R, tabular } from '../theme';

export type ToolView = null | 'calories' | 'ideal' | 'bmi' | 'measure' | 'beforeafter' | 'cycle' | 'export' | 'sources';


const LIST: { key: Exclude<ToolView, null>; Icon: typeof Calculator }[] = [
  { key: 'calories', Icon: Calculator },
  { key: 'ideal', Icon: Leaf },
  { key: 'bmi', Icon: Gauge },
  { key: 'measure', Icon: Ruler },
  { key: 'beforeafter', Icon: Images },
  { key: 'cycle', Icon: CalendarHeart },
  { key: 'export', Icon: Download },
  { key: 'sources', Icon: BookOpen },
];

const NeedHeight = () => { const t = useT(); return <Glass><T v="body">{t.needHeight}</T></Glass>; };

export function Tools({ view, setView, onAddMeasure, toast }: { view: ToolView; setView: (v: ToolView) => void; onAddMeasure: () => void; toast: (m: string) => void }) {
  const d = useDerived();
  const f = useFmt();
  const t = useT();
  const { measurements, photos, setPhotos, settings, updateSettings } = useStore();
  const [macro, setMacro] = useState<MacroPreset>('balanced');
  const back = () => setView(null);
  const p = d.p;

  if (view === null)
    return (
      <View style={{ gap: 10 }}>
        <T v="title" style={{ marginBottom: 6 }}>{t.toolsTitle}</T>
        {LIST.filter((it) => it.key !== 'cycle' || p.gender === 'f' || settings.cycleEnabled).map((it) => (
          <Glass key={it.key} padding={16} onPress={() => setView(it.key)} accessibilityLabel={t.toolNames[it.key]}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 28 }}>
            <it.Icon color={C.accent} size={20} strokeWidth={2.75} />
            <T v="body" style={{ flex: 1 }}>{t.toolNames[it.key]}</T>
            <ChevronRight color={C.text3} size={18} strokeWidth={2.75} />
          </Glass>
        ))}
      </View>
    );

  if (view === 'cycle') return <CycleTool onBack={back} toast={toast} />;

  if (view === 'sources')
    return (
      <View style={{ gap: 10 }}>
        <BackHeader title={t.sourcesTitle} onBack={back} />
        <T v="caption">{t.sourcesNote}</T>
        {SOURCES.map((s) => (
          <Glass key={s.url} padding={20} onPress={() => Linking.openURL(s.url)} accessibilityLabel={s.key ? t[s.key] : s.title} style={{ gap: 4 }}>
            <T v="caption" style={{ color: C.text3 }}>{t.sourceTopics[s.topic]}</T>
            <T v="body">{s.key ? t[s.key] : s.title}</T>
          </Glass>
        ))}
      </View>
    );

  if (view === 'calories') {
    const r = MACROS[macro];
    const cal = d.cal;
    return (
      <View style={{ gap: 12 }}>
        <BackHeader title={t.calTitle} onBack={back} />
        {!cal ? <NeedHeight /> : (
          <>
            <Glass style={{ gap: 10 }}>
              <Line label={t.bmr} value={`${cal.bmr} ${t.kcal}`} />
              <Line label={t.tdee(activityLabel(p.activity))} value={`${cal.tdee} ${t.kcal}`} />
              <Divider />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <T v="h2" style={{ fontSize: 15 }}>{t.recommendedCal}</T>
                <T v="h2" style={{ fontSize: 15, color: C.accent, ...tabular }}>{cal.target} {t.kcal}</T>
              </View>
              {cal.floored ? <T v="caption" style={{ color: C.warn }}>{t.calFloored(cal.minCal)}</T> : null}
              <T v="caption" style={{ color: C.text3 }}>{t.calBasis(f.w(cal.weight), f.h(p.height), cal.age)}</T>
            </Glass>
            <Glass padding={0} style={{ gap: 0 }}>
              <Row first title={t.calShowHome} sub={t.calShowHomeSub}
                right={<Toggle label={t.calShowHome} value={settings.showCaloriesHome} onChange={(v) => updateSettings({ showCaloriesHome: v })} />} />
            </Glass>
            <Glass padding={16} style={{ borderColor: C.warn }}>
              <T v="caption" style={{ color: C.text, lineHeight: 19 }}>{t.calDisclaimer}</T>
            </Glass>
            <T v="label">{t.macroRatio}</T>
            <Seg options={[{ label: t.macroBalanced, value: 'balanced' as MacroPreset }, { label: t.macroProtein, value: 'highprotein' as MacroPreset }, { label: t.macroLowCarb, value: 'lowcarb' as MacroPreset }]}
              value={macro} onChange={setMacro} />
            <Glass style={{ flexDirection: 'row' }}>
              <Mini label={t.protein} value={`${Math.round((cal.target * r[0]) / 4)} ${t.gram}`} />
              <Mini label={t.fat} value={`${Math.round((cal.target * r[1]) / 9)} ${t.gram}`} />
              <Mini label={t.carbs} value={`${Math.round((cal.target * r[2]) / 4)} ${t.gram}`} />
            </Glass>
            <T v="caption">{t.activityHint}</T>
          </>
        )}
      </View>
    );
  }

  if (view === 'ideal') {
    const ideal = computeIdeal(p);
    return (
      <View style={{ gap: 12 }}>
        <BackHeader title={t.idealTitle} onBack={back} />
        {!ideal ? <NeedHeight /> : (
          <>
            <Glass style={{ alignItems: 'center', gap: 6 }}>
              <T v="caption">{t.byFormulas}</T>
              <T v="kpi" style={{ fontSize: 32, lineHeight: 40 }}>{f.w(ideal.avg)}</T>
              <T v="caption" style={tabular}>{t.healthyRange(f.w(ideal.low), f.w(ideal.high))}</T>
            </Glass>
            <T v="caption">{t.idealNote}</T>
          </>
        )}
      </View>
    );
  }

  if (view === 'bmi') {
    if (d.bmiNow == null || !d.bmiCat) return (<View style={{ gap: 12 }}><BackHeader title={t.bmiTitle} onBack={back} /><NeedHeight /></View>);
    const left = Math.max(2, Math.min(98, ((d.bmiNow - 14) / (42 - 14)) * 100));
    const a = age(p.birthDate);
    return (
      <View style={{ gap: 12 }}>
        <BackHeader title={t.bmiTitle} onBack={back} />
        <Glass style={{ gap: 16 }} padding={20}>
          <View style={{ height: 8, borderRadius: R.pill, flexDirection: 'row', overflow: 'visible' }}>
            {/* шкала 14–42: ниже нормы / норма / избыток / ожирение */}
            <View style={{ flex: 4.5, backgroundColor: '#c3e7ff', borderTopLeftRadius: 4, borderBottomLeftRadius: 4 }} />
            <View style={{ flex: 6.4, backgroundColor: '#53D53C' }} />
            <View style={{ flex: 5, backgroundColor: '#ffe4a8' }} />
            <View style={{ flex: 12.1, backgroundColor: '#ffbf73', borderTopRightRadius: 4, borderBottomRightRadius: 4 }} />
            <View style={{ position: 'absolute', top: -5, left: `${left}%`, marginLeft: -9, width: 18, height: 18, borderRadius: 9, backgroundColor: C.deep, borderWidth: 3, borderColor: '#ffffff' }} />
          </View>
          <View style={{ alignItems: 'center' }}>
            <T v="kpi" style={{ fontSize: 32, lineHeight: 40 }}>{d.bmiNow.toFixed(1)}</T>
            <T v="body" style={{ fontFamily: F.body, fontWeight: '600', color: d.bmiCat.color }}>{d.bmiCat.label}</T>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
            <T v="caption">{a} {t.years(a)}</T><T v="caption">{f.h(p.height)}</T><T v="caption">{f.w(d.current)}</T>
          </View>
        </Glass>
        <Glass padding={16} style={{ gap: 0 }}>
          {BMI_CATEGORIES.map((c, i) => {
            const on = c.label === d.bmiCat!.label;
            return (
              <View key={c.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40, borderTopWidth: i ? 1 : 0, borderTopColor: C.divider }}>
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.color }} />
                <T v="caption" style={{ flex: 1, color: on ? C.text : C.text2, fontFamily: F.body, fontWeight: on ? '600' : '400' }}>{c.label}</T>
                <T v="caption" style={tabular}>{c.range}</T>
              </View>
            );
          })}
        </Glass>
      </View>
    );
  }

  if (view === 'measure') {
    const sm = measurements.slice().sort((a, b) => (a.date < b.date ? -1 : 1));
    const last = sm[sm.length - 1];
    const cm = (v?: number) => (v != null ? v.toFixed(1) + ' ' + t.cm : '—');
    return (
      <View style={{ gap: 12 }}>
        <BackHeader title={t.bodyMeasures} onBack={back} />
        <Glass style={{ flexDirection: 'row' }}>
          <Mini label={t.waist} value={cm(last?.waist)} />
          <Mini label={t.chest} value={cm(last?.chest)} />
          <Mini label={t.hip} value={cm(last?.hip)} />
        </Glass>
        <Btn title={t.addMeasures} onPress={onAddMeasure} />
        {sm.length === 0 ? <T v="caption" style={{ textAlign: 'center' }}>{t.noMeasures}</T> : null}
        {sm.slice().reverse().map((m) => (
          <Glass key={m.id} padding={14} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
            <T v="caption">{fmtDate(m.date)}</T>
            <T v="caption" style={{ color: C.text, flexShrink: 1, textAlign: 'right', ...tabular }}>
              {[m.waist != null ? t.waist + ' ' + m.waist.toFixed(1) : null, m.chest != null ? t.chest + ' ' + m.chest.toFixed(1) : null, m.hip != null ? t.hip + ' ' + m.hip.toFixed(1) : null].filter(Boolean).join(' · ')}
            </T>
          </Glass>
        ))}
      </View>
    );
  }

  if (view === 'beforeafter') {
    const slot = (key: 'before' | 'after', label: string) => (
      <View style={{ flex: 1, gap: 6 }}>
        <T v="caption" style={{ textAlign: 'center' }}>{label}</T>
        <Pressable onPress={async () => { const uri = await pickAndKeepImage(key); if (uri) setPhotos({ [key]: uri }); }}
          accessibilityRole="button" accessibilityLabel={t.pickPhotoA11y(label)}
          style={{ height: 240, borderRadius: 20, overflow: 'hidden', backgroundColor: C.glass, borderWidth: 1, borderColor: C.glassBorder, borderStyle: photos[key] ? 'solid' : 'dashed', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          {photos[key] ? <Image source={{ uri: photos[key]! }} style={{ width: '100%', height: '100%' }} resizeMode="cover" /> : (
            <>
              <ImagePlus color={C.text2} size={26} strokeWidth={2.75} />
              <T v="caption">{t.photoOf(label)}</T>
            </>
          )}
        </Pressable>
      </View>
    );
    return (
      <View style={{ gap: 12 }}>
        <BackHeader title={t.toolNames.beforeafter} onBack={back} />
        <View style={{ flexDirection: 'row', gap: 10 }}>{slot('before', t.before)}{slot('after', t.after)}</View>
        <T v="caption" style={{ textAlign: 'center' }}>{t.photosNote}</T>
      </View>
    );
  }

  // export & import
  return <ExportImport onBack={back} toast={toast} />;
}

function ExportImport({ onBack, toast }: { onBack: () => void; toast: (m: string) => void }) {
  const t = useT();
  const d = useDerived();
  const store = useStore();
  const imp = useImportFlow('app', toast);
  const saveBackup = async () => {
    try {
      const r = await exportBackup(store, t.io.backupDialog);
      toast(r === 'unavailable' ? t.shareUnavailable : r === 'downloaded' ? t.io.backupDownloaded : t.io.backupReady);
    } catch { toast(t.io.backupFailed); }
  };
  return (
    <View style={{ gap: 12 }}>
      <BackHeader title={t.exportTitle} onBack={onBack} />
      <Glass style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Archive color={C.accent} size={22} strokeWidth={2.75} />
          <T v="h2" style={{ flex: 1 }}>{t.io.backupTitle}</T>
        </View>
        <T v="caption">{t.io.backupText}</T>
        <T v="caption" style={{ color: C.text3 }}>{t.io.backupNote}</T>
        <Btn title={t.io.saveBackup} onPress={saveBackup} disabled={!store.profile} />
        <Btn title={t.io.restore} variant="secondary" onPress={imp.start} disabled={imp.busy}
          icon={<Upload color={C.text} size={18} strokeWidth={2.75} />} />
        <T v="caption" style={{ color: C.text3 }}>{t.io.restoreHint}</T>
      </Glass>
      <Glass style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Download color={C.accent} size={22} strokeWidth={2.75} />
          <T v="h2" style={{ flex: 1 }}>{t.io.csvTitle}</T>
        </View>
        <T v="caption">{t.readyToExport(d.sorted.length)}</T>
        <Btn title={t.downloadCsv} variant="secondary" disabled={!d.sorted.length}
          onPress={async () => {
            try { const r = await exportCSV(d.sorted); toast(r === 'unavailable' ? t.shareUnavailable : r === 'downloaded' ? t.csvDownloaded : t.csvReady); }
            catch { toast(t.csvFailed); }
          }} />
      </Glass>
      {imp.dialogs}
    </View>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <T v="caption" style={{ flexShrink: 1 }}>{label}</T>
      <T v="body" style={tabular}>{value}</T>
    </View>
  );
}
function Mini({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <T v="caption">{label}</T>
      <T v="h2" style={{ fontSize: 15, ...tabular }} numberOfLines={1} adjustsFontSizeToFit>{value}</T>
    </View>
  );
}

