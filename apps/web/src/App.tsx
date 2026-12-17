import { DirectionProvider, MantineProvider } from "@mantine/core";
import { useEffect, useState } from "react";
import { I18nextProvider } from "react-i18next";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { createI18n, directionOf, isLanguage, type Language } from "./i18n/index.js";
import { LoginScreen } from "./shell/LoginScreen.js";
import { Shell } from "./shell/Shell.js";

// Font stack from the visual direction (docs/ux/visual-direction.md); Heebo is self-hosted (D-107).
const THEME = {
  fontFamily: '"Heebo", "Assistant", "Noto Sans Hebrew", system-ui, "Segoe UI", sans-serif',
};

function initialLanguage(): Language {
  const fromUrl = new URLSearchParams(window.location.search).get("lng");
  return isLanguage(fromUrl) ? fromUrl : "he";
}

export function App({ signedIn = false }: { signedIn?: boolean }) {
  const [language, setLanguage] = useState<Language>(initialLanguage);
  const [i18n] = useState(() => createI18n(language));
  const direction = directionOf(language);

  useEffect(() => {
    void i18n.changeLanguage(language);
    document.documentElement.dir = direction;
    document.documentElement.lang = language === "qps" ? "he" : language;
  }, [i18n, language, direction]);

  return (
    <I18nextProvider i18n={i18n}>
      <DirectionProvider initialDirection={direction} detectDirection={false} key={direction}>
        <MantineProvider defaultColorScheme="light" theme={THEME}>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginScreen onSwitchLanguage={setLanguage} />} />
              <Route
                path="/"
                element={
                  signedIn ? (
                    <Shell onSwitchLanguage={setLanguage} />
                  ) : (
                    <Navigate to="/login" replace />
                  )
                }
              />
            </Routes>
          </BrowserRouter>
        </MantineProvider>
      </DirectionProvider>
    </I18nextProvider>
  );
}
