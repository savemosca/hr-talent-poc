"use strict";
// Settings from environment variables or a local .env file (never committed). See .env.example.
const path = require("node:path");

const GUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const isLoopback = (url) => ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);

function readConfig(env) {
  const port = Number(env.PORT || 3000);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw Error("PORT must be a valid port number.");
  const base = new URL(env.BASE_URL || `http://localhost:${port}`);
  if (base.pathname !== "/" || base.search || base.hash) throw Error("BASE_URL must not contain a path.");
  if (base.protocol !== "https:" && !(base.protocol === "http:" && isLoopback(base)))
    throw Error("BASE_URL must use https, except on localhost: passwords and sessions would travel unencrypted.");

  const entraValues = [env.ENTRA_TENANT_ID, env.ENTRA_CLIENT_ID, env.ENTRA_CLIENT_SECRET];
  let entra = null;
  if (entraValues.some(Boolean)) {
    if (!entraValues.every(Boolean))
      throw Error("Set ENTRA_TENANT_ID, ENTRA_CLIENT_ID and ENTRA_CLIENT_SECRET together.");
    // A specific tenant is required: "common" or "organizations" would admit accounts of any company.
    if (!GUID.test(env.ENTRA_TENANT_ID) || !GUID.test(env.ENTRA_CLIENT_ID))
      throw Error("ENTRA_TENANT_ID and ENTRA_CLIENT_ID must be the IDs shown in the app registration.");
    const authority = new URL(env.ENTRA_AUTHORITY || "https://login.microsoftonline.com");
    if (authority.protocol !== "https:" && !isLoopback(authority)) throw Error("ENTRA_AUTHORITY must use https.");
    entra = {
      tenantId: env.ENTRA_TENANT_ID.toLowerCase(),
      clientId: env.ENTRA_CLIENT_ID.toLowerCase(),
      clientSecret: env.ENTRA_CLIENT_SECRET,
      requiredRole: env.ENTRA_REQUIRED_ROLE || "",
      authority: authority.origin,
      redirectUri: base.origin + "/auth/entra/callback",
    };
  }
  return {
    port,
    host: env.HOST || "127.0.0.1",
    origin: base.origin,
    secure: base.protocol === "https:",
    trustProxy: env.TRUST_PROXY === "1",
    usersFile: path.resolve(env.USERS_FILE || path.join(__dirname, "data", "users.json")),
    entra,
  };
}
module.exports = { readConfig };
