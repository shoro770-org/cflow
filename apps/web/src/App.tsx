import { DirectionContext, MantineProvider } from "@mantine/core";
import { useEffect, useMemo, useState } from "react";
import { I18nextProvider } from "react-i18next";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import {
  createI18n,
  isLanguage,
  resolveDirection,
  type DirectionSetting,
  type Language,
} from "./i18n/index.js";
import { Settings } from "./settings/Settings.js";
import { signedOutHere, useSession } from "./session/index.js";
import { Dashboard } from "./dashboard/Dashboard.js";
import { Templates } from "./templates/Templates.js";
import { Charity } from "./charity/Charity.js";
import {
  CharityOff,
  CharityQuestion,
  CharityTrackingContext,
  IncomeCountsContext,
} from "./charity/tracking.js";
import { Categories } from "./categories/Categories.js";
import { Transactions } from "./dashboard/Transactions.js";
import { LoginScreen } from "./shell/LoginScreen.js";
import { Access } from "./shell/Access.js";
import { ImportPage } from "./features/import/ImportPage.js";
import { ImportTabs } from "./features/import/ImportTabs.js";
import { ImportHistory } from "./features/import/history/ImportHistory.js";
import { NotFound } from "./shell/NotFound.js";
import { MigrationPage } from "./features/migration/MigrationPage.js";
import { Shell } from "./shell/Shell.js";
import { QueuePage } from "./features/queue/QueuePage.js";
import { RulesPage } from "./features/rules/RulesPage.js";

// Font stack from the visual direction (docs/ux/visual-direction.md); Heebo is self-hosted (D-107).
const THEME = {
  fontFamily: '"Heebo", "Assistant", "Noto Sans Hebrew", system-ui, "Segoe UI", sans-serif',
};

function initialLanguage(): Language {
  const fromUrl = new URLSearchParams(window.location.search).get("lng");
  return isLanguage(fromUrl) ? fromUrl : "he";
}

// Signed-out visitors of "/" go straight to Google (one click fewer). After an explicit sign-out they
// get the login screen instead, so signing out does not bounce them back into Google.
function StartSignIn() {
  useEffect(() => {
    window.location.assign("/api/auth/google/start");
  }, []);
  return null;
}

// `signedIn` is a fixed answer for tests that render a screen directly; without it the app asks the server.
export function App({ signedIn }: { signedIn?: boolean }) {
  const { state, signOut, setCharityTracking } = useSession(signedIn === undefined);
  const isSignedIn = signedIn ?? state.status === "signedIn";
  const loading = signedIn === undefined && state.status === "loading";
  const displayName = state.status === "signedIn" ? state.user.displayName : null;
  const [language, setLanguage] = useState<Language>(initialLanguage);
  // Read once: moving to another screen drops the parameter before the settings may have arrived.
  const [languageFromUrl] = useState(() =>
    isLanguage(new URLSearchParams(window.location.search).get("lng")),
  );
  const [i18n] = useState(() => createI18n(language));
  const [directionSetting, setDirectionSetting] = useState<DirectionSetting>("auto");
  const direction = resolveDirection(language, directionSetting);
  const signedInSession = state.status === "signedIn";
  const csrfToken = state.status === "signedIn" ? state.csrfToken : "";
  const fromSession = state.status === "signedIn" ? state.charityTracking : undefined;
  const charity = signedIn === undefined ? fromSession : "on";
  const incomeCounts = state.status === "signedIn" && state.incomeCounts;

  // The household's stored language and direction apply when a session starts (FR-SET-05); an explicit
  // ?lng= in the URL (tests, pseudo-locale) wins over the stored language.
  useEffect(() => {
    if (signedIn !== undefined || !signedInSession) return;
    const read = async () => {
      const response = await fetch("/api/settings");
      if (!response.ok) return;
      const stored = (await response.json()) as { language: string; direction: DirectionSetting };
      if (!languageFromUrl && isLanguage(stored.language)) setLanguage(stored.language);
      setDirectionSetting(stored.direction);
    };
    // Settings that cannot be read leave the page in the language and direction it has.
    read().catch(() => undefined);
  }, [signedIn, signedInSession, languageFromUrl]);

  useEffect(() => {
    void i18n.changeLanguage(language);
    document.documentElement.dir = direction;
    document.documentElement.lang = language === "qps" ? "he" : language;
  }, [i18n, language, direction]);

  // Mantine's own provider reads the direction once, so a stored direction that arrives later would need the whole
  // screen built again, without a file chosen meanwhile. The direction is this component's, and it only passes down.
  const directionForMantine = useMemo(
    () => ({
      dir: direction,
      setDirection: setDirectionSetting,
      toggleDirection: () => setDirectionSetting(direction === "rtl" ? "ltr" : "rtl"),
    }),
    [direction],
  );

  return (
    <I18nextProvider i18n={i18n}>
      <DirectionContext.Provider value={directionForMantine}>
        <MantineProvider defaultColorScheme="light" theme={THEME}>
          <CharityTrackingContext.Provider value={charity}>
            <IncomeCountsContext.Provider value={incomeCounts}>
              <BrowserRouter>
                <Routes>
                  <Route
                    path="/login"
                    element={
                      isSignedIn ? (
                        <Navigate to="/" replace />
                      ) : (
                        <LoginScreen onSwitchLanguage={setLanguage} />
                      )
                    }
                  />
                  <Route
                    path="/"
                    element={
                      // Not null: the router would then show the screen itself, before the server has said who is
                      // signed in, and build it again (without a file chosen meanwhile) after the answer.
                      loading ? (
                        <></>
                      ) : isSignedIn ? (
                        <Shell
                          onSwitchLanguage={setLanguage}
                          onSignOut={signedIn === undefined ? signOut : undefined}
                          displayName={displayName}
                          notice={
                            <CharityQuestion csrfToken={csrfToken} onAnswer={setCharityTracking} />
                          }
                        />
                      ) : signedIn === undefined && !signedOutHere() ? (
                        <StartSignIn />
                      ) : (
                        <Navigate to="/login" replace />
                      )
                    }
                  >
                    <Route index element={<Dashboard />} />
                    <Route path="transactions" element={<Transactions />} />
                    <Route path="queue" element={<QueuePage />} />
                    <Route
                      path="charity"
                      element={
                        charity === "on" ? (
                          <Charity />
                        ) : charity === undefined ? null : (
                          <CharityOff />
                        )
                      }
                    />
                    <Route path="categories" element={<Categories />} />
                    <Route path="rules" element={<RulesPage />} />
                    <Route path="migration" element={<MigrationPage csrfToken={csrfToken} />} />
                    <Route path="templates" element={<Templates />} />
                    <Route
                      path="settings"
                      element={
                        <Settings
                          csrfToken={csrfToken}
                          onCharity={setCharityTracking}
                          onApply={(next) => {
                            setLanguage(next.language);
                            setDirectionSetting(next.direction);
                          }}
                        />
                      }
                    />
                    <Route path="import" element={<ImportTabs />}>
                      <Route index element={<ImportPage csrfToken={csrfToken} />} />
                      <Route path="history" element={<ImportHistory csrfToken={csrfToken} />} />
                    </Route>
                    <Route
                      path="settings/users"
                      element={<Access csrfToken={csrfToken} onOwnSessionsEnded={signOut} />}
                    />
                    <Route path="*" element={<NotFound />} />
                  </Route>
                </Routes>
              </BrowserRouter>
            </IncomeCountsContext.Provider>
          </CharityTrackingContext.Provider>
        </MantineProvider>
      </DirectionContext.Provider>
    </I18nextProvider>
  );
}
