import React from 'react';
import { ImageBackground, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { Settings } from './store';

type Radial = { cx: string; cy: string; r: string; color: string; opacity: number };
type Preset =
  | { id: string; kind: 'image'; src: number }
  | { id: string; kind: 'gradient'; angle: [string, string, string, string]; stops: [string, string][]; radials: Radial[] };

// Те же варианты, что в прототипе (BG_OPTIONS)
export const BG_PRESETS: Preset[] = [
  { id: 'green', kind: 'image', src: require('../assets/bg/bg-green.jpg') },
  { id: 'red', kind: 'image', src: require('../assets/bg/bg-red.jpg') },
  { id: 'blue', kind: 'image', src: require('../assets/bg/bg-blue.jpg') },
  {
    id: 'techno', kind: 'gradient', angle: ['0.2', '0', '0.8', '1'],
    stops: [['0', '#0a0e27'], ['0.45', '#150a35'], ['1', '#020712']],
    radials: [
      { cx: '15%', cy: '10%', r: '40%', color: '#00ffe1', opacity: 0.35 },
      { cx: '90%', cy: '20%', r: '45%', color: '#a050ff', opacity: 0.35 },
      { cx: '100%', cy: '90%', r: '50%', color: '#00b4ff', opacity: 0.3 },
    ],
  },
  {
    id: 'anime', kind: 'gradient', angle: ['0.2', '0', '0.8', '1'],
    stops: [['0', '#ff8fd6'], ['0.45', '#8f7cf7'], ['1', '#4fc3ff']],
    radials: [
      { cx: '20%', cy: '15%', r: '42%', color: '#ffb4e6', opacity: 0.55 },
      { cx: '85%', cy: '10%', r: '45%', color: '#8cbeff', opacity: 0.5 },
      { cx: '80%', cy: '85%', r: '50%', color: '#ffdc8c', opacity: 0.4 },
    ],
  },
  // Новые варианты добавлены в конец, чтобы сохранённый bgIndex у пользователей не сдвинулся
  { id: 'anime-girls', kind: 'image', src: require('../assets/bg/bg-anime-girls.jpg') },
  { id: 'knight-cat', kind: 'image', src: require('../assets/bg/bg-knight-cat.jpg') },
  { id: 'golden', kind: 'image', src: require('../assets/bg/bg-golden.jpg') },
  { id: 'swan', kind: 'image', src: require('../assets/bg/bg-swan.jpg') },
  { id: 'rain-kitten', kind: 'image', src: require('../assets/bg/bg-rain-kitten.jpg') },
  { id: 'night-window', kind: 'image', src: require('../assets/bg/bg-night-window.jpg') },
];

/** Порядок в меню фонов: сначала картинки, затем цветовые фоны. Индексы в BG_PRESETS не меняем — по ним хранится выбор. */
export const BG_MENU_ORDER: string[] = ['golden', 'swan', 'rain-kitten', 'night-window', 'knight-cat', 'green', 'red', 'blue', 'techno', 'anime', 'anime-girls'];

/** Базовый зелёный градиент из README (запасной, когда фото не задано). */
const FALLBACK = {
  stops: [['0', '#58D83E'], ['0.38', '#24AD3B'], ['0.7', '#087333'], ['1', '#03451F']] as [string, string][],
};

function GradientBg({ stops, radials, angle = ['0.1', '0', '0.9', '1'] }: { stops: [string, string][]; radials: Radial[]; angle?: string[] }) {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id="lg" x1={angle[0]} y1={angle[1]} x2={angle[2]} y2={angle[3]}>
          {stops.map(([o, c]) => <Stop key={o} offset={o} stopColor={c} />)}
        </LinearGradient>
        {radials.map((r, i) => (
          <RadialGradient key={i} id={'rg' + i} cx={r.cx} cy={r.cy} r={r.r} fx={r.cx} fy={r.cy} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={r.color} stopOpacity={r.opacity} />
            <Stop offset="1" stopColor={r.color} stopOpacity={0} />
          </RadialGradient>
        ))}
      </Defs>
      <Rect width="100%" height="100%" fill="url(#lg)" />
      {radials.map((_, i) => <Rect key={i} width="100%" height="100%" fill={`url(#rg${i})`} />)}
    </Svg>
  );
}

export function BackgroundLayer({ settings }: { settings: Settings }) {
  const dim = 1 - (settings.bgOpacity ?? 1);
  let content: React.ReactNode;
  if (settings.bgMode === 'custom' && settings.customBgUri) {
    content = <ImageBackground source={{ uri: settings.customBgUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />;
  } else {
    const p = BG_PRESETS[settings.bgIndex] || BG_PRESETS[0];
    content = p.kind === 'image'
      ? <ImageBackground source={p.src} style={StyleSheet.absoluteFill} resizeMode="cover" />
      : <GradientBg stops={p.stops} radials={p.radials} angle={p.angle} />;
  }
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <GradientBg stops={FALLBACK.stops} radials={[{ cx: '0%', cy: '0%', r: '50%', color: '#78ff64', opacity: 0.35 }]} />
      {content}
      {dim > 0 ? <View style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(0,0,0,${dim})` }]} /> : null}
    </View>
  );
}
