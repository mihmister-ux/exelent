/**
 * Что док показывает сам, а что убирает в шторку «Ещё», — чистые правила.
 *
 * Вынесено из `BottomDock.tsx`: там остаётся только разметка, а решения
 * «какая вкладка активна» и «подсвечена ли кнопка Ещё» проверяются тестами
 * без браузера.
 */
import { moreLinks, moreTarget, type MoreId, type MoreLink } from "@/components/layout/more-menu";
import type { Tab, TabId } from "@/components/layout/navigation";

/**
 * Сколько вкладок док показывает сам, не считая кнопки «Ещё».
 *
 * Четыре — это предел узкого экрана: две слева от «+» и две справа. Ширина
 * дока на телефоне 360–430px, а самой кнопке нужно 44px по пальцу, так что
 * пятая кнопка уже обрезала бы подписи. Пятый раздел («Поставщики») не
 * пропадает: хвост списка уходит в шторку «Ещё».
 */
export const DOCK_TABS = 4;

export interface DockLayout {
  /** Вкладки, которые док рисует сам. */
  visible: readonly Tab[];
  /** Хвост: разделы, которым не хватило места. */
  overflow: readonly MoreLink[];
}

function toOverflowLink(tab: Tab): MoreLink {
  return {
    key: `tab-${tab.id}`,
    id: tab.id,
    title: tab.label,
    path: tab.path,
    icon: tab.icon,
  };
}

/** Делит список разделов на «влезло в док» и «уехало в Ещё». */
export function splitDockTabs(tabs: readonly Tab[]): DockLayout {
  return {
    visible: tabs.slice(0, DOCK_TABS),
    overflow: tabs.slice(DOCK_TABS).map(toOverflowLink),
  };
}

/**
 * Подсвечена ли кнопка «Ещё».
 *
 * Два случая: открыт экспорт (он живёт только в шторке) — либо активный
 * раздел сам лежит в шторке, а не в доке.
 */
export function isMoreActive(
  pathname: string,
  activeId: TabId | null,
  overflow: readonly MoreLink[],
): boolean {
  if (pathname.startsWith("/export")) return true;
  return overflow.some((link) => activeId === link.id);
}

export interface MoreItemContext {
  pathname: string;
  activeId: TabId | null;
  exportTarget: MoreId;
}

/**
 * Подсвечен ли конкретный пункт шторки.
 *
 * Экспорт и резервная копия делят одну страницу, поэтому «тот ли это пункт»
 * решает якорь, а разделы из хвоста сравниваются по идентификатору.
 */
export function isMoreItemActive(link: MoreLink, context: MoreItemContext): boolean {
  if (link.id === context.exportTarget) return context.pathname.startsWith("/export");
  return context.activeId === link.id;
}

/** Пункты шторки: постоянное меню плюс хвост раздела. */
export function dockMoreLinks(overflow: readonly MoreLink[]): MoreLink[] {
  return moreLinks(overflow);
}

/** Куда указывает якорь: «Резервная копия» или сама выгрузка. */
export function dockExportTarget(hash: string): MoreId {
  return moreTarget(hash);
}
