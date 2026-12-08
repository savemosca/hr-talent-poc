"use strict";
// Sign-in page, rendered by the server in Italian or English.
const TEXT = {
  it: {
    title: "Accedi",
    intro: "Competenze e sviluppo delle persone.",
    username: "Nome utente",
    password: "Password",
    submit: "Accedi",
    entra: "Accedi con l’account aziendale Microsoft",
    or: "oppure",
    invalid: "Nome utente o password non corretti.",
    limited: "Troppi tentativi. Riprova tra 15 minuti.",
    denied: "Il tuo account non è autorizzato a usare questa applicazione. Rivolgiti a HR o IT.",
    failed: "Accesso con Microsoft non riuscito. Riprova o contatta IT.",
    expired: "La sessione è scaduta. Accedi di nuovo.",
  },
  en: {
    title: "Sign in",
    intro: "People’s skills and development.",
    username: "Username",
    password: "Password",
    submit: "Sign in",
    entra: "Sign in with your Microsoft work account",
    or: "or",
    invalid: "Incorrect username or password.",
    limited: "Too many attempts. Try again in 15 minutes.",
    denied: "Your account is not authorised to use this application. Contact HR or IT.",
    failed: "Microsoft sign-in failed. Try again or contact IT.",
    expired: "Your session has expired. Sign in again.",
  },
};
function loginPage({ acceptLanguage = "", message = "", entra = false }) {
  const lang = /^\s*it\b/i.test(acceptLanguage) ? "it" : "en",
    t = TEXT[lang],
    notice = Object.hasOwn(t, message) ? t[message] : "";
  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${t.title} | TalentFlow</title>
  <link rel="icon" href="/assets/icons/favicon.ico" sizes="16x16 32x32 48x48">
  <link rel="icon" href="/assets/icons/icon.svg" type="image/svg+xml" sizes="any">
  <link rel="apple-touch-icon" href="/assets/icons/apple-touch-icon.png">
  <link rel="manifest" href="/site.webmanifest">
  <meta name="theme-color" content="#121f33">
  <link rel="stylesheet" href="/auth/login.css">
  <script src="/auth/login.js"></script>
</head>
<body>
<main>
  <p class="product"><img src="/assets/icons/icon.svg" alt="" width="36" height="36">TalentFlow</p>
  <h1>${t.title}</h1>
  <p class="intro">${t.intro}</p>
  ${notice ? `<p class="message" role="alert">${notice}</p>` : ""}
  ${entra ? `<a class="button primary" href="/auth/entra">${t.entra}</a><p class="or"><span>${t.or}</span></p>` : ""}
  <form method="post" action="/auth/login">
    <label for="username">${t.username}</label>
    <input id="username" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="100" required${entra ? "" : " autofocus"}>
    <label for="password">${t.password}</label>
    <input id="password" name="password" type="password" autocomplete="current-password" maxlength="256" required>
    <button class="button ${entra ? "secondary" : "primary"}" type="submit">${t.submit}</button>
  </form>
</main>
</body>
</html>`;
}
module.exports = { loginPage };
