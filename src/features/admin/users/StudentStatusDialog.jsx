import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Button, Dialog, Field, Input, Select } from "@/components/ui";

const STATUSES = ["active", "graduated", "transferred"];

export function StudentStatusDialog({ user, open, onClose, onSubmit, submitting, error }) {
  const { t } = useTranslation(["adminUsers", "common"]);
  const [status, setStatus] = useState(user?.student_status ?? "active");
  const [evidenceReference, setEvidenceReference] = useState("");
  const [touched, setTouched] = useState(false);

  const required = t("common:states.required");
  const evidenceError = error?.details?.fields?.evidence_reference
    ? error.message
    : touched && !evidenceReference.trim()
      ? required
      : null;

  const submit = (event) => {
    event.preventDefault();
    setTouched(true);
    if (!status || status === user?.student_status || !evidenceReference.trim()) return;
    onSubmit({
      status,
      evidence_reference: evidenceReference.trim(),
    });
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t("studentStatusDialog.title", { name: user?.full_name })}
      description={t("studentStatusDialog.description")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t("common:actions.cancel")}
          </Button>
          <Button
            type="submit"
            form="student-status-form"
            loading={submitting}
            disabled={status === user?.student_status}
          >
            {t("studentStatusDialog.save")}
          </Button>
        </>
      }
    >
      <form id="student-status-form" noValidate onSubmit={submit} className="grid gap-4">
        {error && <Alert tone="danger">{error.message}</Alert>}
        <Field label={t("studentStatusDialog.status")}>
          {(props) => (
            <Select
              {...props}
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              options={STATUSES.map((value) => ({
                value,
                label: t(`studentStatus.${value}`),
              }))}
            />
          )}
        </Field>
        {status === "active" && user?.student_status !== "active" && (
          <Alert tone="policy" title={t("studentStatusDialog.reactivationTitle")}>
            {t("studentStatusDialog.reactivationBody")}
          </Alert>
        )}
        <Field
          label={t("studentStatusDialog.evidenceReference")}
          hint={t(`studentStatusDialog.evidenceHint.${status}`)}
          error={evidenceError}
          required
        >
          {(props) => (
            <Input
              {...props}
              dir="ltr"
              maxLength={500}
              value={evidenceReference}
              onChange={(event) => setEvidenceReference(event.target.value)}
            />
          )}
        </Field>
      </form>
    </Dialog>
  );
}
