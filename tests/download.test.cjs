const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawn, spawnSync } = require("node:child_process");
const { copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");

const ROOT = join(__dirname, "..");
const source = (name) => readFileSync(join(ROOT, name), "utf8");
const noPhp = spawnSync("php", ["-v"]).error ? "PHP is not installed" : false;
const daysAgo = (days) =>
  new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);

function startServer(folder) {
  const server = spawn("php", ["-S", "127.0.0.1:0", "-t", folder]);
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.stderr.on("data", (text) => {
      const [address] = String(text).match(/http:\/\/127\.0\.0\.1:\d+/) ?? [];
      if (address) resolve({ server, address: `${address}/download-count.php` });
    });
  });
}

test("a release names its file, version and size", () => {
  const { file, version, size } = runInNewContext(
    `const page = { dataset: {} }; ${source("release.js")}; MAC_RELEASE`,
  );
  assert.match(version, /^\d+\.\d+\.\d+$/);
  assert.match(size, /^\d+(\.\d+)? MB$/);
  assert.equal(
    file,
    `https://github.com/TaoMonLae/mon-typing/releases/download/v${version}/Mon-Typing-${version}-Universal.dmg`,
  );
});

test("the Windows release names its file, version and size", () => {
  const { file, version, size } = runInNewContext(
    `const page = { dataset: {} }; ${source("release.js")}; WINDOWS_RELEASE`,
  );
  const [, number, beta] = version.match(/^(\d+\.\d+\.\d+)-(beta\.\d+)$/);
  assert.match(size, /^\d+(\.\d+)? MB$/);
  assert.equal(
    file,
    `https://github.com/TaoMonLae/mon-typing/releases/download/v${number}-windows-${beta}/Mon-Typing-${version}-Windows-x64.exe`,
  );
});

test("the Linux release names its file, version and size", () => {
  const { file, version, size } = runInNewContext(
    `const page = { dataset: {} }; ${source("release.js")}; LINUX_RELEASE`,
  );
  const [, number, beta] = version.match(/^(\d+\.\d+\.\d+)-(beta\.\d+)$/);
  assert.match(size, /^\d+(\.\d+)? MB$/);
  assert.equal(
    file,
    `https://github.com/TaoMonLae/mon-typing/releases/download/v${number}-linux-${beta}/Mon-Typing-${version}-Linux-amd64.deb`,
  );
});

test("each computer is recognised", () => {
  const kindOf = (navigator) => runInNewContext(`${source("computer.js")}; page.dataset.computer`, { navigator, page: { dataset: {} } });
  assert.equal(kindOf({ platform: "MacIntel" }), "mac");
  assert.equal(kindOf({ platform: "Win32" }), "windows");
  assert.equal(kindOf({ platform: "Win32", userAgentData: { platform: "Windows" } }), "windows");
  assert.equal(kindOf({ platform: "Linux x86_64", userAgent: "X11; Linux x86_64" }), "linux");
  assert.equal(kindOf({ platform: "Linux x86_64", userAgent: "X11; Linux x86_64", userAgentData: { platform: "Linux" } }), "linux");
  assert.equal(kindOf({ platform: "Linux aarch64", userAgent: "X11; Linux aarch64" }), "other");
  assert.equal(kindOf({ platform: "Linux armv8l", userAgent: "Linux; Android 14" }), "other");
  assert.equal(kindOf({ platform: "Linux x86_64", userAgent: "Linux; Android 14" }), "other");
  assert.equal(kindOf({ platform: "Linux x86_64", userAgent: "X11; CrOS x86_64 14541.0.0" }), "other");
  assert.equal(kindOf({ platform: "iPhone" }), "other");
});

test("the download pages name the number of lessons in the released apps", () => {
  const [, count] = source("release.js").match(/LESSONS_IN_RELEASES = (\d+)/);
  assert.ok(source("download.html").includes(`All ${count} lessons`));
  assert.ok(source("index.html").includes(`Practise all ${count} lessons offline`));
});

test("downloads are counted by day", { skip: noPhp }, async () => {
  const folder = mkdtempSync(join(tmpdir(), "mon-typing-"));
  const web = join(folder, "web");
  const saved = join(folder, "mon-typing-downloads.json");
  mkdirSync(join(web, "downloads"), { recursive: true });
  copyFileSync(join(ROOT, "download-count.php"), join(web, "download-count.php"));
  cpSync(join(ROOT, "stats"), join(web, "stats"), { recursive: true });
  const { server, address } = await startServer(web);
  const add = (headers) => fetch(address, { method: "POST", headers });
  try {
    assert.equal((await add()).status, 404);
    copyFileSync(join(ROOT, "release.js"), join(web, "release.js"));
    assert.deepEqual(await (await fetch(address)).json(), { total: 0, recent: 0 });
    writeFileSync(saved, JSON.stringify({ [daysAgo(40)]: 5, [daysAgo(3)]: 2 }));
    assert.deepEqual(await (await add()).json(), { total: 8, recent: 3 });
    assert.equal((await add({ "Sec-Fetch-Site": "cross-site" })).status, 403);
    await Promise.all(Array.from({ length: 20 }, () => add()));
    assert.deepEqual(await (await fetch(address)).json(), { total: 28, recent: 23 });
    writeFileSync(join(web, "release.js"), 'const MAC_RELEASE = { file: "" };');
    assert.equal((await add()).status, 404);
    writeFileSync(join(web, "downloads", "Mon-Typing.dmg"), "app");
    assert.deepEqual(await (await fetch(address)).json(), { total: 28, recent: 23 });
    writeFileSync(saved, "damaged");
    assert.equal((await add()).status, 500);
    assert.equal(readFileSync(saved, "utf8"), "damaged");
  } finally {
    server.kill();
    rmSync(folder, { recursive: true });
  }
});

async function withWebsite(run) {
  const folder = mkdtempSync(join(tmpdir(), "mon-typing-"));
  const web = join(folder, "web");
  mkdirSync(web);
  cpSync(join(ROOT, "stats"), join(web, "stats"), { recursive: true });
  for (const name of ["download-count.php", "release.js"])
    copyFileSync(join(ROOT, name), join(web, name));
  const { server, address } = await startServer(web);
  const inFolder = (name) => join(folder, name);
  try {
    await run({ address, statistics: address.replace("download-count.php", "stats/"), inFolder });
  } finally {
    server.kill();
    rmSync(folder, { recursive: true });
  }
}

const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64)";
const LINUX = "Mozilla/5.0 (X11; Linux x86_64)";

test("download details are kept as daily totals only", { skip: noPhp }, () =>
  withWebsite(async ({ address, inFolder }) => {
    const add = (body, agent = MAC) =>
      fetch(address, { method: "POST", headers: { "User-Agent": agent }, body: typeof body === "string" ? body : JSON.stringify(body) });
    const details = () => JSON.parse(readFileSync(inFolder("mon-typing-download-details.json"), "utf8"));
    await add({ timeZone: "Asia/Rangoon", source: "l.facebook.com" });
    await add({ timeZone: "Asia/Yangon", source: "www.google.com.my", app: "windows" }, WINDOWS);
    await add({ timeZone: "Asia/Kuala_Lumpur", source: "www.monproverbs.com" });
    await add({ timeZone: "<script>", source: "=1+1", name: "Tao" });
    await add({ timeZone: ["x"], source: "montypingtutor.com" });
    await add({ timeZone: "Asia/Bangkok", app: "linux" }, LINUX);
    await add({ app: ["linux"] });
    const { total } = await (await add("not json")).json();
    assert.equal(total, 8);
    const saved = details();
    assert.deepEqual(Object.keys(saved), [daysAgo(0)]);
    const [mac, windows, linux] = runInNewContext(`const page = { dataset: {} }; ${source("release.js")}; [MAC_RELEASE.version, WINDOWS_RELEASE.version, LINUX_RELEASE.version]`);
    assert.deepEqual(saved[daysAgo(0)], {
      country: { MM: 2, MY: 1, TH: 1, Unknown: 4 },
      version: { [mac]: 6, [`Windows ${windows}`]: 1, [`Linux ${linux}`]: 1 },
      computer: { Mac: 6, Windows: 1, Linux: 1 },
      source: { Facebook: 1, Google: 1, "monproverbs.com": 1, "Direct or unknown": 5 },
    });
    for (let i = 0; i < 55; i++) await add({ source: `site-${i}.example.com` });
    const { source: sources } = details()[daysAgo(0)];
    assert.equal(Object.keys(sources).length, 51);
    assert.equal(sources["Other website"], 9);
    writeFileSync(inFolder("mon-typing-download-details.json"), "damaged");
    assert.deepEqual(await (await add({})).json(), { total: 64, recent: 64 });
    assert.equal(readFileSync(inFolder("mon-typing-download-details.json"), "utf8"), "damaged");
  }),
);

test("download statistics need the password", { skip: noPhp }, () =>
  withWebsite(async ({ address, statistics, inFolder }) => {
    const passwordFile = inFolder("mon-typing-stats-password.txt");
    const open = (password, query = "") =>
      fetch(statistics + query, { headers: password == null ? {} : { Authorization: `Basic ${Buffer.from(`tao:${password}`).toString("base64")}` } });
    assert.equal((await open("")).status, 503);
    writeFileSync(passwordFile, "short");
    assert.equal((await open("short")).status, 503);
    writeFileSync(passwordFile, "correct:horse battery\n");
    assert.equal((await open()).status, 401);
    assert.equal((await open("wrong")).status, 401);
    await fetch(address, { method: "POST", headers: { "User-Agent": MAC }, body: JSON.stringify({ timeZone: "Asia/Yangon", source: "facebook.com" }) });
    const page = await open("correct:horse battery");
    assert.equal(page.status, 200);
    assert.equal(page.headers.get("cache-control"), "no-store");
    assert.match(page.headers.get("x-robots-tag"), /noindex/);
    assert.match(await page.text(), /Facebook/);
    assert.match(readFileSync(passwordFile, "utf8"), /^\$2y\$/);
    assert.equal((await open("correct:horse battery")).status, 200);
    assert.equal((await open(readFileSync(passwordFile, "utf8"))).status, 401);
    const table = await (await open("correct:horse battery", "?format=csv")).text();
    assert.ok(table.includes(`${daysAgo(0)},Country,MM,1`));
    for (const part of ["page.php", "head.php", "message.php", "store.php", "password.php", "details.php"])
      assert.equal(await (await fetch(statistics + part)).text(), "", part);
  }),
);
