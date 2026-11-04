import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, TextInput, View } from 'react-native';
import { afterIntro } from '../Intro';
import { Lock } from 'lucide-react-native';
import { useStore, useT } from '../store';
import { Btn, GlassFill, Input, T } from '../ui';
import { C } from '../theme';

export function PinLock({ onUnlock }: { onUnlock: () => void }) {
  const { settings } = useStore();
  const t = useT();
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  // Клавиатуру открываем только после заставки, чтобы она не легла поверх анимации
  useEffect(() => afterIntro(() => setTimeout(() => inputRef.current?.focus(), 50)), []);
  const submit = (value = pin) => {
    if (value === settings.pin) { setError(false); onUnlock(); }
    else { setError(true); setPin(''); }
  };
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 18 }}>
      <View style={{ width: 64, height: 64, borderRadius: 32, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
        <GlassFill radius={32} strong />
        <Lock color={C.accent} size={26} strokeWidth={2.75} />
      </View>
      <T v="title">{t.pinEnter}</T>
      <Input value={pin} secureTextEntry keyboardType="number-pad" maxLength={4} ref={inputRef} big accessibilityLabel={t.pin}
        onChangeText={(t) => { const v = t.replace(/\D/g, '').slice(0, 4); setPin(v); if (v.length === 4) submit(v); }}
        style={{ width: 180, textAlign: 'center', letterSpacing: 12, fontSize: 24 }} />
      {error ? <T v="caption" style={{ color: C.warn }}>{t.pinWrong}</T> : null}
      <Btn title={t.signIn} onPress={() => submit()} style={{ width: 220 }} />
    </KeyboardAvoidingView>
  );
}
