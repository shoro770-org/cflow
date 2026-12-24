/** The server's reason why an account was not added or changed; `settings.addAccount.error` holds the texts. */
export async function accountError(response: Response): Promise<string> {
  const body = (await response.json().catch(() => ({}))) as { error?: { code?: string } };
  return body.error?.code ?? "unknown";
}
