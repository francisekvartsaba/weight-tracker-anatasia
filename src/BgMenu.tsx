import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Slider from '@react-native-community/slider';
import { Plus } from 'lucide-react-native';
import { BG_MENU_ORDER, BG_PRESETS } from './Background';
import { useStore, useT } from './store';
import { pickAndKeepImage } from './services';
import { Glass, T } from './ui';
import { C, F } from './theme';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

const SW = 38;

function Swatch({ index }: { index: number }) {
  const p = BG_PRESETS[index];
  if (p.kind === 'image') return <Image source={p.src} style={{ width: SW, height: SW }} resizeMode="cover" />;
  return (
    <Svg width={SW} height={SW}>
      <Defs>
        <LinearGradient id={'s' + index} x1="0" y1="0" x2="1" y2="1">
          {p.stops.map(([o, c]) => <Stop key={o} offset={o} stopColor={c} />)}
        </LinearGradient>
      </Defs>
      <Rect width={SW} height={SW} fill={`url(#s${index})`} />
    </Svg>
  );
}

/** Кнопка ✨ «дизайн» справа сверху и раскрывающийся столбик фонов. */
export function BgMenu({ top, right = 24 }: { top: number; right?: number }) {
  const { settings, updateSettings } = useStore();
  const t = useT();
  const [open, setOpen] = React.useState(false);
  const { height } = useWindowDimensions();
  // Список фонов прокручивается, если не помещается (горизонтальный экран, маленький телефон)
  const listMax = Math.max(120, height - top - 70 - 130);
  const ordered = BG_MENU_ORDER.map((id) => BG_PRESETS.findIndex((p) => p.id === id)).filter((i) => i >= 0)
    .concat(BG_PRESETS.map((_, i) => i).filter((i) => !BG_MENU_ORDER.includes(BG_PRESETS[i].id)));

  const pickCustom = async () => {
    const uri = await pickAndKeepImage('bg');
    if (uri) { updateSettings({ bgMode: 'custom', customBgUri: uri }); setOpen(false); }
  };

  return (
    <View style={{ position: 'absolute', top, right, zIndex: 30, alignItems: 'flex-end' }} pointerEvents="box-none">
      <Pressable onPress={() => setOpen((o) => !o)} accessibilityRole="button" accessibilityLabel={t.changeBg}
        hitSlop={6} style={{ width: 44, alignItems: 'center' }}>
        <View style={{ width: SW, height: SW, borderRadius: SW / 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center',
          backgroundColor: C.glass, borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)' }}>
          <Text style={{ fontSize: 15 }}>✨</Text>
        </View>
        <Text style={{ fontFamily: F.body, fontSize: 11, color: C.text2, marginTop: 2, letterSpacing: 0.4 }}>{t.design}</Text>
      </Pressable>

      {open ? (
        <View style={{ marginTop: 8, alignItems: 'flex-end', gap: 10, marginRight: 3 }}>
          <ScrollView style={{ maxHeight: listMax }} contentContainerStyle={{ alignItems: 'flex-end', gap: 10, padding: 2 }} showsVerticalScrollIndicator={false}>
          {ordered.map((i) => {
            const p = BG_PRESETS[i];
            const active = settings.bgMode === 'preset' && settings.bgIndex === i;
            return (
              <Pressable key={p.id} onPress={() => { updateSettings({ bgMode: 'preset', bgIndex: i }); setOpen(false); }}
                accessibilityRole="button" accessibilityLabel={t.bgA11y(t.bgNames[p.id] ?? p.id)} accessibilityState={{ selected: active }}
                style={[styles.sw, { borderColor: active ? '#ffffff' : 'rgba(255,255,255,0.35)' }]}>
                <Swatch index={i} />
              </Pressable>
            );
          })}
          <Pressable onPress={pickCustom} accessibilityRole="button" accessibilityLabel={t.ownPhoto}
            style={[styles.sw, { borderColor: settings.bgMode === 'custom' ? '#ffffff' : 'rgba(255,255,255,0.35)', backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' }]}>
            {settings.customBgUri
              ? <Image source={{ uri: settings.customBgUri }} style={{ width: SW, height: SW }} />
              : <Plus color={C.text} size={18} strokeWidth={2.75} />}
          </Pressable>
          </ScrollView>
          <Glass padding={12} radius={20} style={{ width: 170, gap: 2 }}>
            <T v="caption">{t.opacity}</T>
            <Slider minimumValue={0} maximumValue={1} step={0.05} value={settings.bgOpacity}
              onSlidingComplete={(v) => updateSettings({ bgOpacity: v })}
              minimumTrackTintColor="#ffffff" maximumTrackTintColor="rgba(255,255,255,0.3)" thumbTintColor="#ffffff"
              accessibilityLabel={t.opacityA11y} style={{ height: 36 }} />
          </Glass>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sw: { width: SW + 4, height: SW + 4, borderRadius: (SW + 4) / 2, borderWidth: 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center',
    shadowColor: '#011a0b', shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } },
});
