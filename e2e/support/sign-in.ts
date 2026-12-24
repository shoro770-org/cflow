import type { Page } from "@playwright/test";

// Signing in against the local mock identity provider (never Google); shared by the journeys.
export const PROVIDER = "http://127.0.0.1:4181";
export const IDENTITIES = {
  owner: { sub: "sub-owner-e2e", email: "owner@example.test", name: "Owner Display" },
  spouse: { sub: "sub-spouse-e2e", email: "spouse@example.test", name: "Spouse Display" },
  // Another new user of the ledger on port 4193: the second attempt of TC-E2E-021.
  newcomer: { sub: "sub-newcomer-e2e", email: "newcomer@example.test", name: "New Display" },
  stranger: { sub: "sub-stranger-e2e", email: "stranger@example.test", name: "Stranger Display" },
};

export async function signInAs(
  page: Page,
  who: keyof typeof IDENTITIES | (typeof IDENTITIES)["owner"],
): Promise<void> {
  const identity = typeof who === "string" ? IDENTITIES[who] : who;
  const query = new URLSearchParams(identity).toString();
  await page.request.get(`${PROVIDER}/__identity?${query}`);
  await page.goto("/login");
  await page.getByTestId("sign-in").click();
}
