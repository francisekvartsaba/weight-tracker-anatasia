// Окно «Отправить данные в ИИ-сервис»: предпросмотр сводки и системное «Поделиться».
import React, { useMemo, useState } from 'react';
import { ScrollView, Share, View } from 'react-native';
import { useDerived } from './derived';
import { useFmt, useStore, useT } from './store';
import { cycleStatus } from './logic';
import { buildAiSummary } from './aiSummary';
import { Btn, Sheet, T, Toggle } from './ui';
import { C, F } from './theme';

export function AiShareSheet({ visible, onClose, toast }: { visible: boolean; onClose: () => void; toast: (m: string) => void }) {
  const d = useDerived();
  const f = useFmt();
  const t = useT();
  const [personal, setPersonal] = useState(true);
  const { settings } = useStore();
  const text = useMemo(() => (visible ? buildAiSummary(d, f, t, personal, cycleStatus(settings)) : ''), [visible, d, f, t, personal, settings]);

  const share = async () => {
    try {
      await Share.share({ message: text, title: t.aiShareTitle });
    } catch {
      toast(t.aiShareFailed);
    }
  };

  return (
    <Sheet visible={visible} title={t.aiShareTitle} onClose={onClose}>
      <T v="caption" style={{ lineHeight: 19 }}>{t.aiShareHint}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44 }}>
        <T v="body" style={{ flex: 1 }}>{t.aiIncludePersonal}</T>
        <Toggle label={t.aiIncludePersonal} value={personal} onChange={setPersonal} />
      </View>
      <View style={{ maxHeight: 260, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.22)', borderWidth: 1, borderColor: C.glassBorder }}>
        <ScrollView contentContainerStyle={{ padding: 14 }} nestedScrollEnabled>
          <T v="caption" selectable style={{ color: C.text, fontFamily: F.body, fontSize: 12, lineHeight: 18 }}>{text}</T>
        </ScrollView>
      </View>
      <Btn title={t.aiShareBtn} onPress={share} />
    </Sheet>
  );
}
