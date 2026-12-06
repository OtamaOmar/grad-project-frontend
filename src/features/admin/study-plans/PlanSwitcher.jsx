import { useTranslation } from "react-i18next";
import { Badge, Card, Icon, Tabs } from "@/components/ui";

const ORDER = ["bylaw_id", "track_id", "english_path", "math_path"];

/**
 * Picks the template that matches the wanted choices. Choices are applied from the top
 * (bylaw, then track, then English path, then math path); a choice the sheets do not
 * offer falls back to the first one that exists, so every click lands on a real template.
 */
function pickTemplate(templates, want) {
  let pool = templates;
  for (const key of ORDER) {
    const same = pool.filter((row) => String(row[key]) === String(want[key]));
    pool = same.length ? same : pool;
  }
  return pool[0];
}

/** Distinct values of one choice among the templates that match the choices above it. */
function optionsFor(templates, current, key) {
  let pool = templates;
  for (const above of ORDER.slice(0, ORDER.indexOf(key))) {
    pool = pool.filter((row) => String(row[above]) === String(current[above]));
  }
  return [...new Map(pool.map((row) => [String(row[key]), row])).values()];
}

/**
 * Plan switcher: four choices (bylaw, track, English path, math path) that together name one
 * of the official study-plan sheets. Changing any choice opens the matching sheet at once.
 */
export function PlanSwitcher({ templates, selectedId, onSelect }) {
  const { t } = useTranslation("adminStudyPlans");
  const current = templates.find((row) => String(row.id) === String(selectedId)) ?? templates[0];
  if (!current) return null;

  const choose = (key, value) => {
    const next = pickTemplate(templates, { ...current, [key]: value });
    if (next && next.id !== current.id) onSelect(next.id);
  };
  const rows = [
    {
      key: "bylaw_id",
      label: t("switcher.bylaw"),
      itemLabel: (row) => t(`bylaw.${row.bylaw_code}`, { defaultValue: row.bylaw_code }),
    },
    {
      key: "track_id",
      label: t("switcher.track"),
      itemLabel: (row) => t(`tracks.${row.track_code}`, { defaultValue: row.track_name }),
    },
    {
      key: "english_path",
      label: t("switcher.english"),
      itemLabel: (row) => t(`englishPath.${row.english_path}`),
    },
    {
      key: "math_path",
      label: t("switcher.math"),
      itemLabel: (row) => t(`mathPath.${row.math_path}`),
    },
  ];
  const position = templates.findIndex((row) => row.id === current.id) + 1;

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-serif text-headline-md font-semibold text-on-surface">
          <Icon name="swap_horiz" size={22} className="text-primary" />
          {t("switcher.title")}
        </h2>
        <Badge tone="neutral">
          <span dir="ltr">{current.source_sheet}</span>
        </Badge>
      </div>
      <p className="mt-1 text-body-sm text-on-surface-variant">
        {t("switcher.hint", { value: templates.length, position })}
      </p>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {rows.map((row) => {
          const options = optionsFor(templates, current, row.key);
          if (options.length < 2 && row.key !== "bylaw_id") return null;
          return (
            <div key={row.key} className="flex min-w-0 flex-col gap-1.5">
              <span className="text-label-md font-semibold text-on-surface-variant">
                {row.label}
              </span>
              <Tabs
                label={row.label}
                value={String(current[row.key])}
                onChange={(value) => choose(row.key, value)}
                items={options.map((option) => ({
                  value: String(option[row.key]),
                  label: row.itemLabel(option),
                }))}
              />
            </div>
          );
        })}
      </div>
    </Card>
  );
}
