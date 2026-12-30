const GAMES = {
  balloons: ["alphabet", "vowels", "words"],
  stack: ["short", "medium", "long"],
  build: ["vowels", "stacked", "words"],
};
const STACK_KEYS = { short: [2, 4], medium: [5, 6], long: [7, 11] };
const BALLOON_KEYS = { alphabet: [1, 1], vowels: [2, 3], words: [2, 4] };
const LETTERS_ONLY = /^[က-အဣ-ဪါ-ှၐ-ၠ]+$/u;
const ROUND_STAGES = ["alphabet", "vowels", "words"];
const ROUND_ITEM = /^([က-အဣ-ဪါ-ှၐ-ၠ]+|[၀-၉]+)$/u;
const ROUND_KEYS = [1, 6];
const ROUND_CLUSTERS = 3;
const ROUND_ITEMS = 12;
const FEWEST_ROUND_ITEMS = 3;
const ROUND_TIME = 30000;
const FASTER = 0.93;
const SCORE_PER_STEP = 10;
const BUILD_ROUND = 10;
const MOST_SCORE = { balloons: 9999, stack: 9999, build: BUILD_ROUND };
const WEAK_SHARE = 1 / 3;

const WORDS_AT_START = 4;
const MOST_WAITING = 9;
const WARN_ROOM = 2;
const FIRST_KEY_TIME = 1400;
const SHORTEST_KEY_TIME = 400;
const HEAD_START = 1.2;

const FLIGHT = { alphabet: 11000, vowels: 13000, words: 16000 };
const LAUNCH_GAP = { alphabet: 1900, vowels: 2700, words: 4200 };
const MOST_AWAY = 5;
const MOST_FLYING = 10;
const FEWEST_FLYING = 3;
const IN_VIEW = 0.17;
const ENTRANCE = 4;
const OUT_OF_SIGHT = 1.35;
const WIDE_LANES = [19, 29, 39, 49, 59, 69, 78];
const NARROW_LANES = [14, 38, 62, 86];
const FIRST_SEATS = [
  { x: 55, height: 0.4 },
  { x: 76, height: 0.3 },
  { x: 21, height: 0.24 },
];

const REST = 1300;
const STACKER = "\u1039";
const partsOfWord = new Map(
  Object.values(BUILD_WORDS)
    .flat()
    .map(([word, parts, box]) => [word, { parts, box }]),
);

const isInRange = (item, [fewest, most]) =>
  item.length >= fewest && item.length <= most;
const itemsIn = (ids) => [
  ...new Set(ids.flatMap((id) => lessons[id].lines.join(" ").split(/\s+/))),
];
const quickerAt = (score) => FASTER ** Math.floor(score / SCORE_PER_STEP);

function gameItems(kind, level) {
  if (kind === "build") return BUILD_WORDS[level].map(([word]) => word);
  const stageId = kind === "stack" ? "words" : level;
  const range = kind === "stack" ? STACK_KEYS[level] : BALLOON_KEYS[level];
  const ids = stages
    .find(({ id }) => id === stageId)
    .groups.flatMap((group) => group.lessons);
  return itemsIn(ids).filter(
    (item) =>
      LETTERS_ONLY.test(item) &&
      isInRange(item, range) &&
      (level !== "vowels" || clusters(item).length === 1),
  );
}

function roundItems(lessonId) {
  if (!ROUND_STAGES.includes(lessons[lessonId]?.stage)) return [];
  const items = itemsIn([lessonId])
    .filter(
      (item) =>
        ROUND_ITEM.test(item) &&
        isInRange(item, ROUND_KEYS) &&
        clusters(item).length <= ROUND_CLUSTERS,
    )
    .sort((a, b) => a.length - b.length)
    .slice(0, ROUND_ITEMS);
  return items.length < FEWEST_ROUND_ITEMS ? [] : items;
}

function dealer(items, weak = [], random = Math.random) {
  return (isTaken) => {
    const free = items.filter((item) => !isTaken(item));
    const useful =
      random() < WEAK_SHARE
        ? free.filter((item) => weak.some((glyph) => item.includes(glyph)))
        : [];
    const choices = useful.length ? useful : free;
    return choices[Math.floor(random() * choices.length)];
  };
}

const keyTimeFor = (wpm) =>
  wpm
    ? Math.min(
        FIRST_KEY_TIME,
        Math.max(SHORTEST_KEY_TIME, (12000 / wpm) * HEAD_START),
      )
    : FIRST_KEY_TIME;

function newGame(kind, level, deal, { wpm = 0, narrow = false, limit = 0 } = {}) {
  const game = {
    kind,
    level,
    deal,
    narrow,
    limit,
    keyTime: keyTimeFor(wpm),
    phase: "ready",
    paused: false,
    score: 0,
    pos: 0,
    attempts: 0,
    mistakes: 0,
    keys: 0,
    ms: 0,
    wait: 0,
    missed: [],
    typed: [],
    wrong: null,
    full: false,
  };
  if (kind === "stack") {
    game.words = [];
    while (game.words.length < WORDS_AT_START) addWord(game);
  } else if (kind === "build") {
    game.words = [];
    while (game.words.length < BUILD_ROUND)
      game.words.push(game.deal((item) => game.words.includes(item)));
    game.at = 0;
    layWord(game);
  } else {
    Object.assign(game, { flying: [], away: [], locked: null, launched: 0 });
    for (const seat of FIRST_SEATS) launch(game, seat);
  }
  return game;
}

function layWord(game) {
  const { parts } = partsOfWord.get(game.words[game.at]);
  Object.assign(game, {
    order: scatter(parts.length),
    pos: 0,
    wait: 0,
    wrong: null,
    slipped: false,
    shown: false,
    resting: false,
  });
}

function scatter(count, random = Math.random) {
  const inOrder = Array.from({ length: count }, (_, i) => i);
  let order = inOrder;
  while (order.every((spot, i) => spot === i))
    order = inOrder
      .map((spot) => ({ spot, by: random() }))
      .sort((a, b) => a.by - b.by)
      .map(({ spot }) => spot);
  return order;
}

function partAt(word, pos) {
  let end = 0;
  return partsOfWord
    .get(word)
    .parts.findIndex(([, keys]) => (end += keys) > pos);
}

function nextWord(game) {
  if (game.at + 1 === BUILD_ROUND) {
    endGame(game, true);
    return;
  }
  game.at++;
  layWord(game);
}

function restAfterWord(game, ms) {
  if (!game.resting) return false;
  game.wait += ms;
  if (game.wait < REST) return false;
  nextWord(game);
  return true;
}

function showPart(game) {
  if (game.phase === "over" || game.resting) return;
  game.shown = game.slipped = true;
  game.wrong = null;
}

const isUnderNext = ({ words, at, pos }) => words[at][pos - 1] === STACKER;

const RECENT_WORDS = 20;
function addWord(game) {
  const recent = game.typed.slice(-RECENT_WORDS).map(({ text }) => text);
  const word =
    game.next ??
    game.deal((item) => game.words.includes(item) || recent.includes(item));
  game.words.push(word);
  game.next = game.deal(
    (item) => game.words.includes(item) || recent.includes(item),
  );
}

const secondsLeft = ({ limit, ms }) =>
  Math.max(0, Math.ceil((limit - ms) / 1000));

const roomLeft = (game) => MOST_WAITING - (game.words.length - 1);

function growStack(game, ms) {
  game.wait += ms;
  const due = game.next.length * game.keyTime * quickerAt(game.score);
  if (game.wait < due) return false;
  game.wait = 0;
  if (!roomLeft(game)) endGame(game, true);
  else addWord(game);
  return true;
}

function freeLane(game) {
  const lanes = game.narrow ? NARROW_LANES : WIDE_LANES;
  const room = (x) =>
    Math.min(
      ...game.flying.map(
        (balloon) => Math.abs(balloon.x - x) / 12 + balloon.height * 3,
      ),
      9,
    );
  const roomiest = [...lanes].sort((a, b) => room(b) - room(a));
  return roomiest[game.launched % 2];
}

function launch(game, seat) {
  const clashes = (one, other) =>
    game.limit ? one === other : one[0] === other[0];
  const text = game.deal((item) =>
    game.flying.some(
      (balloon) => !balloon.gone && clashes(balloon.text, item),
    ),
  );
  if (!text) return;
  const { x, height } = seat ?? { x: freeLane(game), height: 0 };
  game.launched++;
  game.flying.push({ id: game.launched, text, x, height, missed: false });
}

function liftBalloons(game, ms) {
  const pace = quickerAt(game.score);
  const flight = FLIGHT[game.level] * pace;
  game.wait += ms;
  for (const balloon of game.flying) {
    const speed = balloon.height < IN_VIEW ? ENTRANCE : 1;
    balloon.height += (ms * speed) / flight;
  }
  const escaped = game.flying.filter(
    ({ height, gone }) => height >= 1 && !gone,
  );
  for (const balloon of escaped) {
    balloon.gone = true;
    if (!game.limit) game.away.push(balloon.text);
    if (balloon.id === game.locked) letGo(game);
  }
  const before = game.flying.length;
  game.flying = game.flying.filter(({ height }) => height < OUT_OF_SIGHT);
  if (game.away.length >= MOST_AWAY) {
    endGame(game, true);
    return true;
  }
  const due = game.wait > LAUNCH_GAP[game.level] * pace;
  const launching =
    game.flying.length < MOST_FLYING &&
    (due || reachable(game).length < FEWEST_FLYING);
  if (launching) {
    game.wait = 0;
    launch(game);
  }
  return launching || escaped.length > 0 || game.flying.length !== before;
}

const PASS_TIME = {
  balloons: liftBalloons,
  stack: growStack,
  build: restAfterWord,
};

function passTime(game, elapsed) {
  if (game.phase === "over") return false;
  const ms = Math.max(0, elapsed);
  game.ms += ms;
  if (game.limit && game.ms >= game.limit) {
    endGame(game, true);
    return true;
  }
  return PASS_TIME[game.kind](game, ms);
}

function letGo(game) {
  game.locked = null;
  game.pos = 0;
  game.wrong = null;
}

const reachable = ({ flying }) => flying.filter(({ gone }) => !gone);

function balloonsInPlay(game) {
  const inReach = reachable(game).sort((a, b) => b.height - a.height);
  const seen = inReach.filter(({ height }) => height >= IN_VIEW);
  return seen.length ? seen : inReach;
}

const targetBalloon = (game) =>
  reachable(game).find(({ id }) => id === game.locked) ??
  balloonsInPlay(game)[0];

const balloonOf = (game, glyph) =>
  reachable(game).find(({ text }) => text.startsWith(glyph));

function targetText(game) {
  if (game.kind === "balloons") return targetBalloon(game)?.text;
  return game.words[game.at ?? 0];
}

function balloonFor(game, glyph) {
  if (game.locked !== null) {
    const locked = targetBalloon(game);
    const typed = locked.text.slice(0, game.pos) + glyph;
    return [locked, ...balloonsInPlay(game)].find(({ text }) =>
      text.startsWith(typed),
    );
  }
  return balloonsInPlay(game).find(({ text }) => text.startsWith(glyph));
}

function markMistake(game, glyph) {
  game.wrong = glyph;
  game.mistakes++;
  game.missed.push(game.pos);
  if (game.kind === "balloons") {
    const target = targetBalloon(game);
    if (target) target.missed = true;
  }
  if (game.kind === "build") game.slipped = true;
}

function finishItem(game, text, missed) {
  game.typed.push({ text, missed });
  game.score++;
  game.pos = 0;
  game.missed = [];
}

function typeInStack(game, glyph) {
  const [word] = game.words;
  if (!word.startsWith(glyph, game.pos)) return { correct: false };
  game.pos += glyph.length;
  if (game.pos < word.length) return { correct: true };
  const missed = game.missed;
  finishItem(game, word, missed);
  game.words.shift();
  if (game.words.length < 2) {
    game.wait = 0;
    addWord(game);
  }
  return { correct: true, finished: word };
}

function typeInBalloons(game, glyph) {
  const balloon = balloonFor(game, glyph);
  if (!balloon) return { correct: false };
  game.pos += glyph.length;
  if (game.pos < balloon.text.length) {
    game.locked = balloon.id;
    return { correct: true };
  }
  game.flying = game.flying.filter((each) => each !== balloon);
  game.locked = null;
  finishItem(game, balloon.text, balloon.missed);
  if (!reachable(game).length) launch(game);
  return { correct: true, finished: balloon.text, popped: balloon };
}

function typeInBuild(game, glyph) {
  const word = targetText(game);
  if (!word.startsWith(glyph, game.pos)) return { correct: false };
  game.pos += glyph.length;
  game.shown = false;
  if (game.pos < word.length) return { correct: true };
  game.typed.push({ text: word, missed: game.slipped });
  if (!game.slipped) game.score++;
  game.resting = true;
  return { correct: true, finished: word };
}

const TYPE_IN = {
  balloons: typeInBalloons,
  stack: typeInStack,
  build: typeInBuild,
};

function typeInGame(game, glyph) {
  if (game.phase === "over") return { correct: false };
  if (game.resting) {
    game.paused = false;
    nextWord(game);
    return { correct: true };
  }
  game.phase = "playing";
  game.paused = false;
  game.attempts++;
  const text = targetText(game) ?? "";
  const wanted = text[game.pos];
  const result = TYPE_IN[game.kind](game, glyph);
  if (result.correct) {
    game.keys += glyph.length;
    game.wrong = null;
  } else markMistake(game, glyph);
  return { ...result, wanted: result.correct ? glyph[0] : wanted };
}

function eraseInGame(game) {
  if (game.phase === "over") return;
  if (game.wrong) game.wrong = null;
  else if (game.kind === "balloons") letGo(game);
  else if (game.kind === "stack" && game.pos) {
    game.pos--;
    game.keys--;
  }
}

function endGame(game, full = false) {
  if (game.kind === "stack" && game.missed.length)
    game.typed.push({ text: game.words[0], missed: game.missed });
  game.phase = "over";
  game.full = full;
  game.wrong = null;
}

const missedIn = ({ missed }) =>
  Array.isArray(missed) ? missed.length > 0 : missed;

const itemsToPractise = ({ typed, away = [], flying = [] }) => [
  ...new Set([
    ...away,
    ...[...typed, ...flying].filter(missedIn).map(({ text }) => text),
  ]),
];

const gameAccuracy = ({ attempts, mistakes }) =>
  Math.min(
    mistakes ? 99 : 100,
    Math.round(100 * (1 - mistakes / Math.max(1, attempts))),
  );
const gameSpeed = ({ keys, ms }) =>
  Math.round((keys * 12000) / Math.max(1000, ms));

function mergeGames(here, added) {
  const merged = {};
  for (const [kind, levels] of Object.entries(GAMES)) {
    const bests = {};
    for (const level of levels) {
      const scores = [here?.[kind]?.[level], added?.[kind]?.[level]].filter(
        (score) =>
          Number.isInteger(score) && score > 0 && score <= MOST_SCORE[kind],
      );
      if (scores.length) bests[level] = Math.max(...scores);
    }
    if (Object.keys(bests).length) merged[kind] = bests;
  }
  return merged;
}
