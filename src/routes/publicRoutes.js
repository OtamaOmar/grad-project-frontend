import { PATHS } from "./paths";
import { lazyPage } from "./lazyPage";

/** Open to everyone. */
export const publicRoutes = [
  { path: PATHS.landing, ...lazyPage(() => import("@/pages/public/LandingPage")) },
];

/** Signed-out only: a signed-in user is sent to their home page. */
export const guestRoutes = [
  { path: PATHS.login, ...lazyPage(() => import("@/pages/public/LoginPage")) },
  {
    path: PATHS.advisorSignUp,
    ...lazyPage(() => import("@/pages/public/AdvisorSignUpPage")),
  },
];
