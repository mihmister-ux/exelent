import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { toast } from "@/components/ui/toast";
import { db } from "@/db/db";
import { cleanSupplierName } from "@/domain/supplier-name";
import { activeSuppliers } from "@/domain/suppliers";
import { toISODate } from "@/lib/dates";
import { useLiveQuery } from "dexie-react-hooks";

import { applyInvoice, checkApply } from "./invoice-apply";
import { WRONG_KIND_TEXT, fileKind, foundMessage } from "./invoice-file";
import { failMessage, readInvoice } from "./invoice-read";
import type { PickedFile } from "./invoice-file";
import { suggestSupplier, supplierIdOf } from "./invoice-supplier";
import { toggleExcluded, updateParsed, type ParsedState } from "./invoice-state";
import { rowKey } from "./InvoicePreview";
import { InvoiceWorkbench } from "./InvoiceWorkbench";

/**
 * Загрузка накладной: Excel и текстовый PDF, без сервера и без отправки файла наружу.
 *
 * Страница держит состояние одной накладной и связывает модули чтения, разбора
 * и записи. Всё, что можно проверить без React (тип файла, вердикт чтения,
 * черновики, тексты), живёт рядом в *.ts; разметка — в InvoiceWorkbench.
 */
export default function InvoicePage() {
  const navigate = useNavigate();
  const suppliers = useLiveQuery(() => db.suppliers.toArray(), [], []);

  const [file, setFile] = useState<PickedFile | null>(null);
  const [parsed, setParsed] = useState<ParsedState | null>(null);
  const [busy, setBusy] = useState(false);
  const [newSupplierOpen, setNewSupplierOpen] = useState(false);

  const clear = () => {
    setFile(null);
    setParsed(null);
  };

  const pick = async (picked: File | null | undefined) => {
    if (!picked) return;

    // Тип решаем до чтения: чужие файлы не должны доходить до разборщика.
    const kind = fileKind(picked.name);
    if (!kind) {
      toast(WRONG_KIND_TEXT, "danger");
      return;
    }

    const selected: PickedFile = { name: picked.name, size: picked.size, kind };
    setFile(selected);
    setParsed(null);
    setBusy(true);

    try {
      const outcome = await readInvoice(picked, kind);

      if (outcome.type !== "parsed") {
        toast(failMessage(outcome), "danger");
        return;
      }

      /*
        Поставщика из файла НЕ применяем. Раньше здесь считалось самое частое
        написание, оно подставлялось в поле и уезжало в журнал — вместе с
        автоматическим созданием записи справочника по строке накладной. Из-за
        этого один поставщик («ГРИНФИТО ООО» в журнале и «Гринфито» в накладной)
        расползался по вкладкам новыми записями.

        Теперь файл только ПОДСКАЗЫВАЕТ, кого выбрать в списке: сопоставление
        делает `suggestedSupplier` ниже, а запись происходит по кнопке и только
        для выбранной из справочника записи.
      */
      setParsed({
        file: selected,
        result: outcome.result,
        // Дата поступления — день фактической приёмки, по умолчанию сегодня.
        // Дата документа из накладной остаётся подсказкой (см. `fileDate`),
        // а не значением: приёмка и выписка счёта — разные дни.
        receivedAt: toISODate(new Date()),
        supplierId: null,
        excluded: new Set(),
      });
      toast(foundMessage(outcome.result), "success");
    } finally {
      setBusy(false);
    }
  };

  const included = useMemo(
    () => parsed?.result.rows.filter((row) => !parsed.excluded.has(rowKey(row))) ?? [],
    [parsed],
  );

  const warnings = useMemo(() => included.filter((row) => row.warning), [included]);

  const toggleRow = (key: string) => {
    setParsed((current) =>
      updateParsed(current, { excluded: toggleExcluded(current?.excluded ?? new Set(), key) }),
    );
  };

  const supplierNamesForPicker = useMemo(() => activeSuppliers(suppliers), [suppliers]);

  /*
    Поставщик из файла как «сырое» написание: «ГРИНФИТО ООО» или полное юрлицо
    с ИНН. Показываем человеку, но в журнал он не попадает никогда.
  */
  const fileSupplierRaw = parsed?.result.supplier?.trim() ?? "";
  const fileSupplierPretty = fileSupplierRaw ? cleanSupplierName(fileSupplierRaw) || fileSupplierRaw : "";

  /*
    Предвыбор: находим в справочнике запись, которой соответствует написание из
    файла. Сравнение идёт по имени и алиасам, то есть «ГРИНФИТО ООО» находит
    «Гринфито» — но это только подставленное значение в списке. Ничего не
    записывается, пока человек не нажмёт «Добавить в журнал».
  */
  const suggestedSupplier = useMemo(
    () => suggestSupplier(supplierNamesForPicker, fileSupplierRaw),
    [fileSupplierRaw, supplierNamesForPicker],
  );

  const chosenSupplierId = supplierIdOf(parsed, suggestedSupplier);
  const chosenSupplier = suppliers.find((supplier) => supplier.id === chosenSupplierId) ?? null;

  /** Дата документа из накладной — подсказка, а не значение поля. */
  const fileDate = parsed?.result.documentDate ?? null;

  const chooseSupplier = (id: string) => {
    setParsed((current) => updateParsed(current, { supplierId: id }));
  };

  const setReceivedAt = (receivedAt: string) => {
    setParsed((current) => updateParsed(current, { receivedAt }));
  };

  const handleAdd = async () => {
    if (!parsed) return;

    // Отказ показываем до «Записываем…»: человек не должен видеть занятость,
    // если записывать нечего.
    const check = checkApply(included, chosenSupplier, parsed.receivedAt);
    if (!check.ok) {
      toast(check.text, "danger");
      return;
    }

    setBusy(true);
    try {
      const outcome = await applyInvoice({
        included,
        file: parsed.file,
        supplier: check.supplier,
        receivedAt: parsed.receivedAt,
      });

      if (outcome.type !== "added") {
        toast(outcome.text, "danger");
        return;
      }

      toast(outcome.toast.text, outcome.toast.tone, outcome.toast.duration);
      navigate("/");
    } finally {
      setBusy(false);
    }
  };

  return (
    <InvoiceWorkbench
      file={file}
      busy={busy}
      parsed={parsed}
      includedCount={included.length}
      warnings={warnings.length}
      supplierNamesForPicker={supplierNamesForPicker}
      chosenSupplierId={chosenSupplierId}
      chosenSupplier={chosenSupplier}
      fileDate={fileDate}
      supplierRaw={fileSupplierRaw}
      supplierPretty={fileSupplierPretty}
      suggested={suggestedSupplier}
      newSupplierOpen={newSupplierOpen}
      onPick={pick}
      onClear={clear}
      onSupplier={chooseSupplier}
      onReceived={setReceivedAt}
      onToggleRow={toggleRow}
      onAdd={handleAdd}
      onNewSupplier={() => setNewSupplierOpen(true)}
      onCloseNewSupplier={() => setNewSupplierOpen(false)}
      onNewSupplierCreated={(supplier) => chooseSupplier(supplier.id)}
    />
  );
}