import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const desktop = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = (name) => readFileSync(join(desktop, "..", name), "utf8");
const target = join(desktop, "ui", "data");

mkdirSync(target, { recursive: true });
writeFileSync(
  join(target, "keymaps.js"),
  `const window = {};\n${source("keymaps.js")}\nconst rows = window.ROWS;\nconst fingers = window.CODE_TO_FINGER;\nexport { layouts, clusters, keySteps, findKey, rows, fingers };\n`,
);
writeFileSync(
  join(target, "lessons.js"),
  `${source("lessons.js")}\nexport { stages, lessons, pages };\n`,
);
writeFileSync(
  join(target, "progress-file.js"),
  `${source("progress-file.js")}\nexport { countNew, isRecord, listOf, mergeFinished, mergeResults, mergeSessions, progressFileName, readProgressFile, recordOf, writeProgressFile };\n`,
);
