import { useTranslation } from "react-i18next";
import { Badge, Button, Field, SearchInput, Select } from "@/components/ui";
import { COMPONENTS } from "./forecastData";

export function ManagementFilter({ label, value, onChange, options, all }) {
  return (
    <Field label={label}>
      {(props) => (
        <Select
          {...props}
          value={value ?? ""}
          onChange={(event) => onChange(event.target.value)}
          options={all ? [{ value: "", label: all }, ...options] : options}
        />
      )}
    </Field>
  );
}

export function ManagementSearch({ value, onChange }) {
  const { t } = useTranslation("coordinatorManagement");
  return (
    <SearchInput
      aria-label={t("search")}
      placeholder={t("search")}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

export function RecordDetails({ fields }) {
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      {fields.map(([label, value]) => (
        <div key={label} className="min-w-0 rounded-lg bg-surface-container-low p-3">
          <dt className="text-label-md text-on-surface-variant">{label}</dt>
          <dd className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{value ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function DecisionFlags({ row }) {
  const { t } = useTranslation("coordinatorManagement");
  const { t: forecast } = useTranslation("coordinatorForecasts");
  return (
    <div className="flex flex-wrap gap-1.5">
      {COMPONENTS.map((type) => {
        const flag = row[`${type}_open`];
        return (
          <Badge
            key={type}
            tone={flag === true ? "success" : flag === false ? "warning" : "neutral"}
          >
            {forecast(`components.${type}`)} ·{" "}
            {t(flag === true ? "open" : flag === false ? "closed" : "undecided")}
          </Badge>
        );
      })}
    </div>
  );
}

export function InspectButton({ onClick }) {
  const { t } = useTranslation("coordinatorManagement");
  return (
    <Button variant="ghost" size="sm" icon="visibility" onClick={onClick}>
      {t("inspect")}
    </Button>
  );
}
