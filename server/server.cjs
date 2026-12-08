"use strict";
// Serves the dashboard to signed-in people only. Employee data never reaches this server: it stays in the browser.
const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { readConfig } = require("./config.cjs");
const { entraClient } = require("./entra.cjs");
const { loginPage } = require("./login-page.cjs");
const { userStore, normalize } = require("./users.cjs");

const ROOT = path.join(__dirname, "..");
const MINUTE = 60000;
const IDLE = 30 * MINUTE,
  MAX_SESSION = 8 * 60 * MINUTE,
  SIGN_IN_TIME = 10 * MINUTE,
  LIMIT_WINDOW = 15 * MINUTE;
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};
const HEADERS = {
  "Content-Security-Policy":
    "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
  "Cache-Control": "no-store",
};
// Only these files can be requested; everything else in the folder stays private.
function publicFiles() {
  const files = new Map([
    ["/", "index.html"],
    ["/index.html", "index.html"],
    ["/style.css", "style.css"],
    ["/outputs/sample-data/TalentFlow-sample-data.xlsx", "outputs/sample-data/TalentFlow-sample-data.xlsx"],
  ]);
  for (const [folder, extension] of [
    ["js", ".js"],
    ["assets/portraits", ".png"],
  ])
    for (const name of fs.readdirSync(path.join(ROOT, folder)))
      if (name.endsWith(extension)) files.set(`/${folder}/${name}`, `${folder}/${name}`);
  return files;
}

// Counts failures per key and forgets them after the window.
function limiter(max) {
  const failures = new Map();
  const current = (key) => {
    const entry = failures.get(key);
    if (entry && entry.until > Date.now()) return entry;
    failures.delete(key);
    return null;
  };
  return {
    blocked: (key) => (current(key)?.count || 0) >= max,
    fail(key) {
      const entry = current(key) || { count: 0, until: Date.now() + LIMIT_WINDOW };
      entry.count++;
      failures.set(key, entry);
    },
    undo(key) {
      const entry = current(key);
      if (entry) entry.count--;
    },
    clear: (key) => failures.delete(key),
    sweep: () => [...failures.keys()].forEach(current),
  };
}

function createApp(config, log = console.log) {
  const users = userStore(config.usersFile),
    entra = config.entra && entraClient(config.entra),
    files = publicFiles(),
    sessions = new Map(),
    attempts = new Map(),
    perUser = limiter(5),
    perAddress = limiter(30);
  // The __Host- prefix stops other sites on the same domain from setting the cookie; it requires https.
  const prefix = config.secure ? "__Host-" : "",
    SESSION = prefix + "talentflow-session",
    ATTEMPT = prefix + "talentflow-signin";
  const token = () => crypto.randomBytes(32).toString("base64url");
  const cookie = (name, value, maxAge) =>
    `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${config.secure ? "; Secure" : ""}`;
  const cookieValue = (req, name) =>
    (req.headers.cookie || "")
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(name + "="))
      ?.slice(name.length + 1);
  const audit = (event, req, who) =>
    log(JSON.stringify({ time: new Date().toISOString(), event, user: who, address: address(req) }));
  const address = (req) =>
    (config.trustProxy &&
      String(req.headers["x-forwarded-for"] || "")
        .split(",")
        .at(-1)
        .trim()) ||
    req.socket.remoteAddress;

  const isValid = (session) => {
    const now = Date.now();
    if (now > session.expires || now > session.seen + IDLE) return false;
    if (session.user.provider !== "local") return true;
    // Disabling, removing or changing the password of a local user takes effect at once.
    const user = users.find(session.user.username);
    return Boolean(user && !user.disabled && user.version === session.user.version);
  };
  function sessionOf(req, passive = false) {
    const id = cookieValue(req, SESSION),
      session = id && sessions.get(id);
    if (!session) return null;
    if (!isValid(session)) {
      sessions.delete(id);
      return null;
    }
    if (!passive) session.seen = Date.now();
    return session;
  }
  function send(res, status, body = "", headers = {}) {
    res.writeHead(status, { ...HEADERS, ...headers });
    res.end(body);
  }
  const redirect = (res, location, cookies = []) => send(res, 303, "", { Location: location, "Set-Cookie": cookies });
  const toLogin = (res, message = "", cookies) => redirect(res, "/login" + (message && "?message=" + message), cookies);
  function openSession(req, res, user, cookies = []) {
    sessions.delete(cookieValue(req, SESSION));
    const id = token(),
      now = Date.now();
    sessions.set(id, { user, seen: now, expires: now + MAX_SESSION });
    audit("sign-in", req, user.id);
    redirect(res, "/", [...cookies, cookie(SESSION, id, MAX_SESSION / 1000)]);
  }
  async function readForm(req) {
    let body = "";
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 4096) throw Object.assign(Error("Form too large."), { status: 413 });
    }
    return new URLSearchParams(body);
  }

  async function login(req, res) {
    const form = await readForm(req),
      username = normalize(form.get("username") || "").slice(0, 100),
      from = address(req),
      key = from + " " + username;
    if (perUser.blocked(key) || perAddress.blocked(from)) {
      audit("sign-in-blocked", req, username);
      return toLogin(res, "limited");
    }
    // Counted before the check, so parallel requests cannot exceed the limit.
    perUser.fail(key);
    perAddress.fail(from);
    const user = await users.verify(username, form.get("password") || "");
    if (!user) {
      audit("sign-in-failed", req, username);
      return toLogin(res, "invalid");
    }
    perUser.clear(key);
    perAddress.undo(from);
    openSession(req, res, {
      id: "local:" + user.username,
      username: user.username,
      name: user.name,
      version: user.version,
      provider: "local",
    });
  }
  async function entraStart(req, res) {
    if (attempts.size >= 10000) return toLogin(res, "failed");
    const { url, attempt } = await entra.start(),
      id = token();
    attempts.set(id, { ...attempt, expires: Date.now() + SIGN_IN_TIME });
    redirect(res, url, [cookie(ATTEMPT, id, SIGN_IN_TIME / 1000)]);
  }
  async function entraCallback(req, res, query) {
    const id = cookieValue(req, ATTEMPT),
      attempt = attempts.get(id),
      clear = [cookie(ATTEMPT, "", 0)];
    attempts.delete(id);
    if (!attempt || attempt.expires < Date.now() || query.get("state") !== attempt.state || !query.get("code")) {
      audit("entra-rejected", req, query.get("error") ? "provider-error" : "invalid-state");
      return toLogin(res, "failed", clear);
    }
    const user = await entra.finish(query.get("code"), attempt);
    if (!user) {
      audit("entra-not-authorised", req, "");
      return toLogin(res, "denied", clear);
    }
    openSession(req, res, user, clear);
  }

  async function handle(req, res) {
    const url = new URL(req.url, config.origin),
      route = `${req.method === "HEAD" ? "GET" : req.method} ${url.pathname}`;
    // Forms are accepted only from this site, which blocks cross-site request forgery.
    if (req.method === "POST" && req.headers.origin !== config.origin) return send(res, 403, "Forbidden");
    switch (route) {
      case "GET /login":
        if (sessionOf(req)) return redirect(res, "/");
        return send(
          res,
          200,
          loginPage({
            acceptLanguage: req.headers["accept-language"],
            message: url.searchParams.get("message") || "",
            entra: Boolean(entra),
          }),
          { "Content-Type": TYPES[".html"] },
        );
      case "GET /auth/login.css":
      case "GET /auth/login.js": {
        const name = path.basename(url.pathname);
        return send(res, 200, fs.readFileSync(path.join(__dirname, name)), {
          "Content-Type": TYPES[path.extname(name)],
        });
      }
      case "POST /auth/login":
        return login(req, res);
      case "POST /auth/logout": {
        const session = sessionOf(req);
        if (session) audit("sign-out", req, session.user.id);
        sessions.delete(cookieValue(req, SESSION));
        return toLogin(res, "", [cookie(SESSION, "", 0)]);
      }
      case "GET /auth/me": {
        const session = sessionOf(req, url.searchParams.has("passive"));
        if (!session) return send(res, 401);
        const { id, name, provider } = session.user;
        return send(res, 200, JSON.stringify({ id, name, provider }), { "Content-Type": "application/json" });
      }
    }
    if (entra && (route === "GET /auth/entra" || route === "GET /auth/entra/callback"))
      try {
        return await (url.pathname.endsWith("callback")
          ? entraCallback(req, res, url.searchParams)
          : entraStart(req, res));
      } catch (error) {
        log(`Entra ID sign-in failed: ${error.message}`);
        return toLogin(res, "failed", [cookie(ATTEMPT, "", 0)]);
      }
    if (!sessionOf(req)) return url.pathname === "/" ? toLogin(res) : send(res, 401, "Sign in required");
    const file = route.startsWith("GET ") && files.get(url.pathname);
    if (!file) return send(res, 404, "Not found");
    send(res, 200, fs.readFileSync(path.join(ROOT, file)), { "Content-Type": TYPES[path.extname(file)] });
  }
  const server = http.createServer((req, res) =>
    handle(req, res).catch((error) => {
      if (!error.status) log(`Request failed: ${error.message}`);
      if (!res.headersSent) send(res, error.status || 500, "Request failed", { Connection: "close" });
    }),
  );
  server.requestTimeout = 30000;
  const sweep = setInterval(() => {
    for (const [id, session] of sessions) if (!isValid(session)) sessions.delete(id);
    for (const [id, attempt] of attempts) if (attempt.expires < Date.now()) attempts.delete(id);
    perUser.sweep();
    perAddress.sweep();
  }, MINUTE);
  sweep.unref();
  server.on("close", () => clearInterval(sweep));
  return { server, users, sessions };
}

if (require.main === module) {
  try {
    const envFile = path.join(ROOT, ".env");
    if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
    const config = readConfig(process.env),
      { server, users } = createApp(config);
    server.listen(config.port, config.host, () => {
      console.log(`TalentFlow is available at ${config.origin}`);
      console.log(`Entra ID: ${config.entra ? "enabled, redirect URI " + config.entra.redirectUri : "not configured"}`);
      if (!users.list().length) console.log("No local users yet. Add one with: npm run users -- add <username>");
    });
  } catch (error) {
    console.error(`Cannot start: ${error.message}`);
    process.exitCode = 1;
  }
}
module.exports = { createApp };
