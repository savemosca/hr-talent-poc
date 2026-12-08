"use strict";
// Local users: a JSON file with salted scrypt hashes, readable only by the account that runs the server.
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { promisify } = require("node:util");
const scrypt = promisify(crypto.scrypt);

const COST = { N: 2 ** 17, r: 8, p: 1 };
const MIN_PASSWORD = 12,
  MAX_PASSWORD = 256;
const normalize = (username) => String(username).trim().normalize("NFKC").toLowerCase();

// Each hash uses about 128 MB on purpose, to slow down guessing; at most two run together to limit the total.
let running = 0;
const waiting = [];
async function derive(password, salt, cost) {
  if (running >= 2) await new Promise((resume) => waiting.push(resume));
  else running++;
  try {
    return await scrypt(password.normalize("NFKC"), salt, 32, { ...cost, maxmem: 256 * cost.N * cost.r });
  } finally {
    // The slot passes directly to the next in line, if any.
    if (waiting.length) waiting.shift()();
    else running--;
  }
}
async function hashPassword(password) {
  if (password.length < MIN_PASSWORD || password.length > MAX_PASSWORD)
    throw Error(`The password must have between ${MIN_PASSWORD} and ${MAX_PASSWORD} characters.`);
  const salt = crypto.randomBytes(16);
  return { ...COST, salt: salt.toString("base64"), hash: (await derive(password, salt, COST)).toString("base64") };
}
async function matches(password, stored) {
  const { N, r, p, salt, hash } = stored;
  const actual = await derive(password, Buffer.from(salt, "base64"), { N, r, p });
  return crypto.timingSafeEqual(actual, Buffer.from(hash, "base64"));
}
// Compared against when the user does not exist, so both cases take the same time.
const DUMMY = {
  ...COST,
  salt: crypto.randomBytes(16).toString("base64"),
  hash: crypto.randomBytes(32).toString("base64"),
};

function userStore(file) {
  const read = () => {
    try {
      return JSON.parse(fs.readFileSync(file, "utf8"));
    } catch (error) {
      if (error.code === "ENOENT") return {};
      throw error;
    }
  };
  const write = (users) => {
    fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    const temporary = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(temporary, JSON.stringify(users, null, 2), { mode: 0o600 });
    fs.renameSync(temporary, file);
  };
  const find = (username) => {
    const users = read(),
      key = normalize(username);
    return Object.hasOwn(users, key) ? { username: key, ...users[key] } : null;
  };
  const change = (username, update) => {
    const users = read(),
      key = normalize(username);
    if (!Object.hasOwn(users, key)) throw Error(`User not found: ${key}`);
    update(users, key);
    write(users);
  };
  return {
    find,
    list: () => Object.entries(read()).map(([username, user]) => ({ username, ...user })),
    async add(username, name, password) {
      const key = normalize(username);
      if (!/^[^\s\p{C}]{3,100}$/u.test(key)) throw Error("The username must have 3 to 100 characters, without spaces.");
      if (find(key)) throw Error(`User already exists: ${key}`);
      const stored = await hashPassword(password);
      // "version" changes with the password, which ends the sessions opened before.
      write({
        ...read(),
        [key]: { name: name.trim() || key, disabled: false, version: crypto.randomUUID(), password: stored },
      });
    },
    async setPassword(username, password) {
      const stored = await hashPassword(password);
      change(username, (users, key) => Object.assign(users[key], { password: stored, version: crypto.randomUUID() }));
    },
    setDisabled: (username, disabled) =>
      change(username, (users, key) => Object.assign(users[key], { disabled, version: crypto.randomUUID() })),
    remove: (username) => change(username, (users, key) => delete users[key]),
    async verify(username, password) {
      const user = find(username),
        valid = password.length <= MAX_PASSWORD && (await matches(password, user?.password || DUMMY));
      return valid && user && !user.disabled ? user : null;
    },
  };
}
module.exports = { userStore, normalize };
