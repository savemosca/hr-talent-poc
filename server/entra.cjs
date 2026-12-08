"use strict";
// Microsoft Entra ID sign-in: OpenID Connect authorization code flow with PKCE and a confidential client.
const crypto = require("node:crypto");

const CLOCK_SKEW = 300;
const random = () => crypto.randomBytes(32).toString("base64url");

function entraClient(config) {
  const issuerBase = `${config.authority}/${config.tenantId}/v2.0`;
  let metadata, keys;
  async function getJson(url, options) {
    const response = await fetch(url, { ...options, redirect: "error", signal: AbortSignal.timeout(10000) });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw Error(`Entra ID returned ${response.status} ${body.error || ""}`.trim());
    return body;
  }
  async function discover() {
    if (!metadata) {
      const found = await getJson(`${issuerBase}/.well-known/openid-configuration`);
      if (found.issuer !== issuerBase) throw Error("Unexpected Entra ID issuer.");
      metadata = found;
    }
    return metadata;
  }
  async function signingKey(kid) {
    // Microsoft rotates its keys, so an unknown key triggers one refresh.
    for (const refresh of [false, true]) {
      if (!keys || refresh) keys = (await getJson((await discover()).jwks_uri)).keys;
      const jwk = keys.find((k) => k.kid === kid && k.kty === "RSA");
      if (jwk) return crypto.createPublicKey({ key: jwk, format: "jwk" });
    }
    throw Error("Unknown signing key.");
  }
  async function verifyToken(token, nonce) {
    const parts = String(token).split(".");
    if (parts.length !== 3) throw Error("Malformed ID token.");
    const [header, claims] = parts
      .slice(0, 2)
      .map((part) => JSON.parse(Buffer.from(part, "base64url").toString("utf8")));
    if (header.alg !== "RS256") throw Error("Unexpected token algorithm.");
    const signed = Buffer.from(parts[0] + "." + parts[1]);
    if (!crypto.verify("RSA-SHA256", signed, await signingKey(header.kid), Buffer.from(parts[2], "base64url")))
      throw Error("Invalid token signature.");
    const now = Date.now() / 1000;
    if (claims.iss !== issuerBase || claims.tid !== config.tenantId) throw Error("Token from another tenant.");
    if (claims.aud !== config.clientId) throw Error("Token for another application.");
    if (!(claims.exp > now - CLOCK_SKEW) || (claims.nbf && claims.nbf > now + CLOCK_SKEW))
      throw Error("Expired token.");
    if (claims.nonce !== nonce) throw Error("Token does not match this sign-in.");
    if (!claims.oid) throw Error("Token without a user ID.");
    return claims;
  }
  return {
    async start() {
      const { authorization_endpoint } = await discover();
      const attempt = { state: random(), nonce: random(), verifier: random() };
      const url = new URL(authorization_endpoint);
      url.search = new URLSearchParams({
        client_id: config.clientId,
        response_type: "code",
        response_mode: "query",
        redirect_uri: config.redirectUri,
        scope: "openid profile",
        state: attempt.state,
        nonce: attempt.nonce,
        code_challenge: crypto.createHash("sha256").update(attempt.verifier).digest("base64url"),
        code_challenge_method: "S256",
        // On shared computers the person always confirms which account to use.
        prompt: "select_account",
      });
      return { url: url.href, attempt };
    },
    // Returns the user, or null when the account is valid but not authorised for this application.
    async finish(code, attempt) {
      const { token_endpoint } = await discover();
      const tokens = await getJson(token_endpoint, {
        method: "POST",
        body: new URLSearchParams({
          grant_type: "authorization_code",
          client_id: config.clientId,
          client_secret: config.clientSecret,
          code,
          redirect_uri: config.redirectUri,
          code_verifier: attempt.verifier,
        }),
      });
      const claims = await verifyToken(tokens.id_token, attempt.nonce);
      if (config.requiredRole && ![].concat(claims.roles || []).includes(config.requiredRole)) return null;
      return {
        id: `entra:${claims.oid}`,
        name: claims.name || claims.preferred_username || claims.oid,
        provider: "entra",
      };
    },
  };
}
module.exports = { entraClient };
