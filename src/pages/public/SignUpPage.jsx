import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { Button, Card, Field, Icon, Input, Select } from "@/components/ui";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/hooks/useLanguage";
import { useTheme } from "@/hooks/useTheme";
import { PATHS } from "@/routes/paths";
import { authApi } from "@/services/api/auth";
import { PreferenceControls } from "@/layouts/shell/PreferenceControls";
import nuCampus from "@/assets/nu-campus.jpg";
import nuLogo from "@/assets/nu-logo.png";

const USERNAME_PATTERN = /^[a-z0-9._-]{3,64}$/;

function getFieldErrors(error, t) {
  const details = error?.details;
  const issues = Array.isArray(details)
    ? details
    : Object.entries(details?.fields ?? {}).map(([path, value]) => ({
        path,
        ...(typeof value === "object" ? value : { code: value }),
      }));

  return Object.fromEntries(
    issues.flatMap(({ path, code, message }) => {
      const field =
        path === "university_id" ? "universityId" : path === "full_name" ? "fullName" : path;
      if (
        ![
          "universityId",
          "username",
          "password",
          "fullName",
          "birthdate",
          "preferred_language",
          "preferred_theme",
        ].includes(field)
      ) {
        return [];
      }

      let text = message || t("signup.errors.invalid");
      if (code === "USERNAME_TAKEN" || (field === "username" && code === "taken")) {
        text = t("signup.errors.usernameTaken");
      } else if (field === "username" && code === "invalid_format") {
        text = t("signup.errors.usernameFormat");
      } else if (field === "password" && ["too_small", "too_big"].includes(code)) {
        text = t("signup.errors.passwordLength");
      } else if (field === "universityId" && code === "STUDENT_NOT_FOUND") {
        text = t("signup.errors.studentNotFound");
      } else if (field === "universityId" && code === "ALREADY_LINKED") {
        text = t("signup.errors.alreadyLinked");
      }

      return [[field, text]];
    }),
  );
}

function requestError(error, t) {
  if (error?.isNetworkError) return t("common:errors.network");
  return t("signup.errors.unexpected");
}

export default function SignUpPage() {
  const { t } = useTranslation(["auth", "common"]);
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const { language, setLanguage } = useLanguage();
  const { resolvedTheme, setTheme } = useTheme();

  const [step, setStep] = useState(1);
  const [universityId, setUniversityId] = useState("");
  const [verifiedStudent, setVerifiedStudent] = useState(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [birthdate, setBirthdate] = useState("");
  const [languageChoice, setLanguageChoice] = useState(null);
  const [themeChoice, setThemeChoice] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const preferredLanguage = languageChoice ?? language;
  const preferredTheme = themeChoice ?? resolvedTheme;

  const clearError = (field) => {
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
    setFormError("");
  };

  const lookupStudent = async (event) => {
    event.preventDefault();
    const id = universityId.trim();
    if (!id) {
      setFieldErrors({ universityId: t("required") });
      setFormError("");
      return;
    }

    setSubmitting(true);
    setFieldErrors({});
    setFormError("");
    try {
      const student = await authApi.lookupUniversityId(id);
      setVerifiedStudent(student);
      setUniversityId(student.university_id);
      setStep(2);
    } catch (error) {
      if (error.code === "STUDENT_NOT_FOUND") {
        setFieldErrors({ universityId: t("signup.errors.studentNotFound") });
      } else if (error.code === "ALREADY_LINKED") {
        setFieldErrors({ universityId: t("signup.errors.alreadyLinked") });
      } else {
        const errors = getFieldErrors(error, t);
        setFieldErrors(errors);
        setFormError(Object.keys(errors).length ? "" : requestError(error, t));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const createAccount = async (event) => {
    event.preventDefault();
    const errors = {};
    const cleanUsername = username.trim();
    if (!USERNAME_PATTERN.test(cleanUsername)) {
      errors.username = t("signup.errors.usernameFormat");
    }
    if (password.length < 8 || password.length > 128) {
      errors.password = t("signup.errors.passwordLength");
    }
    if (!confirmPassword) {
      errors.confirmPassword = t("required");
    } else if (password !== confirmPassword) {
      errors.confirmPassword = t("passwordsDoNotMatch");
    }
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      setFormError("");
      return;
    }

    setSubmitting(true);
    setFieldErrors({});
    setFormError("");
    try {
      await authApi.signUp({
        universityId: verifiedStudent.university_id,
        username: cleanUsername,
        password,
      });
      setStep(3);
    } catch (error) {
      if (error.code === "USERNAME_TAKEN") {
        setFieldErrors({ username: t("signup.errors.usernameTaken") });
      } else if (error.code === "ALREADY_LINKED") {
        setFieldErrors({ universityId: t("signup.errors.alreadyLinked") });
      } else if (error.code === "STUDENT_NOT_FOUND") {
        setFieldErrors({ universityId: t("signup.errors.studentNotFound") });
      } else {
        const errors = getFieldErrors(error, t);
        setFieldErrors(errors);
        setFormError(Object.keys(errors).length ? "" : requestError(error, t));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const finishRegistration = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setFieldErrors({});
    setFormError("");

    try {
      const preferences = {
        preferred_language: preferredLanguage,
        preferred_theme: preferredTheme,
      };
      if (fullName.trim()) preferences.full_name = fullName.trim();
      if (birthdate) preferences.birthdate = birthdate;
      await authApi.saveOnboarding(preferences);
      await setLanguage(preferredLanguage);
      setTheme(preferredTheme);
      await refresh();
      navigate(PATHS.student.dashboard, { replace: true });
    } catch (error) {
      const errors = getFieldErrors(error, t);
      setFieldErrors(errors);
      setFormError(Object.keys(errors).length ? "" : requestError(error, t));
    } finally {
      setSubmitting(false);
    }
  };

  const steps = [
    t("signup.steps.verification"),
    t("signup.steps.account"),
    t("signup.steps.onboarding"),
  ];

  return (
    <div
      className="relative flex min-h-dvh items-center justify-center overflow-x-hidden bg-cover bg-center p-4 sm:p-8"
      style={{ backgroundImage: `url(${nuCampus})` }}
    >
      <div className="absolute inset-0 bg-surface/85 backdrop-blur-sm" aria-hidden="true" />
      <div className="fixed end-4 top-4 z-20">
        <PreferenceControls className="rounded-full border border-outline-variant bg-surface-container-lowest/90 px-2 py-1 shadow-card backdrop-blur" />
      </div>

      <main className="relative z-10 w-full max-w-xl">
        <div className="mb-5 flex items-center justify-center gap-3 text-center">
          <img src={nuLogo} alt={t("common:app.university")} className="h-11 w-11 object-contain" />
          <div className="text-start">
            <p className="font-serif text-headline-md font-semibold text-primary">
              {t("branding.acops")}
            </p>
            <p className="text-body-sm text-on-surface-variant">{t("branding.nuCs")}</p>
          </div>
        </div>

        <Card className="overflow-hidden">
          <div className="space-y-5 p-5 sm:p-8">
            <header className="text-center">
              <p className="text-label-sm font-semibold uppercase tracking-wider text-primary">
                {t("signup.stepCount", { current: step, total: steps.length })}
              </p>
              <h1 className="mt-1 font-serif text-headline-lg font-semibold text-on-surface">
                {t(`signup.titles.${step}`)}
              </h1>
              <p className="mt-1 text-body-md text-on-surface-variant">
                {t(`signup.descriptions.${step}`)}
              </p>
            </header>

            <ol className="grid grid-cols-3 gap-2" aria-label={t("signup.progress")}>
              {steps.map((label, index) => {
                const number = index + 1;
                const active = number === step;
                const complete = number < step;
                return (
                  <li
                    key={label}
                    aria-current={active ? "step" : undefined}
                    className={`flex items-center gap-2 border-t-2 pt-2 text-label-sm ${
                      active || complete
                        ? "border-primary text-primary"
                        : "border-outline-variant text-on-surface-variant"
                    }`}
                  >
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-surface-container text-label-sm">
                      {complete ? <Icon name="check" size={16} /> : number}
                    </span>
                    <span className="hidden sm:inline">{label}</span>
                  </li>
                );
              })}
            </ol>

            {formError && (
              <div
                role="alert"
                className="rounded-lg border border-error/30 bg-error-container/60 px-4 py-3 text-body-sm text-on-error-container"
              >
                {formError}
              </div>
            )}

            {step === 1 && (
              <form onSubmit={lookupStudent} className="space-y-5" noValidate>
                <Field
                  label={t("signup.fields.universityId")}
                  hint={t("signup.hints.universityId")}
                  error={fieldErrors.universityId}
                  required
                >
                  {(props) => (
                    <Input
                      {...props}
                      maxLength={32}
                      autoComplete="off"
                      autoCapitalize="none"
                      value={universityId}
                      onChange={(event) => {
                        setUniversityId(event.target.value);
                        clearError("universityId");
                      }}
                    />
                  )}
                </Field>
                <Button type="submit" className="w-full" loading={submitting}>
                  {t("signup.actions.verify")}
                </Button>
              </form>
            )}

            {step === 2 && (
              <form onSubmit={createAccount} className="space-y-4" noValidate>
                <div className="flex items-start gap-3 rounded-lg border border-success/30 bg-success-container/50 p-3 text-on-success-container">
                  <Icon name="verified" size={20} className="mt-0.5 shrink-0" />
                  <div className="min-w-0 text-body-sm">
                    <p className="font-semibold">{t("signup.verified")}</p>
                    <p>
                      {t("signup.fields.universityId")}:{" "}
                      <span className="font-mono">{verifiedStudent?.university_id}</span>
                    </p>
                    <p>
                      {t("signup.fields.cohort")}: {verifiedStudent?.cohort_year}
                    </p>
                    {fieldErrors.universityId && (
                      <p role="alert" className="mt-1 text-error">
                        {fieldErrors.universityId}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    className="ms-auto text-label-md font-semibold underline"
                    onClick={() => {
                      setStep(1);
                      setFieldErrors({});
                      setFormError("");
                    }}
                  >
                    {t("signup.actions.edit")}
                  </button>
                </div>

                <Field
                  label={t("username")}
                  hint={t("signup.hints.username")}
                  error={fieldErrors.username}
                  required
                >
                  {(props) => (
                    <Input
                      {...props}
                      maxLength={64}
                      autoComplete="username"
                      autoCapitalize="none"
                      value={username}
                      onChange={(event) => {
                        setUsername(event.target.value);
                        clearError("username");
                      }}
                    />
                  )}
                </Field>

                <Field
                  label={t("password")}
                  hint={t("signup.hints.password")}
                  error={fieldErrors.password}
                  required
                >
                  {(props) => (
                    <Input
                      {...props}
                      maxLength={128}
                      type="password"
                      autoComplete="new-password"
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        clearError("password");
                      }}
                    />
                  )}
                </Field>

                <Field label={t("confirmPassword")} error={fieldErrors.confirmPassword} required>
                  {(props) => (
                    <Input
                      {...props}
                      maxLength={128}
                      type="password"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(event) => {
                        setConfirmPassword(event.target.value);
                        clearError("confirmPassword");
                      }}
                    />
                  )}
                </Field>

                <Button type="submit" className="w-full" loading={submitting}>
                  {t("signup.actions.createAccount")}
                </Button>
              </form>
            )}

            {step === 3 && (
              <form onSubmit={finishRegistration} className="space-y-4" noValidate>
                <Field
                  label={t("signup.fields.fullName")}
                  hint={t("signup.optional")}
                  error={fieldErrors.fullName}
                >
                  {(props) => (
                    <Input
                      {...props}
                      maxLength={200}
                      autoComplete="name"
                      value={fullName}
                      onChange={(event) => {
                        setFullName(event.target.value);
                        clearError("fullName");
                      }}
                    />
                  )}
                </Field>

                <Field
                  label={t("signup.fields.birthdate")}
                  hint={t("signup.optional")}
                  error={fieldErrors.birthdate}
                >
                  {(props) => (
                    <Input
                      {...props}
                      type="date"
                      autoComplete="bday"
                      value={birthdate}
                      onChange={(event) => {
                        setBirthdate(event.target.value);
                        clearError("birthdate");
                      }}
                    />
                  )}
                </Field>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={t("signup.fields.language")} error={fieldErrors.preferred_language}>
                    {(props) => (
                      <Select
                        {...props}
                        value={preferredLanguage}
                        onChange={(event) => {
                          setLanguageChoice(event.target.value);
                          clearError("preferred_language");
                        }}
                        options={[
                          { value: "en", label: t("signup.languages.en") },
                          { value: "ar", label: t("signup.languages.ar") },
                        ]}
                      />
                    )}
                  </Field>
                  <Field label={t("signup.fields.theme")} error={fieldErrors.preferred_theme}>
                    {(props) => (
                      <Select
                        {...props}
                        value={preferredTheme}
                        onChange={(event) => {
                          setThemeChoice(event.target.value);
                          clearError("preferred_theme");
                        }}
                        options={[
                          { value: "light", label: t("common:preferences.light") },
                          { value: "dark", label: t("common:preferences.dark") },
                        ]}
                      />
                    )}
                  </Field>
                </div>

                <Button type="submit" className="w-full" loading={submitting}>
                  {t("signup.actions.finish")}
                </Button>
              </form>
            )}
          </div>
        </Card>

        {step < 3 && (
          <p className="mt-5 text-center text-body-sm text-on-surface">
            {t("signup.haveAccount")}{" "}
            <Link
              to={PATHS.login}
              className="font-semibold text-primary underline-offset-2 hover:underline"
            >
              {t("backToSignIn")}
            </Link>
          </p>
        )}
      </main>
    </div>
  );
}
