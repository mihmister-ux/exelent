import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { listSuppliers } from "@/db/suppliers";
import type { Supplier } from "@/db/types";
import { supplierOptions } from "@/domain/filter";
import { summarize } from "@/domain/groups";
import { useShelfItems, useToday } from "@/features/shelf/useShelf";

import { ExportBackupCard } from "./ExportBackupCard";
import { ExportDevCard } from "./ExportDevCard";
import { ExportDevReseedDialog } from "./ExportDevReseedDialog";
import { ExportDownloadCard } from "./ExportDownloadCard";
import { ExportInfoBanner } from "./ExportInfoBanner";
import { ExportRestoreDialog } from "./ExportRestoreDialog";
import { useExportActions } from "./useExportActions";

/**
 * Экран «Выгрузить в Excel».
 *
 * Сам экран — только сборка: данные журнала, справочник и три состояния
 * диалогов. Разметка живёт в карточках, действия (сборка файла, копия,
 * восстановление, перечитывание) — в `useExportActions`.
 */
export default function ExportPage() {
  const items = useShelfItems();
  const on = useToday();
  const { hash } = useLocation();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const backupRef = useRef<HTMLDivElement>(null);

  const all = items ?? [];
  const summary = summarize(all, on);
  // Листы книги — по «чистым» поставщикам из справочника, а не по числу
  // «сырых» написаний в позициях.
  const supplierSheets = useMemo(() => supplierOptions(all, suppliers), [all, suppliers]);

  const actions = useExportActions({
    all,
    on,
    suppliers,
    onReseeded: () => setConfirmOpen(false),
    onRestored: () => setRestoreOpen(false),
  });

  // Справочник нужен выгрузке: он задаёт порядок листов и их имена. Ошибку
  // чтения не показываем — без справочника книга всё равно соберётся.
  useEffect(() => {
    let cancelled = false;
    listSuppliers()
      .then((rows) => {
        if (!cancelled) setSuppliers(rows);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  // Переход из «Ещё» → «Резервная копия» идёт по адресу /export#backup — это
  // сработает и из своей шторки, и с любого экрана. После загрузки страницы
  // прокручиваем к блоку копии. Классических якорей в HashRouter нет (хеш уже
  // занят маршрутом), поэтому якорь читаем сами.
  useEffect(() => {
    if (hash !== "#backup") return;
    const target = backupRef.current;
    if (!target) return;
    // Даём ленивой загрузке страницы и разводке закончиться, иначе скролл
    // промахнётся мимо блока, который ещё не занял своё место.
    const timer = window.setTimeout(() => {
      target.scrollIntoView({ block: "start", behavior: "smooth" });
    }, 150);
    return () => window.clearTimeout(timer);
  }, [hash]);

  const handlePickFile = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Печать и архив"
        title="Выгрузить в Excel"
        action={<Badge variant="outline">этап 3</Badge>}
      />

      <ExportDownloadCard
        summary={summary}
        sheetCount={supplierSheets.length}
        building={actions.building}
        onDownload={actions.download}
      />

      <ExportInfoBanner />

      <ExportBackupCard
        cardRef={backupRef}
        busy={actions.busy}
        onSave={actions.saveBackup}
        onRestore={() => setRestoreOpen(true)}
      />

      <ExportDevCard onReseed={() => setConfirmOpen(true)} />

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void actions.restoreFile(file);
          event.target.value = "";
        }}
      />

      <ExportRestoreDialog
        open={restoreOpen}
        busy={actions.busy}
        onClose={() => setRestoreOpen(false)}
        onPick={handlePickFile}
      />

      <ExportDevReseedDialog
        open={confirmOpen}
        busy={actions.busy}
        onClose={() => setConfirmOpen(false)}
        onConfirm={actions.reseed}
      />
    </div>
  );
}