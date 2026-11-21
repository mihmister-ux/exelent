import { useState } from "react";
import { Ellipsis, Plus } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

import { Dialog } from "@/components/ui/dialog";
import { TABS, useActiveTab, type Tab, type TabId } from "@/components/layout/navigation";
import type { MoreId, MoreLink } from "@/components/layout/more-menu";
import {
  dockMoreLinks,
  dockExportTarget,
  isMoreActive,
  isMoreItemActive,
  splitDockTabs,
} from "@/components/layout/dock-state";
import { cn } from "@/lib/utils";

const TAB_CLASS =
  "flex min-h-11 min-w-0 flex-1 flex-col items-center gap-0.5 rounded-[18px] px-1 py-1.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function stateClass(active: boolean): string {
  if (active) return "bg-secondary text-foreground";
  return "text-muted-foreground hover:bg-muted/60";
}

/** Вкладка дока: иконка, подпись и подсветка активного раздела. */
function DockTabButton({
  tab,
  active,
  onNavigate,
}: {
  tab: Tab;
  active: boolean;
  onNavigate: (path: string) => void;
}) {
  const { id, label, short, icon: Icon, path } = tab;
  return (
    <button
      key={id}
      type="button"
      onClick={() => onNavigate(path)}
      aria-current={active ? "page" : undefined}
      aria-label={label}
      className={cn(TAB_CLASS, stateClass(active))}
    >
      <Icon className={cn("size-5", active && "text-primary")} />
      <span className="max-w-full truncate leading-none">{short ?? label}</span>
    </button>
  );
}

/** Кнопка «Ещё» — вход в шторку с редкими разделами. */
function MoreButton({ active, expanded, onOpen }: { active: boolean; expanded: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label="Ещё"
      aria-haspopup="dialog"
      aria-expanded={expanded}
      className={cn(TAB_CLASS, stateClass(active))}
    >
      <Ellipsis className={cn("size-5", active && "text-primary")} />
      <span className="leading-none">Ещё</span>
    </button>
  );
}

/** Пункт шторки: «Выгрузить в Excel», «Резервная копия» или раздел из хвоста. */
function MoreItemButton({
  link,
  active,
  onNavigate,
}: {
  link: MoreLink;
  active: boolean;
  onNavigate: (path: string) => void;
}) {
  const { key, title, path, icon: Icon } = link;
  return (
    <button
      key={key}
      type="button"
      onClick={() => onNavigate(path)}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active ? "border-primary/40 bg-primary/5" : "border-border/60 hover:bg-muted/60",
      )}
    >
      <span
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-lg",
          active ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground",
        )}
      >
        <Icon className="size-4" />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium">{title}</span>
      </span>
    </button>
  );
}

interface MoreDialogProps {
  open: boolean;
  onClose: () => void;
  links: readonly MoreLink[];
  context: { pathname: string; activeId: TabId | null; exportTarget: MoreId };
  onNavigate: (path: string) => void;
}

/** Шторка «Ещё»: экспорт, резервная копия и разделы без места в доке. */
function MoreDialog({ open, onClose, links, context, onNavigate }: MoreDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Ещё"
      description="Экспорт, резервная копия и разделы, которым не хватило места в доке."
    >
      <div className="grid gap-1.5">
        {links.map((link) => (
          <MoreItemButton
            key={link.key}
            link={link}
            active={isMoreItemActive(link, context)}
            onNavigate={onNavigate}
          />
        ))}
      </div>
    </Dialog>
  );
}

/**
 * Нижний док для телефона: четыре раздела, акцентная «+» по центру и «Ещё».
 * Кнопка выступает над полосой — карточку ею не перекрыть.
 *
 * В «Ещё» лежат «Выгрузить в Excel» и «Резервная копия»: раньше они жили
 * только в боковой панели, а она на телефоне скрыта (md:flex) — то есть с
 * Android-телефона к ним было не добраться вообще. Теперь путь такой же, как
 * с ПК: раздел на виду, редко нужное — в шторке.
 *
 * Правила «что влезло» и «что подсвечено» — в `dock-state.ts`, здесь только
 * разметка.
 */
export function BottomDock({ tabs = TABS }: { tabs?: readonly Tab[] }) {
  const navigate = useNavigate();
  const { pathname, hash } = useLocation();
  const activeId = useActiveTab(tabs);
  const [moreOpen, setMoreOpen] = useState(false);

  const { visible, overflow } = splitDockTabs(tabs);
  const links = dockMoreLinks(overflow);
  // Активный пункт самого меню: «Выгрузить в Excel» или «Резервная копия».
  const exportTarget = dockExportTarget(hash);
  // «Ещё» подсвечена, когда открыт раздел, что в док не попал, — или сам экспорт.
  const moreHighlighted = isMoreActive(pathname, activeId, overflow);

  const go = (path: string) => {
    setMoreOpen(false);
    navigate(path);
  };

  return (
    <>
      <nav aria-label="Основная навигация" className="fixed inset-x-0 bottom-0 z-40 md:hidden">
        <div className="mx-auto w-full max-w-md px-3 pb-[calc(0.6rem+env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-0.5 rounded-xl border border-border/60 bg-background/85 p-1.5 shadow-[0_8px_30px_rgba(0,0,0,0.12)] backdrop-blur-xl">
            {visible.slice(0, 2).map((tab) => (
              <DockTabButton
                key={tab.id}
                tab={tab}
                active={tab.id === activeId}
                onNavigate={navigate}
              />
            ))}

            <button
              type="button"
              onClick={() => navigate("/add")}
              aria-label="Добавить товар"
              className="-mt-7 grid size-16 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 ring-4 ring-background/80 transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Plus className="size-7" strokeWidth={2.5} />
            </button>

            {visible.slice(2).map((tab) => (
              <DockTabButton
                key={tab.id}
                tab={tab}
                active={tab.id === activeId}
                onNavigate={navigate}
              />
            ))}

            <MoreButton
              active={moreHighlighted}
              expanded={moreOpen}
              onOpen={() => setMoreOpen(true)}
            />
          </div>
        </div>
      </nav>

      <MoreDialog
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        links={links}
        context={{ pathname, activeId, exportTarget }}
        onNavigate={go}
      />
    </>
  );
}

/** Отступ под фиксированный док: ставим внизу каждой страницы. */
export function DockSpacer() {
  return <div aria-hidden className="h-[calc(6.5rem+env(safe-area-inset-bottom))] md:hidden" />;
}
