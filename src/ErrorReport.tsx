// Отчёт об ошибке: окно отправки, баннер «Отправить отчёт?» и экран-заглушка при сбое отрисовки.
import React, { useEffect, useState } from 'react';
import { useLayout } from './layout';
import { Linking, Pressable, ScrollView, Share, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bug, X } from 'lucide-react-native';
import { useT } from './store';
import { ErrorRecord, buildErrorReport, clearErrors, errorReportMailto, errorReportSubject, getErrors, recordError } from './errors';
import { tr } from './i18n';
import { Btn, Glass, GlassFill, Input, Sheet, T } from './ui';
import { C, F, FS, R } from './theme';

export function ErrorReportSheet({ visible, onClose, toast }: { visible: boolean; onClose: () => void; toast: (m: string) => void }) {
  const t = useT();
  const e = t.errors;
  const [errors, setErrors] = useState<ErrorRecord[]>([]);
  const [note, setNote] = useState('');
  useEffect(() => { if (visible) { setNote(''); getErrors().then(setErrors); } }, [visible]);
  const report = buildErrorReport(errors, note);

  const sendMail = async () => {
    try { await Linking.openURL(errorReportMailto(report)); onClose(); }
    catch { toast(e.mailFailed); }
  };
  const share = async () => {
    try { await Share.share({ message: report, title: errorReportSubject() }); } catch { /* пользователь закрыл меню */ }
  };

  return (
    <Sheet visible={visible} title={e.title} onClose={onClose}>
      <T v="caption" style={{ lineHeight: 19 }}>{e.hint}</T>
      <Input value={note} onChangeText={setNote} placeholder={e.notePh} multiline maxLength={600}
        style={{ minHeight: 72, borderRadius: R.control, paddingTop: 12, paddingBottom: 12, textAlignVertical: 'top' }} />
      <T v="caption">{e.preview} · {e.count(errors.length)}</T>
      <View style={{ maxHeight: 160, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.22)', borderWidth: 1, borderColor: C.glassBorder }}>
        <ScrollView contentContainerStyle={{ padding: 12 }} nestedScrollEnabled>
          <Text selectable style={{ fontFamily: F.body, fontSize: 11, lineHeight: 16, color: C.text2 }}>{report}</Text>
        </ScrollView>
      </View>
      <Btn title={e.sendEmail} onPress={sendMail} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Btn variant="secondary" title={e.share} style={{ flex: 1 }} onPress={share} />
        <Btn variant="secondary" title={e.clear} style={{ flex: 1 }} disabled={!errors.length}
          onPress={async () => { await clearErrors(); setErrors([]); toast(e.cleared); }} />
      </View>
    </Sheet>
  );
}

/** Баннер сверху: «Произошла ошибка. Отправить отчёт?» */
export function ErrorBanner({ kind, onSend, onDismiss }: { kind: 'now' | 'crash'; onSend: () => void; onDismiss: () => void }) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const lay = useLayout(16);
  return (
    <View style={{ position: 'absolute', left: lay.padL, right: lay.padR, top: insets.top + 8, zIndex: 60, borderRadius: R.card, overflow: 'hidden' }}>
      <GlassFill radius={R.card} strong intensity={60} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, paddingLeft: 16, backgroundColor: 'rgba(3,40,18,0.55)' }}>
        <Bug color={C.warn} size={18} strokeWidth={2.5} />
        <T v="caption" style={{ flex: 1, color: C.text, lineHeight: 18 }}>{kind === 'crash' ? t.errors.bannerCrash : t.errors.bannerNow}</T>
        <Pressable onPress={onSend} accessibilityRole="button" hitSlop={6}
          style={({ pressed }) => ({ minHeight: 36, paddingHorizontal: 14, borderRadius: R.pill, justifyContent: 'center', backgroundColor: C.primary, opacity: pressed ? 0.8 : 1 })}>
          <Text style={{ fontFamily: F.body, fontWeight: '600', fontSize: FS.caption, color: C.text }}>{t.errors.send}</Text>
        </Pressable>
        <Pressable onPress={onDismiss} accessibilityRole="button" accessibilityLabel={t.errors.dismiss} hitSlop={8}
          style={{ width: 36, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <X color={C.text2} size={18} strokeWidth={2.75} />
        </Pressable>
      </View>
    </View>
  );
}

/** Если экран упал при отрисовке — показываем заглушку с отправкой отчёта вместо белого экрана. */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: Error | null; report: boolean }> {
  state = { error: null as Error | null, report: false };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error, info: React.ErrorInfo) { recordError(error, 'render', info.componentStack ?? undefined); }
  render() {
    if (!this.state.error) return this.props.children;
    const e = tr().errors;
    return (
      <View style={{ flex: 1, backgroundColor: C.dark, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
        <Glass style={{ gap: 12, alignSelf: 'stretch' }}>
          <Bug color={C.warn} size={28} strokeWidth={2.5} />
          <T v="h2">{e.crashTitle}</T>
          <T v="body" style={{ color: C.text2 }}>{e.crashText}</T>
          <Btn title={e.sendEmail} onPress={() => this.setState({ report: true })} />
          <Btn variant="secondary" title={e.retry} onPress={() => this.setState({ error: null })} />
        </Glass>
        <ErrorReportSheet visible={this.state.report} onClose={() => this.setState({ report: false })} toast={() => {}} />
      </View>
    );
  }
}
