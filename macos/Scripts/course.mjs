import { readFileSync, mkdirSync, writeFileSync } from "node:fs"
import { runInNewContext } from "node:vm"
import { fileURLToPath } from "node:url"
import { join } from "node:path"
import en from "../../desktop/ui/languages/en.js"
import mnw from "../../desktop/ui/languages/mnw.js"

const root = fileURLToPath(new URL("../../", import.meta.url))
const destination = join(root, "macos", "Generated")
const sources = ["lessons", "keymaps", "goals", "timed-test", "word-parts", "games", "text"].map(name =>
  readFileSync(join(root, name + ".js"), "utf8")
)
const { text, ...data } = runInNewContext(sources.join("\n") + `
const itemsByLevel = Object.fromEntries(Object.entries(GAMES).map(([kind, levels]) =>
  [kind, Object.fromEntries(levels.map(level => [level, gameItems(kind, level)]))]
))
const rounds = Object.fromEntries(Object.keys(lessons).map(id => [id, roundItems(id)])
  .filter(([, items]) => items.length));
({stages, lessons, layouts, rows: window.ROWS, fingers: window.CODE_TO_FINGER,
goals: GOALS, minutes: TEST_MINUTES, sources: TEST_SOURCES, minimumKeys: FEWEST_TEST_KEYS,
games: {
  levels: GAMES, items: itemsByLevel, rounds, shapes: PART_SHAPES,
  words: Object.fromEntries([...partsOfWord].map(([word, {parts, box}]) =>
    [word, {parts: parts.map(([shape, keys, x, y]) => ({shape, keys, x, y})), box}]))
},
text: TEXT})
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

const gameLabels = [
  "games", "balloons", "stack", "build", "balloonsNote", "stackNote", "buildNote",
  "balloonsHow", "stackHow", "buildHow", "short", "medium", "long", "stacked", "level",
  "play", "playAgain", "showMe", "endGame", "resumeGame", "stopRound", "practiseMistakes",
  "best", "levelBest", "notPlayed", "newBestScore", "popped", "word", "words", "rightFirstTime",
  "gotAway", "pileLimit", "pileRoom", "pileNoRoom", "wordPosition",
  "whichFirst", "whatNext", "goesUnder", "balloonsFull", "stackFull", "buildFull",
  "gameEnded", "gameLasted", "firstScore", "beatScore", "bestScore", "awayKeys", "noneAway",
  "poppedMissed", "poppedClean", "missed", "noSlips", "orderMissed", "right", "fileScores",
  "youFinished", "getAccuracy", "reachSpeed", "starCount", "popLetters", "roundHow",
  "roundNote", "youPopped", "popAgain", "howItWent", "danceAgain"
]
const keyLabels = ["wrong", "wrongOrder", "noBalloon"]
const forGames = dictionary => {
  const entries = {}
  for (const key of gameLabels) {
    const value = dictionary[key]
    entries["game." + key] = typeof value === "string" ? value : value("{0}", "{1}")
  }
  for (const key of keyLabels)
    for (const shifted of [true, false])
      entries["game." + key + Number(shifted)] =
        dictionary[key]({typed: "{0}", wanted: "{1}", name: "{2}", shifted})
  return entries
}

for (const [name, layout] of Object.entries(data.layouts)) {
  const visible = new Set(data.rows.flat().flatMap(key=>layout[key]))
  for (const [id, lesson] of Object.entries(data.lessons)) {
    for (const line of lesson.lines) {
      if (!line || [...line].some(glyph=>!visible.has(glyph))) throw new Error(name+" cannot type "+id+": "+line)
    }
  }
  const items = [...Object.values(data.games.items).flatMap(Object.values), ...Object.values(data.games.rounds)].flat()
  for (const item of items) {
    if ([...item].some(glyph=>!visible.has(glyph))) throw new Error(name+" cannot type "+item)
  }
}

const progressDamaged = "Your progress file could not be read. It is kept as a separate copy, and this course starts again."

const privacy = {
  privacy: "Privacy",
  privacyNote: "Your progress stays on this Mac. The app sends nothing to anyone.",
  privacyPolicy: "Privacy policy"
}

mkdirSync(destination, { recursive: true })
data.labels = {
  en: {
    ...labels(en),
    ...forGames(text.en),
    progressDamaged,
    ...privacy,
    heatNone: "Under 5 tries",
    heatNote: "Each orange key shows the letter you miss more often."
  },
  mnw: {
    ...labels(mnw),
    ...forGames({ ...text.en, ...text.mnw }),
    progressDamaged,
    ...privacy,
    heatNone: "သၟဝ် ၅ လတုန်",
    heatNote: "လ္တူကောန်ဍေၚ်မွဲမွဲဂှ် ထ္ၜးလဝ် မအက္ခရ် မတက်ဗၠေတ်ဂၠိုၚ်အိုတ်ရ။"
  }
}
writeFileSync(join(destination, "Course.json"), JSON.stringify(data))
