# Sign Up Page Documentation

## 1. Page Overview
The **Sign Up Page** is the self-registration interface for prospective or newly admitted Nile University students. Its purpose is to allow students to create their digital credentials, match their identity against the official university student roster, and initiate first-time account setup.

## 2. Target User
- **Roles**: Unregistered or newly admitted Nile University students.
- **Access**: Public unauthenticated access.

## 3. Page Sections
1. **University ID verification**: Submit the University ID and display the verified ID and cohort year.
2. **Account creation**: Choose a username, password, and password confirmation.
3. **Onboarding**: Optionally enter full name and birthdate, then choose language and theme.

## 4. Features and Functionality
- Verifies the student against the university roster before account creation.
- Validates username format, password length, and password confirmation.
- Shows backend lookup, duplicate-account, duplicate-username, and request errors inline.
- Saves optional onboarding fields, refreshes the session, and redirects to the Student Dashboard.

## 5. UI Components
- Reuses `Field`, `Input`, `Select`, `Button`, and `Card` from the shared UI system.
- Uses the global language and theme controls and supports Arabic RTL layout.

## 6. Interactions
- University ID lookup advances to account creation only after verification.
- Account creation establishes the backend session; onboarding saves the selected language and theme.
- Completion redirects to `/student` without asking the student to sign in again.

## 7. Technologies Used
- **React 19**: Component lifecycle.
- **Tailwind CSS v4**: Container centering and card styling.
- **react-i18next**: Internationalization key references.

## 8. Implementation Details
- **Component File**: [`src/pages/public/SignUpPage.jsx`](../src/pages/public/SignUpPage.jsx)
- **Route Path**: `PATHS.signUp` (`"/signup"`)
- **Route Guard**: `GuestOnly` in `src/routes/guards.jsx`.

## 9. Data and APIs
- Reuses `authApi.lookupUniversityId` (`POST /auth/signup/lookup`).
- Reuses `authApi.signUp` (`POST /auth/signup`); the backend signs the new account in.
- Reuses `authApi.saveOnboarding` (`PATCH /me/onboarding`) for `full_name`, `birthdate`, `preferred_language`, and `preferred_theme`.
- API requests use the configured real backend or the existing mock service.

## 10. Responsive Design
- Responsive card geometry centered vertically and horizontally across desktop, tablet, and mobile screens.

## 11. Implementation Status
- **Status**: **Implemented**.
- **Notes**: Frontend flow and API payloads were verified with mocked and intercepted API responses. A live backend was not available for end-to-end testing.
