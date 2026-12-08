"use strict";
// Command line management of local users. Passwords are typed, never passed as arguments.
const fs = require("node:fs");
const path = require("node:path");
const readline = require("node:readline");
const { Writable } = require("node:stream");
const { readConfig } = require("./config.cjs");
const { userStore } = require("./users.cjs");

const USAGE = `Usage: npm run users -- <command>
  list                       show local users
  add <username> [full name] create a user
  password <username>        change a password
  disable <username>         block access and end open sessions
  enable <username>          allow access again
  remove <username>          delete a user`;

// Reads two lines without showing them.
async function newPassword() {
  let muted = false;
  const output = new Writable({
    write(chunk, encoding, done) {
      if (!muted) process.stdout.write(chunk, encoding);
      done();
    },
  });
  const input = readline.createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY });
  const lines = input[Symbol.asyncIterator]();
  const ask = async (label) => {
    process.stdout.write(label);
    muted = true;
    const { value = "" } = await lines.next();
    process.stdout.write("\n");
    return value;
  };
  const first = await ask("New password (at least 12 characters): "),
    second = await ask("Repeat the password: ");
  input.close();
  if (first !== second) throw Error("The passwords do not match.");
  return first;
}

async function main([command, username, ...name]) {
  const envFile = path.join(__dirname, "..", ".env");
  if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
  const users = userStore(readConfig(process.env).usersFile);
  if (command === "list") {
    for (const user of users.list())
      console.log(`${user.username}\t${user.name}${user.disabled ? "\t(disabled)" : ""}`);
    return;
  }
  if (!username || !["add", "password", "disable", "enable", "remove"].includes(command)) throw Error(USAGE);
  if (command === "add") await users.add(username, name.join(" "), await newPassword());
  else if (command === "password") await users.setPassword(username, await newPassword());
  else if (command === "remove") users.remove(username);
  else users.setDisabled(username, command === "disable");
  console.log("Done.");
}
main(process.argv.slice(2)).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
