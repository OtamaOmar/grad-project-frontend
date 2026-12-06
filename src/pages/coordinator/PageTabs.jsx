import { useTranslation } from "react-i18next";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { Tabs } from "@/components/ui";

/**
 * Tabs that move between sibling coordinator pages (each keeps its own route).
 * The chosen term and run follow the user from tab to tab.
 * items: [{ to, label }] where label is a key of the "nav" namespace.
 */
export function PageTabs({ items, label }) {
  const { t } = useTranslation("nav");
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [query] = useSearchParams();
  const go = (to) => {
    const next = new URLSearchParams();
    for (const key of ["termId", "runId"]) if (query.get(key)) next.set(key, query.get(key));
    navigate({ pathname: to, search: next.toString() });
  };
  return (
    <Tabs
      label={label}
      value={pathname}
      onChange={go}
      items={items.map((item) => ({ value: item.to, label: t(item.label) }))}
    />
  );
}
