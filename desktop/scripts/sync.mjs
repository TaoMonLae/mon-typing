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
const share = (name, exported, imports = "") =>
  writeFileSync(join(target, name), `${imports}${source(name)}\nexport { ${exported} };\n`);
share("lessons.js", "stages, lessons, pages");
share("progress-file.js", "countNew, isRecord, isSame, listOf, mergeFinished, mergeResults, mergeSessions, progressFileName, readProgressFile, recordOf, writeProgressFile");
share("goals.js", "GOALS, reachesGoal");
share("timed-test.js", "FEWEST_TEST_KEYS, mergeTests, TEST_MINUTES, TEST_SOURCES, testLines");
share("key-stats.js", "countKey, HEAT_LEVELS, heatOf, isKnownKey, keyDrill, mergeKeys, missRateOfKey, weakestKeys, weakKeysHeading", 'import { findKey, layouts } from "./keymaps.js";\nimport { isRecord, recordOf } from "./progress-file.js";\n');
