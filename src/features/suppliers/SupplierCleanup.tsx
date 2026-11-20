import { useMemo, useState } from "react";
import { Eraser } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { cleanSupplierNames, type CleanResult } from "@/db/suppliers";
import { supplierNameFixes, type SupplierNameFix, type SupplierRow } from "@/domain/suppliers";
import { errorText, plural } from "@/lib/utils";

export interface SupplierCleanupBannerProps {
  /** Записи, у которых чистка изменит написание. Пусто — баннера нет. */
  fixes: readonly SupplierNameFix[];
  /** Идёт очистка — кнопку не даём нажать второй раз. */
  disabled: boolean;
  onOpen: () => void;
}

/**
 * Жёлтая плашка «в названиях есть лишнее».
 *
 * Показываем до четырёх примеров и честно дописываем «…и ещё N»: человек
 * должен видеть, что именно изменится, а не верить кнопке на слово. Больше
 * четырёх строк растянули бы плашку на пол-экрана.
 */
export function SupplierCleanupBanner({ fixes, disabled, onOpen }: SupplierCleanupBannerProps) {
  if (fixes.length === 0) return null;

  return (
    <section
      aria-label="Грязные имена поставщиков"
      className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Eraser className="size-4 shrink-0 text-amber-800" />
        <p className="min-w-0 flex-1 text-sm text-amber-900">
          <strong>{fixes.length}</strong> {plural(fixes.length, "запись", "записи", "записей")}{" "}
          с лишним в названии: «ООО», ИНН, адреса, кавычки.
        </p>
        <Button size="sm" onClick={onOpen} disabled={disabled}>
          Очистить имена поставщиков
        </Button>
      </div>
      <ul className="space-y-1 text-xs text-amber-900">
        {fixes.slice(0, 4).map((entry) => (
          <li key={entry.row.supplier.id} className="truncate">
            «{entry.row.supplier.name}» → «{entry.clean}»
          </li>
        ))}
        {fixes.length > 4 ? <li>…и ещё {fixes.length - 4}</li> : null}
      </ul>
    </section>
  );
}

export interface SupplierCleanupDialogsProps {
  /** Открыто подтверждение очистки. */
  open: boolean;
  /** Итог очистки; пока он есть, показываем отчёт вместо подтверждения. */
  result: CleanResult | null;
  /** Список записей, которые изменятся, — его видно до нажатия кнопки. */
  fixes: readonly SupplierNameFix[];
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
  /** Закрыть отчёт: сбрасывает и результат, и сам факт открытия окна. */
  onResultClose: () => void;
}

/**
 * Два окна очистки: подтверждение и отчёт.
 *
 * Подтверждение открывается только когда отчёта ещё нет (`open && !result`),
 * иначе после успешной очистки человек увидел бы список того, что уже сделано,
 * и кнопку «Да, очистить» поверх этого.
 */
export function SupplierCleanupDialogs({
  open,
  result,
  fixes,
  busy,
  onClose,
  onConfirm,
  onResultClose,
}: SupplierCleanupDialogsProps) {
  return (
    <>
      {/* Подтверждение очистки: до нажатия показываем, что именно изменится. */}
      <Dialog
        open={open && !result}
        onClose={() => (busy ? undefined : onClose())}
        title="Очистить имена поставщиков"
        description="Из названий уберутся «ООО» и «ПКФ», ИНН, КПП, адреса, телефоны и кавычки. Двойники объединятся в одного поставщика."
      >
        <div className="space-y-3">
          <ul className="max-h-64 space-y-1 overflow-y-auto rounded-lg border border-border bg-secondary/40 p-3 text-sm">
            {fixes.map((entry) => (
              <li key={entry.row.supplier.id} className="truncate">
                <span className="text-muted-foreground line-through">{entry.row.supplier.name}</span>
                {" → "}
                <strong>{entry.clean}</strong>
              </li>
            ))}
          </ul>

          <p className="text-xs text-muted-foreground">
            Товары не удаляются: у каждой позиции просто сменится написание поставщика. Записи,
            которые станут двойниками, уйдут в архив — их можно вернуть вручную.
          </p>

          <div className="flex gap-2 pt-1">
            <Button variant="outline" className="flex-1" onClick={onClose} disabled={busy}>
              Отмена
            </Button>
            <Button className="flex-1" onClick={onConfirm} disabled={busy}>
              {busy ? "Очищаем…" : "Да, очистить"}
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Результат: сколько было и сколько стало — прямо цифрами. */}
      <Dialog open={Boolean(result)} onClose={onResultClose} title="Имена очищены">
        {result ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="rounded-lg border border-border bg-secondary/40 px-3 py-3">
                <p className="text-2xl font-semibold tabular-nums">{result.before}</p>
                <p className="text-xs text-muted-foreground">поставщиков было</p>
              </div>
              <div className="rounded-lg border border-border bg-secondary/40 px-3 py-3">
                <p className="text-2xl font-semibold tabular-nums">{result.after}</p>
                <p className="text-xs text-muted-foreground">стало</p>
              </div>
            </div>

            <ul className="space-y-1 text-sm text-muted-foreground">
              <li>
                Переименовано: <strong className="text-foreground">{result.renamed}</strong>
              </li>
              <li>
                Товаров с новым написанием:{" "}
                <strong className="text-foreground">{result.itemsTouched}</strong>
              </li>
              {result.merged.length > 0 ? (
                <li>
                  Объединено двойников:{" "}
                  <strong className="text-foreground">{result.merged.length}</strong>
                </li>
              ) : null}
            </ul>

            {result.merged.length > 0 ? (
              <ul className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-border bg-secondary/40 p-3 text-xs">
                {result.merged.map((entry) => (
                  <li key={`${entry.from}-${entry.into}`} className="truncate">
                    «{entry.from}» → «{entry.into}»
                  </li>
                ))}
              </ul>
            ) : null}

            <p className="text-xs text-muted-foreground">
              Если что-то пошло не так, есть резервная копия: «Товары» → «Копия базы».
            </p>

            <Button className="w-full" onClick={onResultClose}>
              Понятно
            </Button>
          </div>
        ) : null}
      </Dialog>
    </>
  );
}

export interface SuppliersCleanupProps {
  /** Активные строки справочника: по ним считается, что и как изменится. */
  active: readonly SupplierRow[];
}

/**
 * Вся очистка имён одним куском: жёлтая плашка, подтверждение и отчёт.
 *
 * Собрано в один компонент, потому что состояние у них общее: плашка открывает
 * окно, окно после успеха превращается в отчёт, отчёт сбрасывает и результат,
 * и открытость. Держать это в странице значило бы таскать три `useState` и
 * обработчик ради одного сценария.
 *
 * Диалоги рендерятся порталом в `body` (см. components/ui/dialog.tsx), поэтому
 * их место в дереве не влияет на раскладку — плашка остаётся на своём месте
 * между подсказкой и списком поставщиков.
 */
export function SuppliersCleanup({ active }: SuppliersCleanupProps) {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<CleanResult | null>(null);
  const [busy, setBusy] = useState(false);

  const fixes = useMemo(() => supplierNameFixes(active), [active]);

  async function runClean() {
    setBusy(true);
    try {
      const outcome: CleanResult = await cleanSupplierNames();
      setResult(outcome);
    } catch (cause) {
      toast(errorText(cause), "danger");
    } finally {
      setBusy(false);
    }
  }

  function closeResult() {
    setResult(null);
    setOpen(false);
  }

  return (
    <>
      <SupplierCleanupBanner fixes={fixes} disabled={busy} onOpen={() => setOpen(true)} />
      <SupplierCleanupDialogs
        open={open}
        result={result}
        fixes={fixes}
        busy={busy}
        onClose={() => setOpen(false)}
        onConfirm={() => void runClean()}
        onResultClose={closeResult}
      />
    </>
  );
}
