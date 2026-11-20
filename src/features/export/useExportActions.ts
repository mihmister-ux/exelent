import { useState } from "react";

import { toast } from "@/components/ui/toast";
import { backupFilename, createBackup, downloadFile, restoreBackup } from "@/db/backup";
import { reseedFromJson } from "@/db/seed";
import type { ShelfItem, Supplier } from "@/db/types";
import { journalFilename, journalWorkbook, workbookBytes } from "@/domain/export-xlsx";

import {
  backupFailed,
  backupSaved,
  downloadFailed,
  downloadSaved,
  reseedDone,
  reseedFailed,
  restoreDone,
  restoreFailed,
} from "./export-toasts";

interface ExportActionsOptions {
  /** Позиции журнала (уже без `undefined`). */
  all: readonly ShelfItem[];
  /** Дата, на которую считается «истёк срок». */
  on: Date;
  suppliers: readonly Supplier[];
  /** Закрыть диалог перечитывания после успеха. */
  onReseeded: () => void;
  /** Закрыть диалог восстановления после успеха. */
  onRestored: () => void;
}

export interface ExportActions {
  /** Собирается файл .xlsx. */
  building: boolean;
  /** Идёт операция с копией (сохранение/восстановление/перечитывание). */
  busy: boolean;
  download: () => void;
  saveBackup: () => Promise<void>;
  restoreFile: (file: File) => Promise<void>;
  reseed: () => Promise<void>;
}

/**
 * Действия экрана выгрузки: скачать .xlsx, сохранить и восстановить копию,
 * перечитать демо-журнал.
 *
 * Вынесены из компонента, чтобы разметка не тянула за собой обработчики с
 * `try`/`catch`: странице остаются только кнопки и их пропсы.
 */
export function useExportActions(options: ExportActionsOptions): ExportActions {
  const { all, on, suppliers, onReseeded, onRestored } = options;
  const [busy, setBusy] = useState(false);
  const [building, setBuilding] = useState(false);

  /**
   * Скачать журнал в .xlsx.
   *
   * Файл собирается здесь, в браузере: ни запроса, ни сервера — журнал
   * остаётся на устройстве. Ошибку сборки показываем, а не глотаем:
   * пустой «Скачать» без объяснений — худший вариант.
   */
  const download = () => {
    if (building) return;
    setBuilding(true);
    try {
      const book = journalWorkbook(all, { on, suppliers });
      const bytes = workbookBytes(book);
      downloadFile(
        bytes,
        journalFilename(),
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      );
      toast(downloadSaved(book.SheetNames.length, all.length), "success", 5000);
    } catch (error) {
      toast(downloadFailed(error), "danger");
    } finally {
      setBuilding(false);
    }
  };

  const saveBackup = async () => {
    setBusy(true);
    try {
      const backup = await createBackup();
      downloadFile(JSON.stringify(backup, null, 2), backupFilename());
      // Метка для «строки доверия» на главном экране: когда была последняя копия.
      localStorage.setItem("shelf:lastBackupAt", backup.exportedAt);
      toast(backupSaved(backup.items.length, backup.suppliers.length), "success");
    } catch (error) {
      toast(backupFailed(error), "danger");
    } finally {
      setBusy(false);
    }
  };

  const restoreFile = async (file: File) => {
    setBusy(true);
    try {
      const text = await file.text();
      const { items: restoredItems, suppliers: restoredSuppliers } = await restoreBackup(text);
      toast(restoreDone(restoredItems, restoredSuppliers), "success");
      onRestored();
      // Возвращаем адрес к «Резервной копии», если пришли по якорю:
      // иначе после закрытия диалога подсветка в «Ещё» погаснет.
      if (window.location.hash.endsWith("#backup")) window.location.hash = "#/export#backup";
    } catch (error) {
      toast(restoreFailed(error), "danger");
    } finally {
      setBusy(false);
    }
  };

  const reseed = async () => {
    setBusy(true);
    try {
      // Перечитывание заменяет импортированные позиции свежими 146 строками —
      // правки, внесённые в них вручную, иначе исчезли бы без следа. Перед
      // заменой сохраняем копию текущего журнала: она ляжет в «Загрузки», и
      // откат делается обычным «Восстановить из копии». Если копию сохранить
      // не вышло — перечитывание НЕ выполняем: молча терять данные нельзя.
      const backup = await createBackup();
      downloadFile(JSON.stringify(backup, null, 2), backupFilename());
      localStorage.setItem("shelf:lastBackupAt", backup.exportedAt);

      const count = await reseedFromJson();
      toast(reseedDone(count), "success", 6000);
      onReseeded();
    } catch (error) {
      toast(reseedFailed(error), "danger");
    } finally {
      setBusy(false);
    }
  };

  return { building, busy, download, saveBackup, restoreFile, reseed };
}