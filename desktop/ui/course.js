import { stages, lessons, pages } from "./data/lessons.js";
import { digits, stageName, t } from "./i18n.js";
import { state } from "./store.js";

export { stages, lessons, pages };

export const CONSONANTS = [..."ကခဂဃၚစဆဇၛညဋဌဍဎဏတထဒဓနပဖဗဘမယရလဝသဟဠၜအၝ"];
export const PRACTICE = "practice";
const CONTINUOUS = new Set(["paragraphs", "articles"]);
const GOALS = {
  alphabet: { wpm: 12, accuracy: 90 },
  vowels: { wpm: 12, accuracy: 90 },
  words: { wpm: 16, accuracy: 93 },
  proverbs: { wpm: 20, accuracy: 95 },
  sentences: { wpm: 20, accuracy: 95 },
  paragraphs: { wpm: 22, accuracy: 95 },
  articles: { wpm: 25, accuracy: 95 },
};

export const goalOf = (stageId) => GOALS[stageId];
export const meetsGoal = (id, { wpm, accuracy }) => {
  const goal = GOALS[lessons[id].stage];
  return wpm >= goal.wpm && accuracy >= goal.accuracy;
};
export const isContinuous = (id) => CONTINUOUS.has(lessons[id]?.stage);
export const lessonIds = (stage) => stage.groups.flatMap((group) => group.lessons);
export const order = stages.flatMap(lessonIds);
export const stageOf = (id) => stages.find((stage) => stage.id === lessons[id].stage);
export const doneCount = (stage) => lessonIds(stage).filter((id) => state.best[id]).length;
export const lessonTitle = (id) => (id === PRACTICE ? t("practice") : digits(lessons[id].title));
export const lessonName = (id) => (id === PRACTICE ? t("practice") : `${stageName(stageOf(id))} ${lessonTitle(id)}`);
export const nextLesson = (id) => order[(order.indexOf(id) + 1) % order.length];

export function currentLesson() {
  if (order.includes(state.lastLesson)) return state.lastLesson;
  return order.find((id) => !state.best[id]) || order[0];
}

export function setPractice(lines) {
  lessons[PRACTICE] = { stage: PRACTICE, title: "", lines };
}

export function practiceFromWords(words) {
  const unique = [...new Set(words)].slice(0, 8);
  setPractice(unique.map((word) => Array(5).fill(word).join(" ")));
}

export function practiceFromGlyphs(glyphs) {
  const vocabulary = [...new Set(lessonIds(stages.find((stage) => stage.id === "words")).flatMap((id) => lessons[id].lines.join(" ").split(" ")))];
  setPractice(glyphs.map((glyph) => {
    const words = vocabulary.filter((word) => word.includes(glyph)).sort((a, b) => a.length - b.length).slice(0, 8);
    return (words.length ? words : Array(5).fill(glyph)).join(" ");
  }));
}
