const GOALS = {
  alphabet: { wpm: 12, accuracy: 90 },
  vowels: { wpm: 12, accuracy: 90 },
  words: { wpm: 16, accuracy: 93 },
  proverbs: { wpm: 20, accuracy: 95 },
  sentences: { wpm: 20, accuracy: 95 },
  paragraphs: { wpm: 22, accuracy: 95 },
  articles: { wpm: 25, accuracy: 95 },
};

const starsFor = (goal, { wpm, accuracy }) => [
  { key: "finished", earned: true },
  { key: "accuracy", earned: accuracy >= goal.accuracy },
  { key: "speed", earned: wpm >= goal.wpm },
];

const reachesGoal = (goal, { wpm, accuracy }) =>
  wpm >= goal.wpm && accuracy >= goal.accuracy;
