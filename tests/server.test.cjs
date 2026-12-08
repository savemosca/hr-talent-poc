"use strict";
// End-to-end tests of the sign-in server, with a simulated Entra ID.
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { after, before, test } = require("node:test");
const { readConfig } = require("../server/config.cjs");
const { createApp } = require("../server/server.cjs");

const TENANT = "11111111-1111-1111-1111-111111111111",
  CLIENT = "22222222-2222-2222-2222-222222222222",
  PASSWORD = "correct horse battery";
const folder = fs.mkdtempSync(path.join(os.tmpdir(), "talentflow-"));
const usersFile = path.join(folder, "data", "users.json");
const listen = (server) => new Promise((done) => server.listen(0, "127.0.0.1", () => done(server.address().port)));
const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const otherKey = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
let app, origin, entra, authority, issue, lastTokenRequest;
const logs = [];

before(async () => {
  entra = http.createServer(async (req, res) => {
    const base = `${authority}/${TENANT}/v2.0`;
    const json = (value) => res.end(JSON.stringify(value));
    if (req.url.endsWith("openid-configuration"))
      return json({
        issuer: base,
        authorization_endpoint: authority + "/authorize",
        token_endpoint: authority + "/token",
        jwks_uri: authority + "/keys",
      });
    if (req.url === "/keys") return json({ keys: [{ ...publicKey.export({ format: "jwk" }), kid: "key-1" }] });
    let body = "";
    for await (const chunk of req) body += chunk;
    lastTokenRequest = new URLSearchParams(body);
    json({ id_token: issue() });
  });
  authority = `http://127.0.0.1:${await listen(entra)}`;
  // The port is needed before the server starts, because it is part of its public address.
  const probe = http.createServer();
  const port = await listen(probe);
  await new Promise((done) => probe.close(done));
  origin = `http://localhost:${port}`;
  const config = readConfig({
    PORT: String(port),
    USERS_FILE: usersFile,
    ENTRA_TENANT_ID: TENANT,
    ENTRA_CLIENT_ID: CLIENT,
    ENTRA_CLIENT_SECRET: "secret",
    ENTRA_AUTHORITY: authority,
    ENTRA_REQUIRED_ROLE: "Dashboard.Access",
  });
  app = createApp(config, (line) => logs.push(line));
  await app.users.add("Anna@example.com", "Anna <Test>", PASSWORD);
  await new Promise((done) => app.server.listen(port, "127.0.0.1", done));
});
after(() => {
  for (const server of [app.server, entra]) {
    server.closeAllConnections();
    server.close();
  }
  fs.rmSync(folder, { recursive: true });
});

const get = (url, cookie = "") =>
  fetch(origin.replace("localhost", "127.0.0.1") + url, { redirect: "manual", headers: { cookie } });
const post = (url, fields = {}, cookie = "", from = origin) =>
  fetch(origin.replace("localhost", "127.0.0.1") + url, {
    method: "POST",
    redirect: "manual",
    headers: { cookie, ...(from && { origin: from }) },
    body: new URLSearchParams(fields),
  });
const cookieOf = (response, name = "talentflow-session") =>
  response.headers
    .getSetCookie()
    .find((c) => c.startsWith(name + "="))
    ?.split(";")[0];
const signIn = async (username = "anna@example.com", password = PASSWORD) =>
  post("/auth/login", { username, password });

test("nothing is served without signing in", async () => {
  assert.equal((await get("/")).headers.get("location"), "/login");
  for (const url of ["/index.html", "/js/app.js", "/style.css", "/auth/me"])
    assert.equal((await get(url)).status, 401, url);
  const page = await get("/login");
  assert.equal(page.status, 200);
  assert.match(page.headers.get("content-security-policy"), /script-src 'self';/);
  assert.match(await page.text(), /Microsoft/);
  assert.ok(!(await (await get("/login?message=<script>")).text()).includes('<script>"'));
});

test("icons and manifest are available before signing in", async () => {
  const manifest = await (await get("/site.webmanifest")).json();
  const page = await (await get("/login")).text();
  const linked = [...page.matchAll(/(?:href|src)="(\/(?:assets|site)[^"]+)"/g)].map((m) => m[1]);
  for (const url of ["/favicon.ico", ...linked, ...manifest.icons.map((icon) => "/" + icon.src)]) {
    const response = await get(url);
    assert.equal(response.status, 200, url);
    assert.match(response.headers.get("content-type"), /^(image|application\/manifest)/, url);
  }
  assert.equal((await get("/assets/portraits/demo-portrait-sprite.png")).status, 401);
});

test("local users sign in and out", async () => {
  const response = await signIn("  ANNA@example.com ");
  assert.equal(response.headers.get("location"), "/");
  assert.match(response.headers.getSetCookie()[0], /HttpOnly; SameSite=Lax/);
  const cookie = cookieOf(response);
  assert.match(await (await get("/", cookie)).text(), /TalentFlow/);
  assert.deepEqual(await (await get("/auth/me", cookie)).json(), {
    id: "local:anna@example.com",
    name: "Anna <Test>",
    provider: "local",
  });
  await post("/auth/logout", {}, cookie);
  assert.equal((await get("/auth/me", cookie)).status, 401);
});

test("private files stay private even when signed in", async () => {
  const cookie = cookieOf(await signIn());
  for (const url of [
    "/server/data/users.json",
    "/.env",
    "/server/server.cjs",
    "/js/..%2f.env",
    "/package.json",
    "/js/../.git/config",
  ])
    assert.equal((await get(url, cookie)).status, 404, url);
});

test("requests from other sites are refused", async () => {
  for (const from of ["https://evil.example", "null", ""])
    assert.equal(
      (await post("/auth/login", { username: "anna@example.com", password: PASSWORD }, "", from)).status,
      403,
    );
});

test("passwords are hashed and the file is restricted", () => {
  const text = fs.readFileSync(usersFile, "utf8");
  assert.ok(!text.includes(PASSWORD));
  if (process.platform !== "win32") assert.equal(fs.statSync(usersFile).mode & 0o777, 0o600);
  assert.ok(!logs.join().includes(PASSWORD));
});

test("disabling a user or changing the password ends open sessions", async () => {
  await app.users.add("bruno", "Bruno", PASSWORD);
  let cookie = cookieOf(await signIn("bruno"));
  app.users.setDisabled("bruno", true);
  assert.equal((await get("/auth/me", cookie)).status, 401);
  assert.match((await signIn("bruno")).headers.get("location"), /invalid/);
  app.users.setDisabled("bruno", false);
  cookie = cookieOf(await signIn("bruno"));
  await app.users.setPassword("bruno", "another long password");
  assert.equal((await get("/auth/me", cookie)).status, 401);
  await assert.rejects(app.users.setPassword("bruno", "short"), /between 12/);
});

test("sessions expire when idle and passive checks do not extend them", async () => {
  const cookie = cookieOf(await signIn()),
    session = app.sessions.get(cookie.split("=")[1]);
  session.seen -= 20 * 60000;
  const seen = session.seen;
  assert.equal((await get("/auth/me?passive", cookie)).status, 200);
  assert.equal(session.seen, seen);
  await get("/auth/me", cookie);
  assert.ok(session.seen > seen);
  session.seen -= 31 * 60000;
  assert.equal((await get("/auth/me", cookie)).status, 401);
});

test("repeated failures are blocked, also in parallel", async () => {
  await app.users.add("carla", "Carla", PASSWORD);
  const results = await Promise.all(Array.from({ length: 8 }, () => signIn("carla", "wrong password")));
  assert.equal(results.filter((r) => r.headers.get("location").includes("invalid")).length, 5);
  assert.match((await signIn("carla")).headers.get("location"), /limited/);
  assert.equal((await signIn()).headers.get("location"), "/");
});

// Runs a Microsoft sign-in; change() alters the token before it is signed.
async function entraSignIn({ change = () => {}, key = privateKey, header = {}, state } = {}) {
  const start = await get("/auth/entra"),
    cookie = cookieOf(start, "talentflow-signin"),
    request = new URL(start.headers.get("location")).searchParams;
  issue = () => {
    const now = Math.floor(Date.now() / 1000);
    const claims = {
      iss: `${authority}/${TENANT}/v2.0`,
      aud: CLIENT,
      tid: TENANT,
      oid: "user-1",
      name: "Dario",
      nonce: request.get("nonce"),
      nbf: now,
      exp: now + 3600,
      roles: ["Dashboard.Access"],
    };
    change(claims);
    const body = [{ alg: "RS256", kid: "key-1", ...header }, claims]
      .map((part) => Buffer.from(JSON.stringify(part)).toString("base64url"))
      .join(".");
    return body + "." + crypto.sign("RSA-SHA256", Buffer.from(body), key).toString("base64url");
  };
  const callback = `/auth/entra/callback?code=abc&state=${state ?? request.get("state")}`;
  return { response: await get(callback, cookie), request, cookie, callback };
}

test("Entra ID users sign in with PKCE", async () => {
  const { response, request, cookie, callback } = await entraSignIn();
  assert.equal(response.headers.get("location"), "/");
  assert.equal(request.get("redirect_uri"), origin + "/auth/entra/callback");
  assert.equal(
    crypto.createHash("sha256").update(lastTokenRequest.get("code_verifier")).digest("base64url"),
    request.get("code_challenge"),
  );
  assert.deepEqual(await (await get("/auth/me", cookieOf(response))).json(), {
    id: "entra:user-1",
    name: "Dario",
    provider: "entra",
  });
  assert.match((await get(callback, cookie)).headers.get("location"), /failed/, "a sign-in cannot be replayed");
});

test("invalid Entra ID responses are refused", async () => {
  const cases = {
    "wrong signature": { key: otherKey },
    "no algorithm": { header: { alg: "none" } },
    "unknown key": { header: { kid: "other" } },
    "other tenant": { change: (c) => (c.tid = CLIENT) },
    "other issuer": { change: (c) => (c.iss = "https://evil.example") },
    "other application": { change: (c) => (c.aud = TENANT) },
    expired: { change: (c) => (c.exp -= 7200) },
    "other nonce": { change: (c) => (c.nonce = "x") },
    "other state": { state: "x" },
  };
  for (const [name, options] of Object.entries(cases)) {
    const { response } = await entraSignIn(options);
    assert.match(response.headers.get("location"), /message=failed/, name);
    assert.equal(cookieOf(response), undefined, name);
  }
  const { response } = await entraSignIn({ change: (c) => delete c.roles });
  assert.match(response.headers.get("location"), /message=denied/);
});

test("unsafe settings are refused", () => {
  assert.throws(() => readConfig({ BASE_URL: "http://dashboard.example" }), /https/);
  assert.throws(() => readConfig({ ENTRA_TENANT_ID: TENANT }), /together/);
  assert.throws(
    () => readConfig({ ENTRA_TENANT_ID: "common", ENTRA_CLIENT_ID: CLIENT, ENTRA_CLIENT_SECRET: "x" }),
    /IDs/,
  );
  assert.throws(() => readConfig({ BASE_URL: "https://dashboard.example" }), /TRUST_PROXY/);
  assert.equal(readConfig({ BASE_URL: "https://dashboard.example", TRUST_PROXY: "1" }).secure, true);
  const ids = { ENTRA_TENANT_ID: TENANT, ENTRA_CLIENT_ID: CLIENT };
  assert.throws(() => readConfig({ ...ids, ENTRA_CLIENT_SECRET: "x" }), /ENTRA_REQUIRED_ROLE/);
  const secretFile = path.join(folder, "secret");
  fs.writeFileSync(secretFile, "from-file\n");
  assert.equal(
    readConfig({ ...ids, ENTRA_CLIENT_SECRET_FILE: secretFile, ENTRA_ALLOW_WITHOUT_ROLE: "1" }).entra.clientSecret,
    "from-file",
  );
});

// Starts a second server with other settings and returns a function that posts a sign-in to it.
async function otherServer(env) {
  const other = createApp(readConfig({ USERS_FILE: usersFile, ...env }), () => {});
  const port = await listen(other.server);
  const base = `http://127.0.0.1:${port}`;
  const attempt = (password, forwarded) =>
    fetch(base + "/auth/login", {
      method: "POST",
      redirect: "manual",
      headers: { origin: env.BASE_URL, "x-forwarded-for": forwarded },
      body: new URLSearchParams({ username: "anna@example.com", password }),
    }).then((r) => r.headers.get("location"));
  const close = () => (other.server.closeAllConnections(), other.server.close());
  return { base, attempt, close };
}

test("changing port, IPv6 address or forwarded entries does not reset the limit", async () => {
  const { base, attempt, close } = await otherServer({ BASE_URL: "https://dashboard.example", TRUST_PROXY: "1" });
  const sources = {
    port: (i) => `203.0.113.9:${50000 + i}`,
    "IPv6 host": (i) => `2001:db8:1:1::${i + 1}`,
    "IPv6 with port": (i) => `[2001:db8:2:2::${i + 1}]:${50000 + i}`,
    "invented entries": (i) => `198.51.100.${i}, 203.0.113.10`,
  };
  for (const [name, source] of Object.entries(sources)) {
    const results = [];
    for (let i = 0; i < 6; i++) results.push(await attempt("wrong password", source(i)));
    assert.equal(results.filter((r) => r.includes("invalid")).length, 5, name);
  }
  assert.equal(await attempt(PASSWORD, "203.0.113.200"), "/", "other addresses are not affected");
  assert.match((await fetch(base + "/login")).headers.get("strict-transport-security"), /max-age/);
  close();
});

test("anonymous visitors cannot block Microsoft sign-in", async () => {
  for (let i = 0; i < 20; i++)
    await Promise.all(Array.from({ length: 50 }, () => get("/auth/entra").then((r) => r.text())));
  assert.match((await get("/auth/entra")).headers.get("location"), /authorize/);
  const forged = await get("/auth/entra/callback?code=a&state=b", "talentflow-signin=" + "A".repeat(80));
  assert.match(forged.headers.get("location"), /failed/);
});

test("a damaged users file refuses access without stopping the server", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  const file = path.join(folder, "damaged.json"),
    lines = [];
  const other = createApp(readConfig({ USERS_FILE: file }), (line) => lines.push(line));
  const port = await listen(other.server);
  other.sessions.set("abc", {
    user: { provider: "local", username: "anna", version: "1" },
    seen: Date.now(),
    expires: Date.now() + 1e6,
  });
  fs.writeFileSync(file, "{ damaged");
  t.mock.timers.tick(60000);
  assert.match(lines.join(), /Cannot check local users/);
  const response = await fetch(`http://127.0.0.1:${port}/auth/me`, { headers: { cookie: "talentflow-session=abc" } });
  assert.equal(response.status, 500);
  other.server.closeAllConnections();
  other.server.close();
});

test("the command line manages users", () => {
  const file = path.join(folder, "cli.json");
  const run = (args, input = "") =>
    spawnSync(process.execPath, [path.join(__dirname, "../server/manage-users.cjs"), ...args], {
      input,
      encoding: "utf8",
      env: { ...process.env, USERS_FILE: file },
    });
  assert.match(run(["add", "elena", "Elena", "Test"], `${PASSWORD}\n${PASSWORD}\n`).stdout, /Done/);
  assert.match(run(["add", "fabio"], `${PASSWORD}\nother password\n`).stderr, /do not match/);
  run(["disable", "elena"]);
  assert.equal(run(["list"]).stdout, "elena\tElena Test\t(disabled)\n");
});
