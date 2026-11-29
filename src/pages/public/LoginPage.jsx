import { useTranslation } from "react-i18next";
import { AuthShell } from "@/features/auth/AuthShell";
import { LoginForm } from "@/features/auth/LoginForm";

export default function LoginPage() {
  const { t } = useTranslation("auth");
  return (
    <AuthShell title={t("signInTitle")} subtitle={t("welcomeSubtitle")}>
      <LoginForm />
    </AuthShell>
  );
}
