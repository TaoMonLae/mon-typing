const { createHash } = require("node:crypto");
const { readdirSync, readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const ROOT = join(__dirname, "..");
const WORKER = join(ROOT, "sw.js");
const BUILD_LINE = /^const BUILD = .*;$/m;
const list = (folder, pattern) =>
  readdirSync(join(ROOT, folder))
    .filter((name) => pattern.test(name))
    .map((name) => (folder ? `${folder}/${name}` : name))
    .sort();

function fingerprint(files) {
  const hash = createHash("sha256");
  for (const file of files) hash.update(file).update(readFileSync(join(ROOT, file)));
  return hash.digest("hex").slice(0, 12);
}

function describeBuild() {
  const files = [
    ...list("", /\.(html|css|js|webmanifest)$/).filter((file) => file !== "sw.js"),
    ...list("fonts", /\.woff2$/),
    "images/favicon.png",
  ];
  return {
    core: fingerprint(files),
    pictures: fingerprint(list("images", /\.webp$/)),
    files,
  };
}

const currentBuild = () =>
  JSON.parse(readFileSync(WORKER, "utf8").match(BUILD_LINE)[0].slice(14, -1));

function build() {
  const line = `const BUILD = ${JSON.stringify(describeBuild())};`;
  writeFileSync(WORKER, readFileSync(WORKER, "utf8").replace(BUILD_LINE, line));
}

if (require.main === module) build();
module.exports = { currentBuild, describeBuild };
