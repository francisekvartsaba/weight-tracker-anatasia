// Анимация запуска: иконка «оживает» — линия графика прорисовывается, точки появляются, зелёная точка
// пульсирует, росток распускается, затем карточка раскрывается в приложение.
// ~1.2 с, идёт параллельно загрузке шрифтов и данных; касание — пропустить; «Уменьшить движение» — только плавное появление.
// Монтируется один раз при холодном старте, при возврате из фона не повторяется.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useT } from './store';

// Подписка «заставка закончилась» — например, чтобы экран PIN не открывал клавиатуру поверх анимации
let introFinished = false;
const introListeners = new Set<() => void>();
export function afterIntro(cb: () => void): () => void {
  if (introFinished) { cb(); return () => {}; }
  introListeners.add(cb);
  return () => { introListeners.delete(cb); };
}
const finishIntro = () => { introFinished = true; introListeners.forEach((f) => f()); introListeners.clear(); };

export const INTRO_BG = '#131C26'; // совпадает с фоном системной заставки (app.json → expo-splash-screen)
const S = 168; // размер карточки, dp

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// Точки графика из иконки (система координат карточки 0..100)
const PTS: [number, number][] = [[4, 30], [23.4, 43], [44, 40.8], [63.9, 53.5], [89.8, 62.9]];

/** Сглаженная кривая через точки (Catmull-Rom → кубические Безье), её длина и доли длины в точках. */
function buildCurve(pts: [number, number][]) {
  let d = `M${pts[0][0]},${pts[0][1]}`;
  const segs: [number, number][][] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1: [number, number] = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: [number, number] = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(2)},${c1[1].toFixed(2)} ${c2[0].toFixed(2)},${c2[1].toFixed(2)} ${p2[0]},${p2[1]}`;
    segs.push([p1, c1, c2, p2]);
  }
  const bez = (s: [number, number][], t: number) => {
    const u = 1 - t;
    return [0, 1].map((k) => u * u * u * s[0][k] + 3 * u * u * t * s[1][k] + 3 * u * t * t * s[2][k] + t * t * t * s[3][k]);
  };
  const cum = [0];
  let total = 0;
  segs.forEach((s) => {
    let prev = bez(s, 0);
    for (let j = 1; j <= 24; j++) { const p = bez(s, j / 24); total += Math.hypot(p[0] - prev[0], p[1] - prev[1]); prev = p; }
    cum.push(total);
  });
  // Заливка под линией — от края до края карточки
  const last = pts[pts.length - 1];
  const area = `M0,100 L0,${pts[0][1] - 2} L${pts[0][0]},${pts[0][1]}${d.slice(d.indexOf(' C'))} L100,${last[1] + 3} L100,100 Z`;
  return { d, area, length: total, fractions: cum.map((c) => c / total) };
}

export function Intro({ ready }: { ready: boolean }) {
  const t = useT();
  const curve = useMemo(() => buildCurve(PTS), []);
  const [gone, setGone] = useState(false);
  const [animDone, setAnimDone] = useState(false);
  const [reduce, setReduce] = useState(false);
  const exiting = useRef(false);

  const cardIn = useRef(new Animated.Value(0)).current; // появление карточки (native)
  const exit = useRef(new Animated.Value(0)).current; // раскрытие в приложение (native)
  const draw = useRef(new Animated.Value(0)).current; // прорисовка линии (JS — свойства SVG)
  const leaf = useRef(new Animated.Value(0)).current; // росток (native)
  const pulse = useRef(new Animated.Value(0)).current; // пульс зелёной точки (JS)
  const main = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((r) => {
      if (!alive) return;
      if (r) {
        setReduce(true);
        draw.setValue(1); leaf.setValue(1); pulse.setValue(1);
        Animated.timing(cardIn, { toValue: 1, duration: 200, useNativeDriver: true }).start(() => setAnimDone(true));
        return;
      }
      main.current = Animated.parallel([
        Animated.timing(cardIn, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.sequence([
          Animated.delay(120),
          Animated.timing(draw, { toValue: 1, duration: 680, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
          Animated.timing(pulse, { toValue: 1, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: false }),
        ]),
        Animated.sequence([
          Animated.delay(470),
          Animated.spring(leaf, { toValue: 1, friction: 6, tension: 90, useNativeDriver: true }),
        ]),
      ]);
      main.current.start(({ finished }) => { if (finished && alive) setAnimDone(true); });
    });
    return () => { alive = false; main.current?.stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runExit = () => {
    if (exiting.current) return;
    exiting.current = true;
    Animated.timing(exit, { toValue: 1, duration: reduce ? 220 : 380, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => { setGone(true); finishIntro(); });
  };

  useEffect(() => { if (animDone && ready) runExit(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [animDone, ready]);

  // Касание — пропустить: дорисовываем мгновенно и раскрываем
  const skip = () => {
    main.current?.stop();
    draw.setValue(1); leaf.setValue(1); pulse.setValue(1); cardIn.setValue(1);
    runExit();
  };

  if (gone) return null;

  const [lx, ly] = PTS[PTS.length - 1];
  const dotOpacity = (i: number) => {
    const f = curve.fractions[i];
    return draw.interpolate({ inputRange: [Math.max(0, f - 0.04), Math.min(1, f + 0.04) + 0.0001], outputRange: [0, 1], extrapolate: 'clamp' });
  };
  const overlayOpacity = exit.interpolate({ inputRange: [0, 0.35, 1], outputRange: [1, 1, 0] });
  const cardScale = Animated.multiply(
    cardIn.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }),
    exit.interpolate({ inputRange: [0, 1], outputRange: [1, reduce ? 1 : 3.2] }),
  );
  const cardOpacity = Animated.multiply(cardIn, exit.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 0.25, 0] }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: INTRO_BG, opacity: overlayOpacity, zIndex: 1000, elevation: 1000, alignItems: 'center', justifyContent: 'center' }]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={skip} accessibilityRole="button" accessibilityLabel={`${t.appName}. ${t.skipIntro}`} />
      <Animated.View pointerEvents="none" style={{ width: S, height: S, borderRadius: S * 0.22, overflow: 'hidden', opacity: cardOpacity, transform: [{ scale: cardScale }],
        borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)' }}>
        <Svg width={S} height={S} viewBox="0 0 100 100">
          <Defs>
            <LinearGradient id="card" x1="0" y1="0" x2="0.3" y2="1">
              <Stop offset="0" stopColor="#1E2833" />
              <Stop offset="0.55" stopColor="#0F1B26" />
              <Stop offset="1" stopColor="#124746" />
            </LinearGradient>
            <RadialGradient id="glow" cx="6" cy="2" r="38" fx="6" fy="2" gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor="#F2B76B" stopOpacity="0.22" />
              <Stop offset="1" stopColor="#F2B76B" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="100" fill="url(#card)" />
          <Rect x="0" y="0" width="100" height="100" fill="url(#glow)" />
          <Path d="M0,80 C28,70 58,94 100,79 L100,100 L0,100 Z" fill="rgba(110,220,205,0.10)" />
          <Path d="M0,80 C28,70 58,94 100,79" fill="none" stroke="rgba(160,240,225,0.22)" strokeWidth={0.6} />
        </Svg>
        {/* заливка под линией открывается слева направо вместе с линией */}
        <Animated.View style={{ position: 'absolute', left: 0, top: 0, height: S, overflow: 'hidden',
          // край заливки идёт за кончиком линии (по точкам графика), в конце — на всю ширину
          width: draw.interpolate({ inputRange: curve.fractions, outputRange: PTS.map(([x], i) => (i === PTS.length - 1 ? S : (x / 100) * S)) }) }}>
          <Svg width={S} height={S} viewBox="0 0 100 100">
            <Defs>
              <LinearGradient id="area" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#2FBF71" stopOpacity="0.45" />
                <Stop offset="1" stopColor="#2FBF71" stopOpacity="0.02" />
              </LinearGradient>
            </Defs>
            <Path d={curve.area} fill="url(#area)" />
          </Svg>
        </Animated.View>
        <Svg width={S} height={S} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="line" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#F6D9A0" />
              <Stop offset="0.5" stopColor="#E9F7D8" />
              <Stop offset="1" stopColor="#53D53C" />
            </LinearGradient>
          </Defs>
          <AnimatedPath d={curve.d} fill="none" stroke="url(#line)" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round"
            strokeDasharray={`${curve.length} ${curve.length}`}
            strokeDashoffset={draw.interpolate({ inputRange: [0, 1], outputRange: [curve.length, 0] })} />
          {PTS.slice(0, -1).map(([x, y], i) => (
            <AnimatedCircle key={i} cx={x} cy={y} r={2.1} fill="#FFFDF5" stroke="rgba(255,255,255,0.6)" strokeWidth={0.6} opacity={dotOpacity(i)} />
          ))}
          {/* пульс и финальная зелёная точка */}
          <AnimatedCircle cx={lx} cy={ly} fill="none" stroke="#53D53C" strokeWidth={0.8}
            r={pulse.interpolate({ inputRange: [0, 1], outputRange: [3.4, 11] })}
            opacity={pulse.interpolate({ inputRange: [0, 0.05, 1], outputRange: [0, 0.8, 0] })} />
          <AnimatedCircle cx={lx} cy={ly} r={3.6} fill="#2BD45F" stroke="#FFFFFF" strokeWidth={1.1} opacity={dotOpacity(PTS.length - 1)} />
        </Svg>
        {/* росток */}
        <Animated.View style={{ position: 'absolute', left: S * 0.48 - 15, top: S * 0.08, width: 30, height: 30, opacity: leaf,
          transform: [{ translateY: leaf.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }, { scale: leaf.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }] }}>
          <Svg width={30} height={30} viewBox="0 0 30 30">
            <Defs>
              <LinearGradient id="leafG" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#E9C189" />
                <Stop offset="1" stopColor="#A9773F" />
              </LinearGradient>
            </Defs>
            <Path d="M15 27 C 8.5 25 4.5 19 3.5 12 C 9.5 13 13.5 18.5 15 27 Z" fill="url(#leafG)" />
            <Path d="M15 27 C 15.5 17 20.5 9.5 27.5 6.5 C 28 16 23 23.5 15 27 Z" fill="url(#leafG)" />
            <Path d="M15 27 L15 29.5" stroke="#A9773F" strokeWidth={1.2} strokeLinecap="round" />
          </Svg>
        </Animated.View>
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 1, backgroundColor: 'rgba(255,255,255,0.35)' }} />
      </Animated.View>
    </Animated.View>
  );
}
