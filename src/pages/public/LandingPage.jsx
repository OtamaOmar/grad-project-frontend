import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { Badge, Button, Dialog, Icon } from "@/components/ui";
import { ROLE_HOME } from "@/config/roles";
import { useAuth } from "@/hooks/useAuth";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { PreferenceControls } from "@/layouts/shell/PreferenceControls";
import { PATHS } from "@/routes/paths";
import nuLogo from "@/assets/nu-logo.png";

// Students sign in with their university ID only; there is no student password signup.
const STUDENT_SIGN_IN = `${PATHS.login}?as=student`;

const SECTIONS = ["overview", "planning", "progress", "decisions", "getStarted"];

const PLANNING_TOOLS = [
  { key: "courses", icon: "menu_book" },
  { key: "programs", icon: "account_tree" },
  { key: "studyPlans", icon: "schema" },
  { key: "bylaws", icon: "gavel" },
  { key: "terms", icon: "calendar_month" },
  { key: "gradeScales", icon: "grading" },
];

const PROGRESS_ITEMS = [
  { key: "transcript", icon: "receipt_long" },
  { key: "gpa", icon: "functions" },
  { key: "credits", icon: "school" },
  { key: "standing", icon: "verified_user" },
];

const DECISION_STEPS = [
  { key: "term", icon: "calendar_month" },
  { key: "review", icon: "manage_search" },
  { key: "record", icon: "fact_check" },
];

const ROLE_CARDS = [
  { key: "admin", icon: "admin_panel_settings", badgeTone: "primary" },
  { key: "coordinator", icon: "hub", badgeTone: "warning" },
  { key: "student", icon: "school", badgeTone: "success" },
  { key: "advisor", icon: "assignment_ind", badgeTone: "neutral" },
];

export default function LandingPage() {
  const { t } = useTranslation(["landing", "common"]);
  useDocumentTitle(`${t("systemTitle")} - ${t("universityName")}`);

  const { user } = useAuth();
  const navigate = useNavigate();
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("overview");
  const scrollAreaRef = useRef(null);

  useEffect(() => {
    const root = scrollAreaRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        const current = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (current) setActiveSection(current.target.id);
      },
      { root, rootMargin: "-44% 0px -44% 0px" },
    );

    root.querySelectorAll("main section[id]").forEach((section) => observer.observe(section));

    return () => observer.disconnect();
  }, []);

  const scrollToSection = (id, event) => {
    event.preventDefault();
    const root = scrollAreaRef.current;
    const section = root?.querySelector(`#${id}`);
    if (!root || !section) return;

    const headerHeight = root.querySelector("header")?.getBoundingClientRect().height ?? 0;
    const top =
      section.getBoundingClientRect().top -
      root.getBoundingClientRect().top +
      root.scrollTop -
      headerHeight;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth";

    root.scrollTo({ top: Math.max(0, top), behavior });
    setActiveSection(id);
  };

  const handleRoleAction = (roleKey) => {
    if (user && user.role === roleKey) {
      navigate(ROLE_HOME[roleKey] ?? PATHS.login);
    } else {
      navigate(PATHS.login);
    }
  };

  return (
    <div
      className="fixed inset-0 overflow-hidden bg-blue-50 p-2 dark:bg-[#080d1f] sm:p-4 lg:p-5"
      style={{
        backgroundImage:
          "linear-gradient(rgb(59 130 246 / 0.08) 1px, transparent 1px), linear-gradient(90deg, rgb(59 130 246 / 0.08) 1px, transparent 1px), radial-gradient(ellipse at 50% 20%, rgb(59 130 246 / 0.14), transparent 58%)",
        backgroundSize: "32px 32px, 32px 32px, 100% 100%",
      }}
    >
      <div className="relative mx-auto h-full w-full max-w-[1480px] overflow-hidden rounded-3xl border border-outline-variant bg-background text-on-background shadow-overlay sm:rounded-[2rem]">
        <div
          ref={scrollAreaRef}
          className="absolute inset-0 overflow-x-hidden overflow-y-auto overscroll-contain scroll-smooth scrollbar-none motion-reduce:scroll-auto"
        >
          <header className="sticky top-0 z-30 border-b border-outline-variant/70 bg-background/85 backdrop-blur-xl">
            <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 px-4 py-3 sm:px-6 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
              <Link
                to={PATHS.landing}
                className="flex min-w-0 items-center gap-2.5"
                aria-label={t("branding")}
              >
                <img
                  src={nuLogo}
                  alt=""
                  className="size-9 shrink-0 rounded-lg object-contain sm:size-10"
                />
                <span className="min-w-0">
                  <span className="block truncate font-serif text-sm font-semibold tracking-tight sm:text-base">
                    {t("branding")}
                  </span>
                  <span className="block truncate text-xs text-on-surface-variant">
                    {t("systemTitle")}
                  </span>
                </span>
              </Link>

              <div className="col-start-2 row-start-1 flex items-center justify-end gap-1 sm:gap-2 lg:col-start-3">
                <PreferenceControls className="rounded-full border border-outline-variant bg-surface-container-low px-1" />
                {user ? (
                  <Button
                    as={Link}
                    to={ROLE_HOME[user.role] ?? PATHS.login}
                    size="sm"
                    icon="dashboard"
                    className="hidden sm:inline-flex"
                  >
                    {t("actions.goToDashboard")}
                  </Button>
                ) : (
                  <>
                    <Button as={Link} to={PATHS.login} variant="secondary" size="sm">
                      {t("actions.signIn")}
                    </Button>
                    <Button
                      size="sm"
                      className="hidden sm:inline-flex"
                      onClick={() => setContactModalOpen(true)}
                    >
                      {t("actions.createAccount")}
                    </Button>
                  </>
                )}
              </div>

              <nav
                aria-label={t("nav.label")}
                className="col-span-2 row-start-2 flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-outline-variant/70 bg-surface-container-low/80 p-1 scrollbar-none lg:col-span-1 lg:col-start-2 lg:row-start-1"
              >
                {SECTIONS.map((id) => (
                  <a
                    key={id}
                    href={`#${id}`}
                    aria-current={activeSection === id ? "location" : undefined}
                    onClick={(event) => scrollToSection(id, event)}
                    className={`shrink-0 rounded-full px-3 py-2 text-xs font-semibold transition-colors sm:px-4 ${
                      activeSection === id
                        ? "bg-primary text-on-primary shadow-card"
                        : "text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
                    }`}
                  >
                    {t(`nav.${id}`)}
                  </a>
                ))}
              </nav>
            </div>
          </header>

          <main>
            <section
              id="overview"
              aria-labelledby="overview-title"
              className="mx-auto flex min-h-[calc(100vh-8rem)] max-w-6xl scroll-mt-24 flex-col items-center justify-center px-5 py-16 text-center sm:px-8 sm:py-20"
            >
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/15 bg-primary-fixed/60 px-4 py-2 text-label-md font-semibold text-primary">
                <Icon name="school" size={18} />
                {t("hero.badge")}
              </div>
              <h1
                id="overview-title"
                className="max-w-4xl font-serif text-4xl font-semibold leading-tight tracking-tight text-on-surface sm:text-5xl lg:text-6xl"
              >
                {t("hero.headline")}
              </h1>
              <p className="mt-6 max-w-2xl text-base leading-relaxed text-on-surface-variant sm:text-lg">
                {t("hero.description")}
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Button
                  as="a"
                  href="#planning"
                  iconEnd="arrow_forward"
                  onClick={(event) => scrollToSection("planning", event)}
                >
                  {t("actions.explore")}
                </Button>
                <Button as={Link} to={STUDENT_SIGN_IN} variant="secondary">
                  {t("actions.studentSignIn")}
                </Button>
              </div>
              <div className="mt-14 grid w-full max-w-4xl gap-3 sm:grid-cols-3">
                {["records", "decisions", "languages"].map((key) => (
                  <div
                    key={key}
                    className="flex items-center justify-center gap-2 rounded-2xl border border-outline-variant/70 bg-surface-container-lowest/80 px-4 py-4 text-sm font-semibold text-on-surface shadow-card"
                  >
                    <Icon
                      name={
                        key === "records"
                          ? "description"
                          : key === "decisions"
                            ? "fact_check"
                            : "translate"
                      }
                      size={19}
                      className="text-primary"
                    />
                    {t(`features.${key}`)}
                  </div>
                ))}
              </div>
            </section>

            <section
              id="planning"
              aria-labelledby="planning-title"
              className="scroll-mt-24 border-y border-outline-variant/70 bg-surface-container-low/55"
            >
              <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
                <div className="max-w-3xl">
                  <p className="mb-3 text-label-md font-bold uppercase tracking-wider text-primary">
                    {t("planning.eyebrow")}
                  </p>
                  <h2
                    id="planning-title"
                    className="font-serif text-3xl font-semibold leading-tight tracking-tight text-on-surface sm:text-4xl"
                  >
                    {t("planning.title")}
                  </h2>
                  <p className="mt-4 text-base leading-relaxed text-on-surface-variant">
                    {t("planning.description")}
                  </p>
                </div>
                <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {PLANNING_TOOLS.map(({ key, icon }) => (
                    <article
                      key={key}
                      className="rounded-2xl border border-outline-variant/70 bg-surface-container-lowest p-5 shadow-card transition-transform duration-200 hover:-translate-y-1"
                    >
                      <span className="mb-4 grid size-11 place-items-center rounded-xl bg-primary-fixed text-primary">
                        <Icon name={icon} size={22} />
                      </span>
                      <h3 className="font-semibold text-on-surface">
                        {t(`planning.items.${key}.title`)}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">
                        {t(`planning.items.${key}.description`)}
                      </p>
                    </article>
                  ))}
                </div>
              </div>
            </section>

            <section id="progress" aria-labelledby="progress-title" className="scroll-mt-24">
              <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[0.85fr_1.15fr] lg:items-center">
                <div>
                  <p className="mb-3 text-label-md font-bold uppercase tracking-wider text-primary">
                    {t("progress.eyebrow")}
                  </p>
                  <h2
                    id="progress-title"
                    className="font-serif text-3xl font-semibold leading-tight tracking-tight text-on-surface sm:text-4xl"
                  >
                    {t("progress.title")}
                  </h2>
                  <p className="mt-4 text-base leading-relaxed text-on-surface-variant">
                    {t("progress.description")}
                  </p>
                  <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-outline-variant bg-surface-container-low px-4 py-2 text-sm text-on-surface-variant">
                    <Icon name="lock" size={17} className="text-primary" />
                    {t("progress.privacy")}
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {PROGRESS_ITEMS.map(({ key, icon }) => (
                    <article
                      key={key}
                      className="flex min-h-36 flex-col justify-between rounded-2xl border border-outline-variant/70 bg-surface-container-lowest p-5 shadow-card"
                    >
                      <Icon name={icon} size={23} className="text-primary" />
                      <h3 className="mt-6 font-semibold text-on-surface">
                        {t(`progress.items.${key}`)}
                      </h3>
                    </article>
                  ))}
                </div>
              </div>
            </section>

            <section
              id="decisions"
              aria-labelledby="decisions-title"
              className="scroll-mt-24 border-y border-outline-variant/70 bg-surface-container-low/55"
            >
              <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
                <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
                  <div>
                    <p className="mb-3 text-label-md font-bold uppercase tracking-wider text-primary">
                      {t("decisions.eyebrow")}
                    </p>
                    <h2
                      id="decisions-title"
                      className="font-serif text-3xl font-semibold leading-tight tracking-tight text-on-surface sm:text-4xl"
                    >
                      {t("decisions.title")}
                    </h2>
                    <p className="mt-4 text-base leading-relaxed text-on-surface-variant">
                      {t("decisions.description")}
                    </p>
                  </div>
                  <div className="rounded-3xl border border-outline-variant/70 bg-surface-container-lowest p-5 shadow-card sm:p-7">
                    <ol className="space-y-5">
                      {DECISION_STEPS.map(({ key, icon }, index) => (
                        <li key={key} className="flex items-start gap-4">
                          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary-fixed text-primary">
                            <Icon name={icon} size={21} />
                          </span>
                          <div>
                            <p className="text-xs font-bold uppercase tracking-wider text-primary">
                              {t("decisions.step", { number: index + 1 })}
                            </p>
                            <h3 className="mt-1 font-semibold text-on-surface">
                              {t(`decisions.steps.${key}.title`)}
                            </h3>
                            <p className="mt-1 text-sm leading-relaxed text-on-surface-variant">
                              {t(`decisions.steps.${key}.description`)}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ol>
                    <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-outline-variant/70 pt-5">
                      <span className="text-sm font-semibold text-on-surface">
                        {t("decisions.componentsLabel")}
                      </span>
                      {["lecture", "tutorial", "lab"].map((key) => (
                        <Badge key={key} tone="outline">
                          {t(`decisions.components.${key}`)}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section id="getStarted" aria-labelledby="get-started-title" className="scroll-mt-24">
              <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
                <div className="mx-auto max-w-3xl text-center">
                  <p className="mb-3 text-label-md font-bold uppercase tracking-wider text-primary">
                    {t("getStarted.eyebrow")}
                  </p>
                  <h2
                    id="get-started-title"
                    className="font-serif text-3xl font-semibold leading-tight tracking-tight text-on-surface sm:text-4xl"
                  >
                    {t("getStarted.title")}
                  </h2>
                  <p className="mt-4 text-base leading-relaxed text-on-surface-variant">
                    {t("getStarted.description")}
                  </p>
                </div>
                <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {ROLE_CARDS.map(({ key, icon, badgeTone }) => (
                    <article
                      key={key}
                      className="flex flex-col rounded-2xl border border-outline-variant/70 bg-surface-container-lowest p-5 shadow-card"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="grid size-10 place-items-center rounded-xl bg-primary-fixed text-primary">
                          <Icon name={icon} size={21} />
                        </span>
                        <Badge tone={badgeTone}>{t(`common:roles.${key}`, key)}</Badge>
                      </div>
                      <h3 className="mt-5 font-semibold text-on-surface">
                        {t(`roles.title.${key}`)}
                      </h3>
                      <p className="mt-2 flex-1 text-sm leading-relaxed text-on-surface-variant">
                        {t(`roles.desc.${key}`)}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleRoleAction(key)}
                        className="mt-5 inline-flex items-center justify-between rounded-xl border border-outline-variant px-3 py-2 text-sm font-semibold text-primary transition-colors hover:bg-primary hover:text-on-primary"
                      >
                        <span>{t(`roles.action.${key}`)}</span>
                        <Icon name="arrow_forward" size={17} flipRtl />
                      </button>
                    </article>
                  ))}
                </div>
                <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
                  <Button as={Link} to={PATHS.login} icon="login">
                    {t("actions.signIn")}
                  </Button>
                  <Button as={Link} to={STUDENT_SIGN_IN} variant="secondary">
                    {t("actions.studentSignIn")}
                  </Button>
                </div>
              </div>
            </section>
          </main>

          <footer className="border-t border-outline-variant/70 bg-surface-container-low/60">
            <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-5 text-center text-sm text-on-surface-variant sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:text-start">
              <p>{t("footer.university")}</p>
              <p>{t("footer.tagline")}</p>
            </div>
          </footer>
        </div>

        <nav
          aria-label={t("nav.sectionsLabel")}
          className="pointer-events-none absolute end-4 top-1/2 z-20 hidden -translate-y-1/2 lg:block"
        >
          <ul className="pointer-events-auto flex flex-col items-center gap-3 rounded-full border border-outline-variant/70 bg-background/85 px-2.5 py-3 shadow-card backdrop-blur">
            {SECTIONS.map((id) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  aria-label={t("nav.goTo", { section: t(`nav.${id}`) })}
                  aria-current={activeSection === id ? "location" : undefined}
                  onClick={(event) => scrollToSection(id, event)}
                  className="grid size-4 place-items-center rounded-full focus-visible:outline-offset-2"
                >
                  <span
                    className={`rounded-full transition-all ${
                      activeSection === id ? "h-5 w-1.5 bg-primary" : "size-1.5 bg-outline"
                    }`}
                  />
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <Dialog
        open={contactModalOpen}
        onClose={() => setContactModalOpen(false)}
        title={t("contactModal.title")}
        size="sm"
        footer={
          <div className="flex flex-wrap gap-2">
            <Link
              to={STUDENT_SIGN_IN}
              className="inline-flex h-9 items-center justify-center rounded-md border border-outline-variant px-4 text-xs font-semibold text-on-surface transition-colors hover:bg-surface-container-low"
            >
              {t("contactModal.studentSignIn")}
            </Link>
            <a
              href={`mailto:${t("contactModal.email")}?subject=ACOPS%20Account%20Request`}
              className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 text-xs font-semibold text-on-primary transition-colors hover:bg-primary/90"
            >
              <Icon name="mail" size={16} className="me-1.5" />
              <span>{t("contactModal.email")}</span>
            </a>
            <Button variant="secondary" size="sm" onClick={() => setContactModalOpen(false)}>
              {t("contactModal.close")}
            </Button>
          </div>
        }
      >
        <div className="space-y-3 text-body-sm text-on-surface-variant">
          <p className="leading-relaxed">{t("contactModal.desc")}</p>
          <div className="space-y-1.5 rounded-lg border border-outline-variant bg-surface-container-low p-3 text-xs">
            <div className="flex items-center gap-2 font-medium text-on-surface">
              <Icon name="domain" size={16} className="text-primary" />
              <span>{t("branding")}</span>
            </div>
            <div className="flex items-center gap-2">
              <Icon name="location_on" size={16} />
              <span>{t("contactModal.office")}</span>
            </div>
            <div className="flex items-center gap-2">
              <Icon name="email" size={16} />
              <span>{t("contactModal.email")}</span>
            </div>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
