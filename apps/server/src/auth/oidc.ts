import * as client from "openid-client";
import type { Config } from "../config/index.js";
import type { VerifiedIdentity } from "./allow-list.js";

// Authorization code flow with PKCE, state and nonce (ADR 0004). Scopes: openid email profile only.
// openid-client validates iss, aud, exp, nonce and the code exchange; we additionally require `sub`.
export interface OidcTransaction {
  state: string;
  nonce: string;
  codeVerifier: string;
}

export class OidcFlow {
  private configuration: Promise<client.Configuration> | undefined;

  constructor(private readonly config: Config) {}

  private redirectUri(): string {
    return new URL("/api/auth/google/callback", this.config.PUBLIC_BASE_URL).toString();
  }

  private discover(): Promise<client.Configuration> {
    const { OIDC_ISSUER, OIDC_CLIENT_ID, OIDC_CLIENT_SECRET } = this.config;
    if (
      OIDC_CLIENT_ID === undefined ||
      OIDC_CLIENT_SECRET === undefined ||
      this.config.PUBLIC_BASE_URL === undefined
    ) {
      throw new Error("Sign-in is not configured");
    }
    // Plain HTTP is accepted only outside production (the local mock provider of the tests).
    const insecure = this.config.NODE_ENV !== "production" ? [client.allowInsecureRequests] : [];
    if (this.configuration !== undefined) return this.configuration;
    const discovery = client.discovery(
      new URL(OIDC_ISSUER),
      OIDC_CLIENT_ID,
      OIDC_CLIENT_SECRET,
      undefined,
      {
        execute: insecure,
      },
    );
    this.configuration = discovery;
    // A failed call is not kept: the next sign-in asks the provider again.
    discovery.catch(() => {
      this.configuration = undefined;
    });
    return discovery;
  }

  async begin(reconfirm = false): Promise<{ url: URL; transaction: OidcTransaction }> {
    const configuration = await this.discover();
    const transaction: OidcTransaction = {
      state: client.randomState(),
      nonce: client.randomNonce(),
      codeVerifier: client.randomPKCECodeVerifier(),
    };
    const url = client.buildAuthorizationUrl(configuration, {
      redirect_uri: this.redirectUri(),
      scope: "openid email profile",
      state: transaction.state,
      nonce: transaction.nonce,
      code_challenge: await client.calculatePKCECodeChallenge(transaction.codeVerifier),
      code_challenge_method: "S256",
      prompt: reconfirm ? "login" : "select_account",
      ...(reconfirm ? { max_age: "0" } : {}),
    });
    return { url, transaction };
  }

  async complete(callbackUrl: URL, transaction: OidcTransaction): Promise<VerifiedIdentity> {
    const configuration = await this.discover();
    const tokens = await client.authorizationCodeGrant(configuration, callbackUrl, {
      pkceCodeVerifier: transaction.codeVerifier,
      expectedState: transaction.state,
      expectedNonce: transaction.nonce,
      idTokenExpected: true,
    });
    const claims = tokens.claims();
    if (claims === undefined || typeof claims.email !== "string")
      throw new Error("Identity token has no e-mail");
    return {
      sub: claims.sub,
      email: claims.email,
      emailVerified: claims["email_verified"] === true,
      name: typeof claims["name"] === "string" ? claims["name"] : undefined,
    };
  }
}
