import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

interface ExportDevReseedDialogProps {
  open: boolean;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

/**
 * Подтверждение перечитывания демо-журнала — тоже только для разработки:
 * в публичной сборке кнопки, которая его открывает, нет. Поэтому не-DEV
 * окружение получает `null`, а странице не нужно знать про `DEV` вообще.
 */
export function ExportDevReseedDialog({
  open,
  busy,
  onClose,
  onConfirm,
}: ExportDevReseedDialogProps) {
  if (!import.meta.env.DEV) return null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Перечитать журнал из JSON?"
      description="Позиции из Excel будут заменены свежими данными файла. Перед заменой автоматически сохранится копия текущего журнала — ею можно будет восстановить правки. Всё, что добавлено вручную или из накладных, останется."
    >
      <div className="flex gap-2">
        <Button className="flex-1" onClick={onConfirm} disabled={busy}>
          {busy ? "Читаем…" : "Перечитать"}
        </Button>
        <Button variant="outline" onClick={onClose} disabled={busy}>
          Отмена
        </Button>
      </div>
    </Dialog>
  );
}