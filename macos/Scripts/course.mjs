import { readFileSync, mkdirSync, writeFileSync } from "node:fs"
import { runInNewContext } from "node:vm"
import { fileURLToPath } from "node:url"
import { join } from "node:path"
import en from "../../desktop/ui/languages/en.js"
import mnw from "../../desktop/ui/languages/mnw.js"

const root = fileURLToPath(new URL("../../", import.meta.url))
const destination = join(root, "macos", "Generated")
const sources = ["lessons", "keymaps", "goals", "timed-test"].map(name =>
  readFileSync(join(root, name + ".js"), "utf8")
)
const data = runInNewContext(sources.join("\n") + `
({stages, lessons, layouts, rows: window.ROWS, fingers: window.CODE_TO_FINGER,
goals: GOALS, minutes: TEST_MINUTES, sources: TEST_SOURCES, minimumKeys: FEWEST_TEST_KEYS})
`, { window: {} })

const labels = dictionary => {
  const entries = {}
  for (const [key, value] of Object.entries(dictionary)) {
    if (typeof value === "string") entries[key] = value
    else if (!["fingerHint","wrongHint","deleteHint","fileAdded","times"].includes(key))
      entries[key] = value("{0}", "{1}", "{2}")
  }
  for (const finger of new Set(Object.values(data.fingers))) {
    for (const shifted of [true, false]) {
      entries["finger" + finger + Number(shifted)] = dictionary.fingerHint({finger, key:"{0}", shifted}).join(" ")
    }
  }
  return entries
}

for (const [name, layout] of Object.entries(data.layouts)) {
  const visible = new Set(data.rows.flat().flatMap(key=>layout[key]))
  for (const [id, lesson] of Object.entries(data.lessons)) {
    for (const line of lesson.lines) {
      if (!line || [...line].some(glyph=>!visible.has(glyph))) throw new Error(name+" cannot type "+id+": "+line)
    }
  }
}

const progressDamaged = "Your progress file could not be read. It is kept as a separate copy, and this course starts again."

mkdirSync(destination, { recursive: true })
data.labels = {
  en: {
    ...labels(en),
    progressDamaged,
    heatNone: "Under 5 tries",
    heatNote: "Each orange key shows the letter you miss more often."
  },
  mnw: {
    ...labels(mnw),
    progressDamaged,
    heatNone: "သၟဝ် ၅ လတုန်",
    heatNote: "လ္တူကောန်ဍေၚ်မွဲမွဲဂှ် ထ္ၜးလဝ် မအက္ခရ် မတက်ဗၠေတ်ဂၠိုၚ်အိုတ်ရ။"
  }
}
writeFileSync(join(destination, "Course.json"), JSON.stringify(data))
