// Окно согласия с политикой конфиденциальности при первом запуске (требование AppGallery, правило 7.5).
// Показывается один раз, до онбординга; «Не принимаю» закрывает приложение.
import React, { useEffect, useState } from 'react';
import { BackHandler, Linking, Platform, Pressable } from 'react-native';
import { privacyUrlFor } from './config';
import { useStore, useT } from './store';
import { Dialog, T } from './ui';
import { C } from './theme';

export function PrivacyConsent() {
  const { loaded, settings, updateSettings, lang } = useStore();
  const t = useT();
  const [declined, setDeclined] = useState(false);
  // Ждём окончания заставки (~1.2 с), чтобы окно не перекрыло анимацию запуска
  const [afterIntro, setAfterIntro] = useState(false);
  useEffect(() => { const id = setTimeout(() => setAfterIntro(true), 1600); return () => clearTimeout(id); }, []);
  if (!loaded || !afterIntro || settings.privacyAccepted) return null;
  const decline = () => {
    if (Platform.OS === 'android') BackHandler.exitApp();
    else setDeclined(true);
  };
  return (
    <Dialog visible title={t.consent.title} body={declined ? t.consent.declined : t.consent.body} onClose={() => {}}
      actions={[
        { title: t.consent.decline, variant: 'secondary', onPress: decline },
        { title: t.consent.accept, onPress: () => updateSettings({ privacyAccepted: true }) },
      ]}>
      <Pressable onPress={() => Linking.openURL(privacyUrlFor(lang)).catch(() => {})} accessibilityRole="link" hitSlop={8}>
        <T v="body" style={{ color: C.accent, textDecorationLine: 'underline' }}>{t.consent.read}</T>
      </Pressable>
    </Dialog>
  );
}
