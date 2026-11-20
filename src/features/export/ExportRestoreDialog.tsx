import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

interface ExportRestoreDialogProps {
  open: boolean;
  busy: boolean;
  onClose: () => void;
  onPick: () => void;
}

/** Подтверждение восстановления: выбор файла копии. */
export function ExportRestoreDialog({ open, busy, onClose, onPick }: ExportRestoreDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Восстановить из копии?"
      description="Текущий журнал будет полностью заменён данными из файла. Сделайте свежую копию, если сомневаетесь."
    >
      <div className="flex gap-2">
        <Button className="flex-1" onClick={onPick} disabled={busy}>
          {busy ? "Читаем…" : "Выбрать файл"}
        </Button>
        <Button variant="outline" onClick={onClose} disabled={busy}>
          Отмена
        </Button>
      </div>
    </Dialog>
  );
}