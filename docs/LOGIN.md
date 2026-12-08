# Sign-in with local users and Microsoft Entra ID

The dashboard can be used in two ways:

- **With the server:** people sign in with a local user or their Microsoft work account. Use this for real work.
- **Opening `index.html` directly:** no sign-in, as before. Use this only for the demonstration.

Sign-in controls who can open the application. Employee data is still imported in each person's browser and is never sent to or stored on the server, so it does not control who can read the CSV export: protect that file separately. Everyone who signs in has the same permissions.

## Start the server

Node.js 20.12 or later is required; there are no packages to install.

1. Create a local user. The password is typed when asked and needs at least 12 characters:

   ```sh
   npm run users -- add mario.rossi "Mario Rossi"
   ```

2. Start with `npm start` and open <http://localhost:3000>.

Other commands: `npm run users -- list`, `password`, `disable`, `enable` and `remove`, followed by the username. Disabling, removing or changing a password ends that person's sessions at once. Users are stored in `server/data/users.json`, which is excluded from Git, with salted scrypt hashes. On Windows, restrict that folder to the account that runs the server.

## Connect Entra ID

An Entra administrator does this once:

1. In the Entra admin center, open **App registrations** and create a registration for **accounts in this organizational directory only**.
2. Add a redirect URI of type **Web**: the dashboard address followed by `/auth/entra/callback`, for example `http://localhost:3000/auth/entra/callback` for a test.
3. Under **Certificates & secrets**, create a client secret and note its expiry date: sign-in stops working when it expires.
4. In **Enterprise applications**, open the same application, set **Assignment required** to **Yes** and assign the people or groups allowed in. Without this step, everyone in the company can sign in.
5. Optional: create an app role, assign it and put its value in `ENTRA_REQUIRED_ROLE`. The server then refuses accounts without it.

Copy `.env.example` to `.env`, fill in the tenant ID, client ID and secret **value** (not the secret ID), and restart the server. The Microsoft button appears only when Entra ID is configured.

## Make it available to other computers

Set `BASE_URL` to the https address and put a reverse proxy that provides https (for example IIS or nginx) in front of the server. The server refuses to start with an http address other than localhost. Set `TRUST_PROXY=1` if the proxy adds `X-Forwarded-For`; otherwise the limit on failed sign-ins counts everyone as one address. Keep `HOST=127.0.0.1` so that the server is reachable only through the proxy.

## How it behaves

- A session ends after 30 minutes without activity, after 8 hours, or when the server restarts. Imported data is then removed from the tab and must be imported again.
- Five failed attempts for the same user and address block further attempts for 15 minutes; thirty failures block the address.
- Signing out closes the dashboard session, not the Microsoft account in the browser. The next Microsoft sign-in always asks which account to use.
- Disabling a person in Entra ID prevents new sign-ins; a session already open can last up to 8 hours. Restart the server to end all sessions immediately.
- Multi-factor authentication applies to Microsoft accounts through the company's Entra policies. Local users have a password only: keep them few, for example for emergencies.
- Sign-ins, failures and sign-outs are written to the server output, without passwords.
