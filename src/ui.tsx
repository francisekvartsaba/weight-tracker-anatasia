import React, { createContext, useContext, useEffect, useRef } from 'react';
import {
  Animated, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleProp, StyleSheet, Switch, Text, TextInput,
  TextInputProps, TextStyle, View, ViewStyle,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, X } from 'lucide-react-native';
import { C, F, FS, R, S, shadowCard, tabular } from './theme';
import { SHEET_MAX } from './layout';
import { useT } from './store';

// ---------------------------------------------------------------------------
// Стекло. На Android blur требует BlurTargetView вокруг фона — ref приходит через контекст.
export const BlurTargetCtx = createContext<React.RefObject<React.ComponentRef<typeof View> | null> | null>(null);

export function GlassFill({ radius, strong, intensity = 40, inModal }: { radius: number; strong?: boolean; intensity?: number; inModal?: boolean }) {
  const target = useContext(BlurTargetCtx);
  const androidProps =
    Platform.OS === 'android'
      ? inModal || !target
        ? { blurMethod: 'none' as const }
        : { blurMethod: 'dimezisBlurViewSdk31Plus' as const, blurTarget: target }
      : {};
  return (
    <>
      <BlurView intensity={intensity} tint="default" style={[StyleSheet.absoluteFill, { borderRadius: radius }]} {...androidProps} />
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius: radius,
            backgroundColor: strong ? C.glassStrong : C.glass,
            borderWidth: 1,
            borderColor: C.glassBorder,
            borderTopColor: C.glassHighlight, // аналог inset 0 1px 0 rgba(255,255,255,.18)
          },
        ]}
      />
    </>
  );
}

interface GlassProps {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  radius?: number;
  padding?: number;
  strong?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  shadow?: boolean;
}

export function Glass({ children, style, radius = R.card, padding = S.xl, strong, onPress, accessibilityLabel, shadow = true }: GlassProps) {
  const inner = (
    <View style={[{ borderRadius: radius, overflow: 'hidden' }]}>
      <GlassFill radius={radius} strong={strong} />
      <View style={[{ padding, gap: S.s }, style]}>{children}</View>
    </View>
  );
  const outer = [{ borderRadius: radius }, shadow ? shadowCard : null];
  if (onPress)
    return (
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [outer, pressed && { opacity: 0.82, transform: [{ scale: 0.99 }] }]}>
        {inner}
      </Pressable>
    );
  return <View style={outer}>{inner}</View>;
}

// ---------------------------------------------------------------------------
// Текст
type TV = 'caption' | 'body' | 'value' | 'title' | 'kpi' | 'h2' | 'label';
const tStyles: Record<TV, TextStyle> = {
  caption: { fontFamily: F.body, fontSize: FS.caption, lineHeight: 18, color: C.text2 },
  label: { fontFamily: F.body, fontSize: FS.caption, lineHeight: 18, color: C.text2 },
  body: { fontFamily: F.body, fontSize: FS.body, lineHeight: 22, color: C.text },
  value: { fontFamily: F.heading, fontSize: FS.value, lineHeight: 26, color: C.text, ...tabular },
  h2: { fontFamily: F.heading, fontSize: FS.value, lineHeight: 26, color: C.text },
  title: { fontFamily: F.heading, fontSize: FS.title, lineHeight: 30, color: C.text, letterSpacing: -0.2 },
  kpi: { fontFamily: F.heading, fontSize: FS.kpi, lineHeight: 60, color: C.text, letterSpacing: -1, ...tabular },
};
export function T({ v = 'body', style, children, ...rest }: { v?: TV; style?: StyleProp<TextStyle>; children?: React.ReactNode } & React.ComponentProps<typeof Text>) {
  return <Text {...rest} style={[tStyles[v], style]}>{children}</Text>;
}

// ---------------------------------------------------------------------------
// Кнопки
export function Btn({ title, onPress, variant = 'primary', disabled, style, icon, accessibilityLabel }: {
  title?: string; onPress?: () => void; variant?: 'primary' | 'secondary' | 'ghost' | 'light'; disabled?: boolean;
  style?: StyleProp<ViewStyle>; icon?: React.ReactNode; accessibilityLabel?: string;
}) {
  const bg = variant === 'primary' ? C.primary : variant === 'secondary' ? C.glassStrong : variant === 'light' ? '#ffffff' : 'transparent';
  const fg = variant === 'light' ? C.deep : variant === 'ghost' ? C.accent : C.text;
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      accessibilityLabel={accessibilityLabel || title}
      hitSlop={4}
      style={({ pressed }) => [
        {
          minHeight: variant === 'ghost' ? 44 : 52, borderRadius: R.pill, paddingHorizontal: variant === 'ghost' ? 0 : 20,
          alignItems: 'center', justifyContent: variant === 'ghost' ? 'flex-start' : 'center', flexDirection: 'row', gap: 8, backgroundColor: bg,
        },
        variant === 'primary' && { borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)', shadowColor: C.bright, shadowOpacity: 0.45, shadowRadius: 14, shadowOffset: { width: 0, height: 4 } },
        variant === 'secondary' && { borderWidth: 1, borderColor: C.glassBorder },
        disabled && { opacity: 0.45 },
        pressed && !disabled && { opacity: 0.8, transform: [{ scale: 0.98 }] },
        style,
      ]}
    >
      {icon}
      {title ? <Text style={{ fontFamily: variant === 'ghost' ? F.body : F.heading, fontSize: variant === 'ghost' ? FS.caption : 15, color: fg }}>{title}</Text> : null}
    </Pressable>
  );
}

/** Маленькая квадратная/пилюльная кнопка выбора (кг / lb). */
export function UnitBtn({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: active }}
      style={{ minWidth: 52, minHeight: 48, paddingHorizontal: 12, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center',
        backgroundColor: active ? C.primary : C.glass, borderWidth: 1, borderColor: active ? 'rgba(255,255,255,0.28)' : C.glassBorder }}>
      <Text style={{ fontFamily: F.heading, fontSize: 14, color: C.text }}>{label}</Text>
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Сегмент
export function Seg<V extends string | number>({ options, value, onChange, style }: {
  options: { label: string; value: V }[]; value: V | null; onChange: (v: V) => void; style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ flexDirection: 'row', borderRadius: R.pill, padding: 4, backgroundColor: C.glass, borderWidth: 1, borderColor: C.glassBorder, gap: 4 }, style]}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable key={String(o.value)} onPress={() => onChange(o.value)} accessibilityRole="button" accessibilityState={{ selected: active }}
            style={{ flex: 1, minHeight: 40, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8,
              backgroundColor: active ? C.primary : 'transparent' }}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.body, fontWeight: active ? '600' : '400', fontSize: FS.caption, color: C.text, ...tabular }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Поля
export function Field({ label, hint, children, style }: { label?: string; hint?: string; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ gap: 6 }, style]}>
      {label ? <T v="label">{label}</T> : null}
      {children}
      {hint ? <T v="caption">{hint}</T> : null}
    </View>
  );
}

export function Input(props: TextInputProps & { big?: boolean; ref?: React.Ref<React.ComponentRef<typeof TextInput>> }) {
  const { style, big, ...rest } = props;
  return (
    <TextInput
      placeholderTextColor={C.text3}
      selectionColor={C.accent}
      cursorColor={C.accent}
      keyboardAppearance="dark"
      {...rest}
      style={[
        { minHeight: 48, borderRadius: R.pill, paddingHorizontal: 18, backgroundColor: C.glass, borderWidth: 1, borderColor: C.glassBorder,
          color: C.text, fontFamily: big ? F.heading : F.body, fontSize: big ? 20 : FS.body, minWidth: 0, ...tabular },
          Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
        style,
      ]}
    />
  );
}

/** Ввод даты тремя полями ДД / ММ / ГГГГ — работает одинаково на iOS, Android и в вебе. */
export function DateInput({ value, onChange }: { value: string; onChange: (iso: string) => void }) {
  const t = useT();
  const [y, m, d] = value ? value.split('-') : ['', '', ''];
  const [dd, setDd] = React.useState(d || '');
  const [mm, setMm] = React.useState(m || '');
  const [yy, setYy] = React.useState(y || '');
  const mRef = useRef<React.ComponentRef<typeof TextInput>>(null), yRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  useEffect(() => {
    const di = parseInt(dd, 10), mi = parseInt(mm, 10), yi = parseInt(yy, 10);
    const now = new Date().getFullYear();
    if (yy.length === 4 && yi > 1900 && yi <= now && mi >= 1 && mi <= 12 && di >= 1 && di <= new Date(yi, mi, 0).getDate()) {
      onChange(`${yy}-${String(mi).padStart(2, '0')}-${String(di).padStart(2, '0')}`);
    } else if (value) onChange('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dd, mm, yy]);
  const only = (s: string, n: number) => s.replace(/\D/g, '').slice(0, n);
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <Input style={{ flex: 1, minWidth: 0, textAlign: 'center' }} keyboardType="number-pad" placeholder={t.dd} value={dd} accessibilityLabel={t.day}
        onChangeText={(t) => { const v = only(t, 2); setDd(v); if (v.length === 2) mRef.current?.focus(); }} />
      <Input ref={mRef} style={{ flex: 1, minWidth: 0, textAlign: 'center' }} keyboardType="number-pad" placeholder={t.mm} value={mm} accessibilityLabel={t.month}
        onChangeText={(t) => { const v = only(t, 2); setMm(v); if (v.length === 2) yRef.current?.focus(); }} />
      <Input ref={yRef} style={{ flex: 1.4, minWidth: 0, textAlign: 'center' }} keyboardType="number-pad" placeholder={t.yyyy} value={yy} accessibilityLabel={t.year}
        onChangeText={(t) => setYy(only(t, 4))} />
    </View>
  );
}

export function RadioRow({ label, checked, onPress, sub }: { label: string; checked: boolean; onPress: () => void; sub?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked }}
      style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10, borderRadius: R.control,
        backgroundColor: checked ? 'rgba(255,255,255,0.16)' : C.glass, borderWidth: 1, borderColor: checked ? 'rgba(200,247,176,0.55)' : C.glassBorder }}>
      <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: checked ? C.accent : 'rgba(255,255,255,0.5)', alignItems: 'center', justifyContent: 'center' }}>
        {checked ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: C.accent }} /> : null}
      </View>
      <View style={{ flex: 1 }}>
        <T v="body" style={tabular}>{label}</T>
        {sub ? <T v="caption">{sub}</T> : null}
      </View>
    </Pressable>
  );
}

export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <Switch value={value} onValueChange={onChange} accessibilityLabel={label}
      trackColor={{ false: 'rgba(255,255,255,0.22)', true: C.primary }} thumbColor="#ffffff" ios_backgroundColor="rgba(255,255,255,0.22)" />
  );
}

export function Tag({ text, bg = 'rgba(255,255,255,0.14)', fg = C.text, border }: { text: string; bg?: string; fg?: string; border?: string }) {
  return (
    <View style={{ paddingHorizontal: 12, paddingVertical: 4, borderRadius: R.pill, backgroundColor: bg, borderWidth: border ? 1 : 0, borderColor: border }}>
      <Text style={{ fontFamily: F.body, fontWeight: '600', fontSize: 12, color: fg }}>{text}</Text>
    </View>
  );
}

export const Divider = ({ style }: { style?: StyleProp<ViewStyle> }) => <View style={[{ height: StyleSheet.hairlineWidth * 2, backgroundColor: C.divider }, style]} />;

export function BackHeader({ title, onBack }: { title: string; onBack: () => void }) {
  const t = useT();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: -10 }}>
      <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel={t.back} hitSlop={6}
        style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
        <ChevronLeft color={C.text} size={28} strokeWidth={2.75} />
      </Pressable>
      <T v="h2">{title}</T>
    </View>
  );
}

export function Row({ title, sub, right, onPress, first }: { title: string; sub?: string; right?: React.ReactNode; onPress?: () => void; first?: boolean }) {
  const content = (
    <View style={{ minHeight: 56, paddingHorizontal: 20, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12,
      borderTopWidth: first ? 0 : StyleSheet.hairlineWidth * 2, borderTopColor: C.divider }}>
      <View style={{ flex: 1 }}>
        <T v="body">{title}</T>
        {sub ? <T v="caption">{sub}</T> : null}
      </View>
      {right}
    </View>
  );
  return onPress ? <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => pressed && { opacity: 0.7 }}>{content}</Pressable> : content;
}

// ---------------------------------------------------------------------------
// Модальные листы и диалоги
export function Sheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const t = useT();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: C.scrim }]} onPress={onClose} accessibilityLabel={t.close} />
        <View style={{ borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet, overflow: 'hidden', width: '100%', maxWidth: SHEET_MAX, alignSelf: 'center', maxHeight: '94%' }}>
          <BlurView intensity={60} tint="dark" style={StyleSheet.absoluteFill} {...(Platform.OS === 'android' ? { blurMethod: 'none' as const } : {})} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: Platform.OS === 'android' ? 'rgba(7,72,36,0.94)' : 'rgba(255,255,255,0.10)', borderTopWidth: 1, borderColor: C.glassHighlight, borderTopLeftRadius: R.sheet, borderTopRightRadius: R.sheet }]} />
          <ScrollView bounces={false} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
            contentContainerStyle={{ padding: S.xl, paddingBottom: S.xl + insets.bottom, gap: S.l }}>
            <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.35)', marginTop: -8 }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <T v="h2">{title}</T>
              <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t.close} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 }}>
                <X color={C.text2} size={22} strokeWidth={2.75} />
              </Pressable>
            </View>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Dialog({ visible, title, body, onClose, actions, children, after }: {
  visible: boolean; title: string; body?: string; onClose: () => void; children?: React.ReactNode; after?: React.ReactNode;
  actions: { title: string; onPress: () => void; variant?: 'primary' | 'secondary' }[];
}) {
  const t = useT();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: S.xl }}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: C.scrim }]} onPress={onClose} accessibilityLabel={t.close} />
        <View style={{ width: '100%', maxWidth: 420, borderRadius: R.sheet, overflow: 'hidden' }}>
          <BlurView intensity={60} tint="dark" style={StyleSheet.absoluteFill} {...(Platform.OS === 'android' ? { blurMethod: 'none' as const } : {})} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: Platform.OS === 'android' ? 'rgba(7,72,36,0.94)' : 'rgba(255,255,255,0.10)', borderWidth: 1, borderColor: C.glassBorder, borderTopColor: C.glassHighlight, borderRadius: R.sheet }]} />
          <View style={{ padding: S.xl, gap: S.l }}>
            <T v="h2">{title}</T>
            {body ? <T v="body" style={{ color: C.text2 }}>{body}</T> : null}
            {children}
            <View style={{ flexDirection: 'row', gap: S.s }}>
              {actions.map((a) => <Btn key={a.title} title={a.title} onPress={a.onPress} variant={a.variant || 'primary'} style={{ flex: 1 }} />)}
            </View>
            {after}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Toast({ msg, bottom }: { msg: string | null; bottom: number }) {
  const op = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(op, { toValue: msg ? 1 : 0, duration: 180, useNativeDriver: true }).start(); }, [msg, op]);
  if (!msg) return null;
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', bottom, alignSelf: 'center', opacity: op, borderRadius: R.pill, overflow: 'hidden', zIndex: 50 }}>
      <BlurView intensity={50} tint="dark" style={StyleSheet.absoluteFill} {...(Platform.OS === 'android' ? { blurMethod: 'none' as const } : {})} />
      <View style={{ paddingHorizontal: 18, paddingVertical: 10, backgroundColor: Platform.OS === 'android' ? 'rgba(3,40,18,0.9)' : 'rgba(3,40,18,0.35)', borderWidth: 1, borderColor: C.glassBorder, borderRadius: R.pill }}>
        <Text style={{ fontFamily: F.body, fontSize: FS.caption, color: C.text }}>{msg}</Text>
      </View>
    </Animated.View>
  );
}

/** Полоса прогресса высотой 8. */
export function Bar({ pct, glow, dim }: { pct: number; glow?: boolean; dim?: boolean }) {
  return (
    <View style={{ height: 8, borderRadius: R.pill, backgroundColor: C.track, overflow: glow ? 'visible' : 'hidden' }}>
      <View style={[{ height: 8, borderRadius: R.pill, width: `${Math.max(0, Math.min(100, pct))}%`, backgroundColor: dim ? 'rgba(255,255,255,0.5)' : '#ffffff' },
        glow && { shadowColor: '#ffffff', shadowOpacity: 0.6, shadowRadius: 8, shadowOffset: { width: 0, height: 0 } }]} />
    </View>
  );
}

export const screenPad = { paddingHorizontal: 20, paddingTop: 18 } as const;
