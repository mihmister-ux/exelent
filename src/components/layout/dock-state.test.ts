import { describe, expect, it } from "vitest";
import { Circle } from "lucide-react";

import { TABS, type Tab } from "@/components/layout/navigation";
import {
  DOCK_TABS,
  dockExportTarget,
  isMoreActive,
  isMoreItemActive,
  splitDockTabs,
} from "./dock-state";

describe("splitDockTabs — что влезло в док", () => {
  it("делит пять разделов на четыре вкладки и один хвост", () => {
    const { visible, overflow } = splitDockTabs(TABS);
    expect(visible).toHaveLength(DOCK_TABS);
    expect(overflow).toHaveLength(TABS.length - DOCK_TABS);
    expect(overflow[0].id).toBe("suppliers");
  });

  it("даёт хвосту ключ с префиксом tab-, чтобы React не путал строки меню", () => {
    const { overflow } = splitDockTabs(TABS);
    expect(overflow.map((link) => link.key)).toEqual(["tab-suppliers"]);
  });

  it("на коротком списке хвоста нет", () => {
    const short: Tab[] = TABS.slice(0, 2);
    const { visible, overflow } = splitDockTabs(short);
    expect(visible).toHaveLength(2);
    expect(overflow).toEqual([]);
  });

  it("подпись хвоста берётся из названия раздела", () => {
    const { overflow } = splitDockTabs(TABS);
    expect(overflow[0].title).toBe(TABS[DOCK_TABS].label);
  });

  it("не портит исходный список", () => {
    const before = [...TABS];
    splitDockTabs(TABS);
    expect(TABS).toEqual(before);
  });
});

describe("isMoreActive — когда подсвечена кнопка «Ещё»", () => {
  const { overflow } = splitDockTabs(TABS);

  it("подсвечена на странице экспорта", () => {
    expect(isMoreActive("/export", null, overflow)).toBe(true);
  });

  it("подсвечена, когда активный раздел лежит в хвосте", () => {
    expect(isMoreActive("/suppliers", "suppliers", overflow)).toBe(true);
  });

  it("не подсвечена на разделе из дока", () => {
    expect(isMoreActive("/items", "items", overflow)).toBe(false);
  });

  it("не подсвечена без активного раздела вне хвоста", () => {
    expect(isMoreActive("/", null, overflow)).toBe(false);
  });
});

describe("isMoreItemActive — какой пункт шторки подсвечен", () => {
  const context = { pathname: "/export", activeId: "suppliers" as const, exportTarget: "backup" as const };

  it("пункт экспорта не подсвечен, если открыт якорь копии", () => {
    const exportLink = { key: "export", id: "export", title: "Выгрузить", path: "/export", icon: Circle };
    expect(isMoreItemActive(exportLink, context)).toBe(false);
  });

  it("пункт копии подсвечен ровно на своей странице", () => {
    const backupLink = { key: "backup", id: "backup", title: "Копия", path: "/export#backup", icon: Circle };
    expect(isMoreItemActive(backupLink, context)).toBe(true);
    expect(isMoreItemActive(backupLink, { ...context, pathname: "/items" })).toBe(false);
  });

  it("раздел из хвоста сравнивается по идентификатору, а не по адресу", () => {
    const supplierLink = { key: "tab-suppliers", id: "suppliers", title: "Поставщики", path: "/suppliers", icon: Circle };
    expect(isMoreItemActive(supplierLink, context)).toBe(true);
    expect(isMoreItemActive(supplierLink, { ...context, activeId: "items" })).toBe(false);
  });
});

describe("dockExportTarget — какой пункт открыт по якорю", () => {
  it("якорь backup ведёт к резервной копии, всё остальное — к выгрузке", () => {
    expect(dockExportTarget("#backup")).toBe("backup");
    expect(dockExportTarget("")).toBe("export");
    expect(dockExportTarget("#other")).toBe("export");
  });
});
