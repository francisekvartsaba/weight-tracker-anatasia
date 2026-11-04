import { Platform } from 'react-native';

// Дизайн-токены из README.md (раздел «Дизайн-токены»).
// Палитра Organic (терракота) полностью заменена на зелёную.

export const C = {
  primary: '#28B83F',
  bright: '#53D53C',
  deep: '#075C2A',
  dark: '#03451F',

  accent: '#c8f7b0', // подсветка, активная вкладка, акцентные тексты
  accentSoft: '#e4ffd6',
  warn: '#ffe4a8', // предупреждения

  text: '#FFFFFF',
  text2: 'rgba(255,255,255,0.72)',
  text3: 'rgba(255,255,255,0.50)',

  glass: 'rgba(255,255,255,0.10)',
  glassStrong: 'rgba(255,255,255,0.16)',
  glassBorder: 'rgba(255,255,255,0.20)',
  glassHighlight: 'rgba(255,255,255,0.34)',
  divider: 'rgba(255,255,255,0.20)',
  track: 'rgba(255,255,255,0.16)',
  scrim: 'rgba(3,32,16,0.55)', // затемнение под листами — тонировано под зелёный, не чёрное
} as const;

export const R = { card: 24, hero: 32, sheet: 28, control: 16, pill: 999 } as const;

export const S = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 } as const;

// Figtree не содержит кириллицы, поэтому основной текст — системный шрифт
// (SF Pro на iOS, Roboto на Android), как допускает README: «Тело: Figtree / системный».
const SYSTEM = Platform.select({ web: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', default: undefined });
export const F = {
  heading: 'Unbounded_500Medium',
  headingBold: 'Unbounded_700Bold',
  body: SYSTEM,
  bodySemi: SYSTEM,
} as const;
/** Вес начертания для полужирного системного текста. */
export const SEMI = { fontWeight: '600' as const };

// Шкала: 13 подписи, 15 основной, 20 значения, 24 заголовки, 56 KPI
export const FS = { caption: 13, body: 15, value: 20, title: 24, kpi: 56 } as const;

export const tabular = { fontVariant: ['tabular-nums' as const] };

// Тень тонирована под зелёный фон, а не чисто чёрная
export const shadowCard = {
  shadowColor: '#011a0b',
  shadowOpacity: 0.22,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 8 },
  elevation: 0,
};

export const TABBAR_HEIGHT = 64;
