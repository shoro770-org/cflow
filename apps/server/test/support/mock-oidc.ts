import { createHash, randomUUID } from "node:crypto";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { exportJWK, generateKeyPair, SignJWT } from "jose";

// A local stand-in for Google (ADR 0004): discovery, authorization, token and key endpoints. Tests never
// contact Google and never use a real credential.
export interface MockIdentity {
  sub: string;
  email: string;
  emailVerified?: boolean;
  name?: string;
}

export interface MockOidc {
  issuer: string;
  clientId: string;
  clientSecret: string;
  setClientSecret(secret: string): void;
  /** The identity the next sign-in will present. */
  signInAs(identity: MockIdentity): void;
  authorizeRequests: URL[];
  close(): Promise<void>;
}

export async function startMockOidc(clientId = "mock-client", port = 0): Promise<MockOidc> {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const jwk = { ...(await exportJWK(publicKey)), kid: "mock-key", alg: "RS256", use: "sig" };
  let identity: MockIdentity = { sub: "unset", email: "unset@example.test" };
  let clientSecret = "mock-secret-1";
  const codes = new Map<string, { nonce: string; challenge: string; identity: MockIdentity }>();
  const authorizeRequests: URL[] = [];
  let issuer = "";

  const server: Server = createServer((req, res) => {
    void (async () => {
      const url = new URL(req.url ?? "/", issuer);
      const json = (status: number, body: unknown) => {
        res.writeHead(status, { "content-type": "application/json" });
        res.end(JSON.stringify(body));
      };
      if (url.pathname === "/.well-known/openid-configuration") {
        return json(200, {
          issuer,
          authorization_endpoint: `${issuer}/authorize`,
          token_endpoint: `${issuer}/token`,
          jwks_uri: `${issuer}/jwks`,
          response_types_supported: ["code"],
          subject_types_supported: ["public"],
          id_token_signing_alg_values_supported: ["RS256"],
          token_endpoint_auth_methods_supported: ["client_secret_basic", "client_secret_post"],
          code_challenge_methods_supported: ["S256"],
        });
      }
      // Test control: choose the identity of the next sign-in (used by the end-to-end journey).
      if (url.pathname === "/__identity") {
        identity = {
          sub: url.searchParams.get("sub") ?? "unset",
          email: url.searchParams.get("email") ?? "unset@example.test",
          ...(url.searchParams.has("name") ? { name: url.searchParams.get("name") ?? "" } : {}),
        };
        return json(200, { ok: true });
      }
      if (url.pathname === "/jwks") return json(200, { keys: [jwk] });
      if (url.pathname === "/authorize") {
        authorizeRequests.push(url);
        const code = randomUUID();
        codes.set(code, {
          nonce: url.searchParams.get("nonce") ?? "",
          challenge: url.searchParams.get("code_challenge") ?? "",
          identity,
        });
        const back = new URL(url.searchParams.get("redirect_uri") ?? "");
        back.searchParams.set("code", code);
        back.searchParams.set("state", url.searchParams.get("state") ?? "");
        res.writeHead(302, { location: back.toString() });
        return res.end();
      }
      if (url.pathname === "/token" && req.method === "POST") {
        const chunks: Buffer[] = [];
        for await (const chunk of req) chunks.push(chunk as Buffer);
        const form = new URLSearchParams(Buffer.concat(chunks).toString());
        const basic = req.headers.authorization?.startsWith("Basic ")
          ? Buffer.from(req.headers.authorization.slice(6), "base64").toString().split(":")
          : [form.get("client_id"), form.get("client_secret")];
        const entry = codes.get(form.get("code") ?? "");
        const verifier = form.get("code_verifier") ?? "";
        const challenge = createHash("sha256").update(verifier).digest("base64url");
        if (basic[1] !== clientSecret || entry === undefined || entry.challenge !== challenge) {
          return json(400, { error: "invalid_grant" });
        }
        codes.delete(form.get("code") ?? "");
        const idToken = await new SignJWT({
          email: entry.identity.email,
          email_verified: entry.identity.emailVerified ?? true,
          ...(entry.identity.name === undefined ? {} : { name: entry.identity.name }),
          nonce: entry.nonce,
        })
          .setProtectedHeader({ alg: "RS256", kid: "mock-key" })
          .setIssuer(issuer)
          .setAudience(clientId)
          .setSubject(entry.identity.sub)
          .setIssuedAt()
          .setExpirationTime("5m")
          .sign(privateKey);
        return json(200, {
          access_token: randomUUID(),
          token_type: "Bearer",
          expires_in: 300,
          id_token: idToken,
        });
      }
      return json(404, { error: "not_found" });
    })();
  });
  await new Promise<void>((resolve) => server.listen(port, "127.0.0.1", resolve));
  issuer = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    issuer,
    clientId,
    get clientSecret() {
      return clientSecret;
    },
    setClientSecret: (secret) => {
      clientSecret = secret;
    },
    signInAs: (next) => {
      identity = next;
    },
    authorizeRequests,
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}
