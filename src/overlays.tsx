import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useFmt, useStore, useT } from './store';
import { fmtDate, num } from './logic';
import { Btn, Dialog, Field, Input, Sheet, T } from './ui';
import { C } from './theme';

export type Overlay = null | { kind: 'measure' } | { kind: 'edit'; id: string } | { kind: 'pin' };

export function Overlays({ overlay, setOverlay, toast }: { overlay: Overlay; setOverlay: (o: Overlay) => void; toast: (m: string) => void }) {
  const close = () => setOverlay(null);
  return (
    <>
      <MeasureEntry visible={overlay?.kind === 'measure'} onClose={close} toast={toast} />
      <EditEntry id={overlay?.kind === 'edit' ? overlay.id : null} onClose={close} />
      <PinSetup visible={overlay?.kind === 'pin'} onClose={close} toast={toast} />
    </>
  );
}

function MeasureEntry({ visible, onClose, toast }: { visible: boolean; onClose: () => void; toast: (m: string) => void }) {
  const { addTodayMeasurement } = useStore();
  const t = useT();
  const [waist, setWaist] = useState('');
  const [chest, setChest] = useState('');
  const [hip, setHip] = useState('');
  useEffect(() => { if (visible) { setWaist(''); setChest(''); setHip(''); } }, [visible]);
  const save = () => {
    const m = { waist: num(waist), chest: num(chest), hip: num(hip) };
    if (!(m.waist > 0) && !(m.chest > 0) && !(m.hip > 0)) { toast(t.fillOneField); return; }
    addTodayMeasurement({ waist: m.waist > 0 ? m.waist : undefined, chest: m.chest > 0 ? m.chest : undefined, hip: m.hip > 0 ? m.hip : undefined });
    onClose();
    toast(t.measuresSaved);
  };
  return (
    <Sheet visible={visible} title={t.bodyMeasures} onClose={onClose}>
      <Field label={`${t.waist} (${t.cm})`}><Input keyboardType="decimal-pad" value={waist} onChangeText={setWaist} /></Field>
      <Field label={`${t.chest} (${t.cm})`}><Input keyboardType="decimal-pad" value={chest} onChangeText={setChest} /></Field>
      <Field label={`${t.hip} (${t.cm})`}><Input keyboardType="decimal-pad" value={hip} onChangeText={setHip} /></Field>
      <Btn title={t.save} onPress={save} />
    </Sheet>
  );
}

function EditEntry({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { entries, editEntry, deleteEntry } = useStore();
  const t = useT();
  const f = useFmt();
  const e = id ? entries.find((x) => x.id === id) : null;
  const [w, setW] = useState('');
  useEffect(() => { if (e) setW(f.wNum(e.weight)); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [id]);
  return (
    <Sheet visible={!!e} title={e ? fmtDate(e.date, true) : ''} onClose={onClose}>
      <Field label={t.weightIn(f.unit)}><Input big keyboardType="decimal-pad" value={w} onChangeText={setW} /></Field>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Btn variant="secondary" title={t.del} style={{ flex: 1 }} onPress={() => { if (e) deleteEntry(e.id); onClose(); }} />
        <Btn title={t.save} style={{ flex: 1 }} onPress={() => { const v = num(w); if (e && v > 0) editEntry(e.id, f.toKg(v)); onClose(); }} />
      </View>
    </Sheet>
  );
}

function PinSetup({ visible, onClose, toast }: { visible: boolean; onClose: () => void; toast: (m: string) => void }) {
  const { updateSettings } = useStore();
  const t = useT();
  const [stage, setStage] = useState<1 | 2>(1);
  const [first, setFirst] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState(false);
  useEffect(() => { if (visible) { setStage(1); setFirst(''); setConfirm(''); setError(false); } }, [visible]);
  const clean = (t: string) => t.replace(/\D/g, '').slice(0, 4);
  const next = () => {
    if (stage === 1) { if (first.length === 4) setStage(2); return; }
    if (confirm.length === 4 && confirm === first) { updateSettings({ pinEnabled: true, pin: first }); onClose(); toast(t.pinSet); }
    else { setError(true); setConfirm(''); }
  };
  return (
    <Dialog visible={visible} title={stage === 1 ? t.pinCreate : t.pinRepeat} onClose={onClose}
      actions={[{ title: t.cancel, variant: 'secondary', onPress: onClose }, { title: t.next, onPress: next }]}>
      <Input key={stage} big secureTextEntry keyboardType="number-pad" maxLength={4} autoFocus accessibilityLabel={t.pin}
        value={stage === 1 ? first : confirm} onChangeText={(t) => (stage === 1 ? setFirst(clean(t)) : setConfirm(clean(t)))}
        style={{ textAlign: 'center', letterSpacing: 10, fontSize: 24 }} />
      {error ? <T v="caption" style={{ color: C.warn }}>{t.pinMismatch}</T> : null}
    </Dialog>
  );
}
