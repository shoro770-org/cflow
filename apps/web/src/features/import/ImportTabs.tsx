import { Stack, Tabs } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { Outlet, useLocation, useNavigate } from "react-router-dom";

// The Import area has two tabs: a new import and the import history (docs/ux/screens/import-history-undo.md).
// Each tab is its own route, so a link or the back button lands on the right one.
export function ImportTabs() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const value = pathname.startsWith("/import/history") ? "history" : "new";
  return (
    <Stack gap="md">
      <Tabs
        value={value}
        onChange={(next) => void navigate(next === "history" ? "/import/history" : "/import")}
      >
        <Tabs.List>
          <Tabs.Tab value="new" data-testid="import-tab-new">
            {t("import.areaTabs.new")}
          </Tabs.Tab>
          <Tabs.Tab value="history" data-testid="import-tab-history">
            {t("import.areaTabs.history")}
          </Tabs.Tab>
        </Tabs.List>
      </Tabs>
      <Outlet />
    </Stack>
  );
}
