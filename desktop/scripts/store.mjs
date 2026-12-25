import { execFileSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const tauri = join(dirname(fileURLToPath(import.meta.url)), "..", "src-tauri");
const store = join(tauri, "store");
const release = process.env.MON_TYPING_RELEASE || join(tauri, "target", "release");
const identityFile = process.env.MON_TYPING_IDENTITY || join(store, "identity.json");
const packer = process.env.MSIX_PACKER || "makeappx";
const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
const stop = (message) => {
  console.error(message);
  process.exit(1);
};

const { name, publisher, publisherDisplayName } = readJson(identityFile);
const { version } = readJson(join(tauri, "tauri.windows.conf.json"));
if (!name || !publisher || !publisherDisplayName) stop(`Fill in ${identityFile} with the values from Partner Center first.`);
if (!/^[1-9]\d*\.\d+\.\d+$/.test(version)) stop(`The Store needs a version such as 1.0.0, not ${version}.`);
if (!existsSync(join(release, "mon-typing.exe"))) stop("Run npm run build:windows first.");

const folder = join(release, "store");
const output = join(release, `Mon-Typing-${version}.msix`);
rmSync(folder, { recursive: true, force: true });
rmSync(output, { force: true });
mkdirSync(folder, { recursive: true });
for (const file of ["mon-typing.exe", "WebView2Loader.dll"])
  if (existsSync(join(release, file))) copyFileSync(join(release, file), join(folder, file));
cpSync(join(store, "images"), join(folder, "images"), { recursive: true, filter: (file) => !file.endsWith("logo-300.png") });

const escapeXml = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
const values = { name, publisher, publisherDisplayName, version };
const manifest = readFileSync(join(store, "AppxManifest.xml"), "utf8").replace(/\{\{(\w+)\}\}/g, (_, key) => escapeXml(values[key]));
writeFileSync(join(folder, "AppxManifest.xml"), manifest);

const dash = basename(packer).startsWith("makeappx") ? "/" : "-";
execFileSync(packer, ["pack", `${dash}d`, folder, `${dash}p`, output], { stdio: "inherit" });
console.log(output);
