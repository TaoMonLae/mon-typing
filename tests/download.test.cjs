const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawn, spawnSync } = require("node:child_process");
const { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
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

test("the download page names the right number of lessons", () => {
  const lessons = runInNewContext(`${source("lessons.js")}; lessons`, { window: {} });
  assert.ok(source("download.html").includes(`All ${Object.keys(lessons).length} lessons`));
});

test("downloads are counted by day", { skip: noPhp }, async () => {
  const folder = mkdtempSync(join(tmpdir(), "mon-typing-"));
  const web = join(folder, "web");
  const saved = join(folder, "mon-typing-downloads.json");
  mkdirSync(join(web, "downloads"), { recursive: true });
  copyFileSync(join(ROOT, "download-count.php"), join(web, "download-count.php"));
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
