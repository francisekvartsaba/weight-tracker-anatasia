import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChartLine, House, Plus, SlidersVertical, Wrench } from 'lucide-react-native';
import { GlassFill } from './ui';
import { useT } from './store';
import { C, F, TABBAR_HEIGHT } from './theme';
import { SHEET_MAX } from './layout';

export type Screen = 'dashboard' | 'graph' | 'tools' | 'settings';
/** Порядок вкладок — для свайпов влево/вправо. */
export const TAB_ORDER: Screen[] = ['dashboard', 'graph', 'tools', 'settings'];

const TABS: { key: Screen; Icon: typeof House }[] = [
  { key: 'dashboard', Icon: House },
  { key: 'graph', Icon: ChartLine },
  { key: 'tools', Icon: Wrench },
  { key: 'settings', Icon: SlidersVertical },
];

/** Стеклянный таб-бар: rgba(255,255,255,0.10) + blur, белые иконки, активная вкладка #c8f7b0. */
export function TabBar({ active, onChange, onAdd }: { active: Screen; onChange: (s: Screen) => void; onAdd: () => void }) {
  const insets = useSafeAreaInsets();
  const t = useT();
  const item = (tab: (typeof TABS)[number]) => {
    const on = tab.key === active;
    const color = on ? C.accent : C.text;
    return (
      <Pressable key={tab.key} onPress={() => onChange(tab.key)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.tabs[tab.key]}
        style={{ flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
        <tab.Icon color={color} size={22} strokeWidth={2.75} />
        <Text numberOfLines={1} style={{ fontFamily: F.body, fontWeight: on ? '600' : '400', fontSize: 12, color: on ? C.accent : C.text2 }}>{t.tabs[tab.key]}</Text>
      </Pressable>
    );
  };
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 20 }} pointerEvents="box-none">
      <View style={{ borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' }}>
        <GlassFill radius={24} intensity={50} />
        <View accessibilityRole="tablist" style={{ height: TABBAR_HEIGHT + insets.bottom, paddingBottom: insets.bottom, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8,
          width: '100%', maxWidth: SHEET_MAX, alignSelf: 'center' }}>
          {item(TABS[0])}
          {item(TABS[1])}
          <View style={{ width: 64 }} />
          {item(TABS[2])}
          {item(TABS[3])}
        </View>
      </View>
      <Pressable onPress={onAdd} accessibilityRole="button" accessibilityLabel={t.addWeight}
        style={({ pressed }) => ({
          position: 'absolute', alignSelf: 'center', top: -22, width: 56, height: 56, borderRadius: 28, backgroundColor: C.primary,
          borderWidth: 3, borderColor: 'rgba(255,255,255,0.55)', alignItems: 'center', justifyContent: 'center',
          shadowColor: C.bright, shadowOpacity: 0.55, shadowRadius: 16, shadowOffset: { width: 0, height: 4 }, elevation: 6,
          transform: [{ scale: pressed ? 0.94 : 1 }],
        })}>
        <Plus color="#ffffff" size={24} strokeWidth={3} />
      </Pressable>
    </View>
  );
}
