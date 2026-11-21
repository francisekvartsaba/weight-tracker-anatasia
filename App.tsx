import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, PanResponder, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { BlurTargetView } from 'expo-blur';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Unbounded_500Medium } from '@expo-google-fonts/unbounded/500Medium';
import { Unbounded_700Bold } from '@expo-google-fonts/unbounded/700Bold';

import { StoreProvider, useStore } from './src/store';
import { BackgroundLayer } from './src/Background';
import { BgMenu } from './src/BgMenu';
import { useLayout } from './src/layout';
import { PrivacyConsent } from './src/PrivacyConsent';
import { INTRO_BG, Intro } from './src/Intro';
import { BlurTargetCtx, Toast } from './src/ui';
import { TabBar, Screen, TAB_ORDER } from './src/TabBar';
import { Overlay, Overlays } from './src/overlays';
import { Onboarding } from './src/screens/Onboarding';
import { PinLock } from './src/screens/PinLock';
import { Dashboard } from './src/screens/Dashboard';
import { Graph } from './src/screens/Graph';
import { ToolView, Tools } from './src/screens/Tools';
import { Settings, SettingsAdvanced } from './src/screens/Settings';
import { C, TABBAR_HEIGHT } from './src/theme';
import { sendAiInterest, syncReminders } from './src/services';
import { installErrorHandlers, onError, takeCrashPending } from './src/errors';
import { ErrorBanner, ErrorBoundary, ErrorReportSheet } from './src/ErrorReport';

// Журнал ошибок: перехват как можно раньше
installErrorHandlers();

export default function App() {
  const [fontsLoaded] = useFonts({ Unbounded_500Medium, Unbounded_700Bold });
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <StatusBar style="light" />
        <ErrorBoundary>{fontsLoaded ? <Root /> : <View style={{ flex: 1, backgroundColor: INTRO_BG }} />}</ErrorBoundary>
        <IntroGate fontsLoaded={fontsLoaded} />
      </StoreProvider>
    </SafeAreaProvider>
  );
}

/** Анимация запуска: раскрывается, когда загружены шрифты и данные. */
function IntroGate({ fontsLoaded }: { fontsLoaded: boolean }) {
  const { loaded } = useStore();
  return <Intro ready={fontsLoaded && loaded} />;
}

function Root() {
  const store = useStore();
  const insets = useSafeAreaInsets();
  const bgRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [screen, setScreen] = useState<Screen>('dashboard');
  const [advanced, setAdvanced] = useState(false);
  const [toolView, setToolView] = useState<ToolView>(null);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const [weightEdit, setWeightEdit] = useState(false);
  // Отчёты об ошибках: окно и баннер «Отправить отчёт?» (не чаще одного раза за запуск)
  const [reportOpen, setReportOpen] = useState(false);
  const [errBanner, setErrBanner] = useState<null | 'now' | 'crash'>(null);
  const bannerShown = useRef(false);
  useEffect(() => {
    takeCrashPending().then((p) => { if (p && !bannerShown.current) { bannerShown.current = true; setErrBanner('crash'); } });
    return onError(() => { if (!bannerShown.current) { bannerShown.current = true; setErrBanner('now'); } });
  }, []);
  const { width } = useWindowDimensions();
  const lay = useLayout();

  const toast = useCallback((m: string) => {
    setToastMsg(m);
    if (toastT.current) clearTimeout(toastT.current);
    toastT.current = setTimeout(() => setToastMsg(null), 2200);
  }, []);

  // После сброса данных — заново онбординг и чистое UI-состояние
  useEffect(() => {
    if (!store.profile) { setScreen('dashboard'); setAdvanced(false); setToolView(null); setOverlay(null); setUnlocked(false); setWeightEdit(false); }
  }, [store.profile]);

  useEffect(() => { scrollRef.current?.scrollTo({ y: 0, animated: false }); }, [screen, toolView, advanced]);

  // Голос «Хочу ИИ», не ушедший без сети, досылаем при запуске
  useEffect(() => {
    const pending = store.settings.aiWantPending;
    if (!store.loaded || !pending) return;
    sendAiInterest(pending).then((ok) => { if (ok) store.updateSettings({ aiWantPending: null }); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.loaded]);

  // Тексты напоминаний зависят от языка — пересоздаём их при смене языка
  const firstLang = useRef(true);
  useEffect(() => {
    if (firstLang.current) { firstLang.current = false; return; }
    const st = store.settings;
    if (st.remindersOn) syncReminders(true, st.reminderTime, st.reminderDays).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.lang]);

  const phase = !store.loaded ? 'loading' : !store.profile ? 'onboarding' : store.settings.pinEnabled && !unlocked ? 'pinlock' : 'app';

  const go = (s: Screen) => { setScreen(s); setAdvanced(false); setWeightEdit(false); if (s === 'tools') setToolView(null); };
  // «+» в таб-баре: переходим на Обзор и открываем ввод веса прямо в карточке
  const quickAdd = () => {
    if (screen !== 'dashboard') go('dashboard');
    setWeightEdit(true);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  // Свайп влево/вправо — соседняя вкладка таб-бара
  const swipeX = useRef(new Animated.Value(0)).current;
  const live = useRef({ screen, go, width });
  live.current = { screen, go, width };
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 18 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
    onPanResponderMove: (_, g) => {
      const idx = TAB_ORDER.indexOf(live.current.screen);
      const atEdge = (g.dx > 0 && idx === 0) || (g.dx < 0 && idx === TAB_ORDER.length - 1);
      swipeX.setValue(atEdge ? g.dx * 0.2 : g.dx * 0.6);
    },
    onPanResponderRelease: (_, g) => {
      const { screen: cur, go: goTo, width: w } = live.current;
      const dir = g.dx < 0 ? 1 : -1;
      const next = TAB_ORDER[TAB_ORDER.indexOf(cur) + dir];
      if (next && (Math.abs(g.dx) > w * 0.22 || Math.abs(g.vx) > 0.5)) {
        Animated.timing(swipeX, { toValue: -dir * w * 0.5, duration: 120, useNativeDriver: true }).start(() => {
          goTo(next);
          swipeX.setValue(dir * w * 0.35);
          Animated.spring(swipeX, { toValue: 0, useNativeDriver: true, speed: 18, bounciness: 2 }).start();
        });
      } else {
        Animated.spring(swipeX, { toValue: 0, useNativeDriver: true, speed: 20, bounciness: 4 }).start();
      }
    },
    onPanResponderTerminate: () => { Animated.spring(swipeX, { toValue: 0, useNativeDriver: true }).start(); },
  }), [swipeX]);
  const swipeOpacity = swipeX.interpolate({ inputRange: [-width, 0, width], outputRange: [0.2, 1, 0.2], extrapolate: 'clamp' });

  let content: React.ReactNode = null;
  if (phase === 'app') {
    if (screen === 'dashboard') content = <Dashboard editing={weightEdit} setEditing={setWeightEdit} onMeasure={() => setOverlay({ kind: 'measure' })} toast={toast}
      onOpenBmi={() => { setScreen('tools'); setToolView('bmi'); setWeightEdit(false); }}
      onOpenCalories={() => { setScreen('tools'); setToolView('calories'); setWeightEdit(false); }}
      onOpenCycle={() => { setScreen('tools'); setToolView('cycle'); setWeightEdit(false); }} />;
    else if (screen === 'graph') content = <Graph onEditEntry={(id) => setOverlay({ kind: 'edit', id })} />;
    else if (screen === 'tools') content = <Tools view={toolView} setView={setToolView} onAddMeasure={() => setOverlay({ kind: 'measure' })} toast={toast} />;
    else content = advanced
      ? <SettingsAdvanced onBack={() => setAdvanced(false)} toast={toast} />
      : <Settings onAdvanced={() => setAdvanced(true)} onPinSetup={() => setOverlay({ kind: 'pin' })} onLock={() => setUnlocked(false)} onReportError={() => setReportOpen(true)} toast={toast} />;
  }

  return (
    <BlurTargetCtx.Provider value={bgRef}>
      <View style={{ flex: 1, backgroundColor: C.dark }}>
        <BlurTargetView ref={bgRef} style={StyleSheet.absoluteFill}>
          <BackgroundLayer settings={store.settings} />
        </BlurTargetView>

        {phase === 'loading' && <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color="#fff" /></View>}
        {phase === 'onboarding' && <Onboarding />}
        {phase === 'pinlock' && <View style={{ flex: 1, paddingTop: insets.top }}><PinLock onUnlock={() => setUnlocked(true)} /></View>}

        {phase === 'app' && (
          <>
            <Animated.View style={{ flex: 1, opacity: swipeOpacity, transform: [{ translateX: swipeX }] }} {...pan.panHandlers}>
              <ScrollView ref={scrollRef} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingLeft: lay.padL, paddingRight: lay.padR, paddingTop: insets.top + 18, paddingBottom: TABBAR_HEIGHT + insets.bottom + 48 }}>
                {content}
              </ScrollView>
            </Animated.View>
            <TabBar active={screen} onChange={go} onAdd={quickAdd} />
            <Overlays overlay={overlay} setOverlay={setOverlay} toast={toast} />
          </>
        )}

        {phase !== 'loading' && <BgMenu top={insets.top + 16} right={24 + lay.sideR} />}
        {errBanner ? <ErrorBanner kind={errBanner} onSend={() => { setErrBanner(null); setReportOpen(true); }} onDismiss={() => setErrBanner(null)} /> : null}
        <ErrorReportSheet visible={reportOpen} onClose={() => setReportOpen(false)} toast={toast} />
        <Toast msg={toastMsg} bottom={TABBAR_HEIGHT + insets.bottom + 40} />
        <PrivacyConsent />
      </View>
    </BlurTargetCtx.Provider>
  );
}
