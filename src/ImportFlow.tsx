// Общий сценарий «Загрузить из файла»: выбрать файл → разобрать → спросить, что делать → применить.
import React, { useState } from 'react';
import { Backup, mergeEntries, parseImport, pickTextFile } from './backup';
import { Entry, fmtDate } from './logic';
import { useStore, useT } from './store';
import { Btn, Dialog } from './ui';

type Pending = null | { kind: 'backup'; backup: Backup } | { kind: 'csv'; entries: Entry[] };

/**
 * mode 'app' — в работающем приложении: копию восстанавливаем после подтверждения, CSV — «добавить или заменить».
 * mode 'onboarding' — при первом запуске данных ещё нет: применяем сразу, без вопросов.
 */
export function useImportFlow(mode: 'app' | 'onboarding', toast: (m: string) => void, onCsvLoaded?: (n: number) => void) {
  const t = useT();
  const { entries, restoreBackup, replaceEntries } = useStore();
  const [pending, setPending] = useState<Pending>(null);
  const [busy, setBusy] = useState(false);

  const start = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const text = await pickTextFile();
      if (text == null) return;
      const parsed = parseImport(text);
      if (parsed.kind === 'invalid') { toast(t.io.invalid); return; }
      // Копия без профиля — по сути просто записи
      const asCsv = parsed.kind === 'csv' ? parsed.entries : !parsed.backup.profile ? parsed.backup.entries : null;
      if (mode === 'onboarding') {
        if (asCsv) { replaceEntries(asCsv); toast(t.io.imported(asCsv.length, t.records(asCsv.length))); onCsvLoaded?.(asCsv.length); }
        else if (parsed.kind === 'backup') { restoreBackup(parsed.backup); toast(t.io.restored); }
        return;
      }
      if (asCsv) setPending({ kind: 'csv', entries: asCsv });
      else if (parsed.kind === 'backup') setPending({ kind: 'backup', backup: parsed.backup });
    } catch {
      toast(t.io.readFailed);
    } finally {
      setBusy(false);
    }
  };

  const close = () => setPending(null);
  const n = pending?.kind === 'csv' ? pending.entries.length : pending?.kind === 'backup' ? pending.backup.entries.length : 0;
  const date = pending?.kind === 'backup' && pending.backup.exportedAt ? fmtDate(pending.backup.exportedAt.slice(0, 10), true) : '';

  const dialogs = (
    <>
      <Dialog visible={pending?.kind === 'backup'} title={t.io.restoreTitle} onClose={close}
        body={t.io.restoreBody(date, n, t.records(n))}
        actions={[
          { title: t.cancel, variant: 'secondary', onPress: close },
          { title: t.io.restoreBtn, onPress: () => { if (pending?.kind === 'backup') restoreBackup(pending.backup); close(); toast(t.io.restored); } },
        ]} />
      <Dialog visible={pending?.kind === 'csv'} title={t.io.csvTitleDlg(n, t.records(n))} onClose={close} body={t.io.csvBody}
        after={<Btn variant="ghost" title={t.cancel} onPress={close} style={{ alignSelf: "center" }} />}
        actions={[
          { title: t.io.add, variant: 'secondary', onPress: () => { if (pending?.kind === 'csv') replaceEntries(mergeEntries(entries, pending.entries)); close(); toast(t.io.imported(n, t.records(n))); } },
          { title: t.io.replace, variant: 'secondary', onPress: () => { if (pending?.kind === 'csv') replaceEntries(pending.entries); close(); toast(t.io.imported(n, t.records(n))); } },
        ]} />
    </>
  );
  return { start, busy, dialogs };
}
