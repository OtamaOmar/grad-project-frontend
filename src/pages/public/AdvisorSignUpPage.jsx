import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { Alert, Icon } from "@/components/ui";
import { AuthShell } from "@/features/auth/AuthShell";
import { useAuth } from "@/hooks/useAuth";
import { PATHS } from "@/routes/paths";

const USERNAME = /^[a-z0-9._-]{3,64}$/;

// One labelled input in the sign-in page style, with its error line.
function AuthField({ id, label, icon, error, hint, ...input }) {
  return (
    <div className="flex flex-col gap-1">
      <label
        htmlFor={id}
        className="text-[11px] sm:text-xs font-semibold text-[#123B70] dark:text-blue-200"
      >
        {label}
      </label>
      <div className="relative">
        <span
          className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500"
          aria-hidden="true"
        >
          <Icon name={icon} size={17} />
        </span>
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? `${id}-note` : undefined}
          className={`h-9.5 sm:h-10 w-full rounded-lg border bg-white dark:bg-slate-800/80 ps-9.5 pe-4 text-xs sm:text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors focus:border-[#123B70] dark:focus:border-blue-400 focus:ring-2 focus:ring-[#123B70]/15 dark:focus:ring-blue-400/20 focus:outline-none ${
            error
              ? "border-red-500 focus:border-red-500"
              : "border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600"
          }`}
          {...input}
        />
      </div>
      {(error || hint) && (
        <p
          id={`${id}-note`}
          className={`flex items-center gap-1 text-[11px] ${error ? "text-red-600 dark:text-red-400" : "text-slate-500 dark:text-slate-400"}`}
        >
          {error && <Icon name="error" size={13} />}
          <span>{error || hint}</span>
        </p>
      )}
    </div>
  );
}

export default function AdvisorSignUpPage() {
  const { t } = useTranslation("auth");
  const { signUpAdvisor } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({ fullName: "", username: "", password: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const set = (key) => (event) => {
    setValues((prev) => ({ ...prev, [key]: event.target.value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = () => {
    const next = {};
    if (!values.fullName.trim()) next.fullName = t("required");
    if (!USERNAME.test(values.username.trim().toLowerCase()))
      next.username = t("advisorSignUp.usernameRule");
    if (values.password.length < 8) next.password = t("advisorSignUp.passwordRule");
    if (values.confirm !== values.password) next.confirm = t("advisorSignUp.passwordMismatch");
    return next;
  };

  const submit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    const next = validate();
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length) return;
    setSubmitting(true);
    try {
      await signUpAdvisor({
        fullName: values.fullName.trim(),
        username: values.username.trim().toLowerCase(),
        password: values.password,
      });
      navigate(PATHS.advisor.dashboard, { replace: true });
    } catch (error) {
      if (error.code === "USERNAME_TAKEN")
        setErrors({ username: t("advisorSignUp.usernameTaken") });
      else setFormError(error.message);
      setSubmitting(false);
    }
  };

  return (
    <AuthShell title={t("advisorSignUp.title")} subtitle={t("advisorSignUp.subtitle")}>
      <form noValidate onSubmit={submit} className="flex flex-col gap-2.5 sm:gap-3">
        {formError && (
          <Alert tone="danger" className="text-xs sm:text-sm py-1.5 sm:py-2">
            {formError}
          </Alert>
        )}
        <AuthField
          id="advisor-full-name"
          label={t("advisorSignUp.fullName")}
          icon="person"
          autoComplete="name"
          value={values.fullName}
          onChange={set("fullName")}
          error={errors.fullName}
        />
        <AuthField
          id="advisor-username"
          label={t("advisorSignUp.username")}
          icon="alternate_email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          value={values.username}
          onChange={set("username")}
          error={errors.username}
          hint={t("advisorSignUp.usernameRule")}
        />
        <AuthField
          id="advisor-password"
          label={t("password")}
          icon="lock"
          type="password"
          autoComplete="new-password"
          value={values.password}
          onChange={set("password")}
          error={errors.password}
          hint={t("advisorSignUp.passwordRule")}
        />
        <AuthField
          id="advisor-confirm"
          label={t("advisorSignUp.confirm")}
          icon="lock"
          type="password"
          autoComplete="new-password"
          value={values.confirm}
          onChange={set("confirm")}
          error={errors.confirm}
        />
        <p className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-2 text-[11px] text-slate-600 dark:text-slate-300">
          {t("advisorSignUp.assignmentNote")}
        </p>
        <button
          type="submit"
          disabled={submitting}
          className="pressable mt-1 flex h-9.5 sm:h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#123B70] dark:bg-blue-600 hover:bg-[#0c2a52] dark:hover:bg-blue-500 px-4 text-xs sm:text-sm font-semibold text-white shadow-sm disabled:pointer-events-none disabled:opacity-60 cursor-pointer"
        >
          {submitting ? (
            <span className="size-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
          ) : (
            <>
              <span>{t("advisorSignUp.submit")}</span>
              <Icon name="arrow_forward" size={16} flipRtl />
            </>
          )}
        </button>
        <p className="text-center text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
          {t("advisorSignUp.haveAccount")}{" "}
          <Link
            to={PATHS.login}
            className="font-semibold text-[#123B70] dark:text-blue-400 hover:underline"
          >
            {t("signInTitle")}
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
