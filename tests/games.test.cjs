const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");

const FILES = ["keymaps.js", "lessons.js", "word-parts.js", "games.js"];
const rules = runInNewContext(
  [
    ...FILES.map((name) => readFileSync(join(__dirname, "..", name), "utf8")),
    "({ GAMES, lessons, roundItems, secondsLeft, gameItems, dealer, partsOfWord, partAt, showPart, isUnderNext, targetText, newGame, passTime, typeInGame, eraseInGame, endGame, targetBalloon, balloonOf, gameSpeed, roomLeft, mergeGames, gameAccuracy, itemsToPractise, layouts, findKey, keySteps, clusters })",
  ].join("\n"),
  { window: {} },
);
const plain = (value) => JSON.parse(JSON.stringify(value));
const inOrder = (items) => {
  const queue = [...items];
  return (isTaken) => {
    const at = queue.findIndex((item) => !isTaken(item));
    return at < 0 ? undefined : queue.splice(at, 1)[0];
  };
};
const type = (game, text) => [...text].map((glyph) => rules.typeInGame(game, glyph)).at(-1);
const wait = (game, ms) => {
  for (let i = 0; i < ms / 50 && game.phase !== "over"; i++) rules.passTime(game, 50);
};
const levels = Object.entries(rules.GAMES).flatMap(([kind, ids]) => ids.map((level) => [kind, level]));

test("every level has enough to type, and both keyboards can type all of it", () => {
  for (const [kind, level] of levels) {
    const items = plain(rules.gameItems(kind, level));
    assert.ok(items.length >= 30, `${kind} ${level} has ${items.length}`);
    for (const item of items) {
      assert.ok(!item.includes("\u1004"), item);
      assert.match(item[0], /[က-အဣ-ဪၐ-ၝ]/u);
      for (const layout of Object.keys(rules.layouts))
        for (const { glyph } of rules.keySteps(item))
          assert.ok(rules.findKey(layout, glyph), `${glyph} in ${item} on ${layout}`);
    }
  }
  assert.equal(rules.gameItems("balloons", "alphabet").length, 35);
});

test("no two balloons in the sky start with the same letter", () => {
  for (const level of rules.GAMES.balloons) {
    const game = rules.newGame("balloons", level, rules.dealer(rules.gameItems("balloons", level)));
    for (let i = 0; i < 400 && game.phase !== "over"; i++) {
      rules.passTime(game, 100);
      const first = game.flying.filter(({ gone }) => !gone).map(({ text }) => text[0]);
      assert.equal(new Set(first).size, first.length);
    }
  }
});

test("any balloon in view can be popped, in any order", () => {
  const game = rules.newGame("balloons", "alphabet", inOrder(["က", "တ", "မ", "န"]));
  assert.equal(rules.targetBalloon(game).text, "က");
  assert.equal(type(game, "မ").popped.text, "မ");
  assert.equal(rules.targetBalloon(game).text, "က");
  assert.equal(game.score, 1);
});

test("the hinted balloon can always be typed, however fast the learner is", () => {
  for (const level of rules.GAMES.balloons)
    for (const gap of [0, 100, 300]) {
      const game = rules.newGame("balloons", level, rules.dealer(rules.gameItems("balloons", level)));
      for (let i = 0; i < 40; i++) {
        const { text } = rules.targetBalloon(game);
        assert.equal(type(game, text).popped?.text, text, `${level}, ${gap} ms apart`);
        if (gap) rules.passTime(game, gap);
      }
      assert.equal(game.mistakes, 0);
      assert.equal(game.score, 40);
      assert.deepEqual(plain(rules.itemsToPractise(game)), []);
    }
});

test("a balloon still out of sight can't be typed while others can be seen", () => {
  const game = rules.newGame("balloons", "alphabet", inOrder(["က", "တ", "မ", "န"]));
  type(game, "မ");
  rules.passTime(game, 50);
  assert.ok(game.flying.some(({ text }) => text === "န"));
  assert.equal(type(game, "န").correct, false);
});

test("a wrong key costs accuracy and pops nothing", () => {
  const game = rules.newGame("balloons", "alphabet", inOrder(["က", "တ", "မ"]));
  const { correct, wanted } = type(game, "ဖ");
  assert.equal(correct, false);
  assert.equal(wanted, "က");
  assert.equal(game.flying.length, 3);
  assert.deepEqual(plain(rules.itemsToPractise(game)), ["က"]);
  type(game, "က");
  assert.equal(game.typed[0].missed, true);
  assert.equal(rules.gameAccuracy(game), 50);
});

test("the first key picks a balloon, and Delete lets go of it", () => {
  const game = rules.newGame("balloons", "words", inOrder(["ကာလ", "ဒေသ", "မန်"]));
  type(game, "ဒ");
  assert.equal(rules.targetBalloon(game).text, "ဒေသ");
  rules.eraseInGame(game);
  assert.equal(type(game, "ကာလ").popped.text, "ကာလ");
});

test("Delete clears a slip before it lets go of the balloon", () => {
  const game = rules.newGame("balloons", "words", inOrder(["ကာလ", "ဒေသ", "မန်"]));
  type(game, "ဒ");
  assert.equal(type(game, "က").correct, false);
  assert.equal(game.wrong, "က");
  rules.eraseInGame(game);
  assert.equal(game.wrong, null);
  assert.equal(rules.targetBalloon(game).text, "ဒေသ");
  assert.equal(game.pos, 1);
});

test("a wrong letter names a balloon only while none carries it", () => {
  const game = rules.newGame("balloons", "alphabet", inOrder(["က", "တ", "မ"]));
  assert.equal(rules.balloonOf(game, "ဖ"), undefined);
  assert.equal(rules.balloonOf(game, "မ").text, "မ");
});

test("a finished game takes no more keys and no more time", () => {
  for (const [kind, level] of levels) {
    const game = rules.newGame(kind, level, rules.dealer(rules.gameItems(kind, level)));
    type(game, rules.targetText(game)[0]);
    rules.endGame(game);
    const before = plain({ ...game, deal: null });
    type(game, "က");
    rules.eraseInGame(game);
    rules.passTime(game, 100);
    assert.deepEqual(plain({ ...game, deal: null }), before);
  }
});

test("deleting and typing again doesn't raise the speed", () => {
  const game = rules.newGame("stack", "short", inOrder(["ကာလ", "ဒေသ", "မန်", "နာဲ", "တၞံ", "ဍာ်"]));
  rules.passTime(game, 5000);
  type(game, "က");
  const once = rules.gameSpeed(game);
  for (let i = 0; i < 10; i++) {
    rules.eraseInGame(game);
    type(game, "က");
  }
  assert.equal(rules.gameSpeed(game), once);
});

test("time never runs backwards", () => {
  const game = rules.newGame("stack", "short", rules.dealer(rules.gameItems("stack", "short")));
  rules.passTime(game, -5);
  assert.equal(game.ms, 0);
});

test("five balloons getting away ends the game", () => {
  const game = rules.newGame("balloons", "alphabet", rules.dealer(rules.gameItems("balloons", "alphabet")));
  wait(game, 60000);
  assert.equal(game.phase, "over");
  assert.equal(game.away.length, 5);
  assert.ok(game.full);
});

test("the pile holds nine waiting words, and the next one ends the game", () => {
  const items = rules.gameItems("stack", "short");
  const game = rules.newGame("stack", "short", rules.dealer(items));
  assert.equal(game.words.length, 4);
  let fullest = 0;
  while (game.phase !== "over") {
    rules.passTime(game, 100);
    fullest = Math.max(fullest, game.words.length);
    assert.equal(new Set(game.words).size, game.words.length);
  }
  assert.equal(fullest, 10);
  assert.equal(rules.roomLeft(game), 0);
});

test("a fast typist always has a word waiting", () => {
  const game = rules.newGame("stack", "short", rules.dealer(rules.gameItems("stack", "short")));
  for (let i = 0; i < 30; i++) {
    assert.equal(type(game, game.words[0]).correct, true);
    assert.ok(game.words.length >= 2);
  }
  assert.equal(game.score, 30);
});

test("the pace follows the learner, within limits", () => {
  const deal = () => rules.dealer(rules.gameItems("stack", "short"));
  const keyTime = (wpm) => rules.newGame("stack", "short", deal(), { wpm }).keyTime;
  assert.equal(keyTime(0), 1400);
  assert.equal(keyTime(5), 1400);
  assert.equal(keyTime(24), 600);
  assert.equal(keyTime(200), 400);
});

test("weak keys come up more often", () => {
  const items = rules.gameItems("balloons", "alphabet");
  const count = (weak) => {
    const deal = rules.dealer(items, weak);
    return Array.from({ length: 3000 }, () => deal(() => false)).filter((item) => item === "ဋ").length;
  };
  assert.ok(count(["ဋ"]) > 5 * count([]));
});

test("only real best scores are kept, and the better one wins", () => {
  const here = { stack: { short: 20 }, balloons: { words: 3 } };
  const added = { stack: { short: 12, long: 9, huge: 4 }, balloons: { words: "9" }, other: { short: 1 } };
  assert.deepEqual(plain(rules.mergeGames(here, added)), {
    balloons: { words: 3 },
    stack: { short: 20, long: 9 },
  });
});

const roundFor = (id, random) =>
  rules.newGame("balloons", rules.lessons[id].stage, rules.dealer(rules.roundItems(id), [], random), { limit: 30000 });
const lessonsWithRound = () => Object.keys(rules.lessons).filter((id) => rules.roundItems(id).length);

test("every alphabet lesson has a round, and proverbs have none", () => {
  const idsOf = (stage) => Object.keys(rules.lessons).filter((id) => rules.lessons[id].stage === stage);
  assert.deepEqual(idsOf("alphabet").filter((id) => !rules.roundItems(id).length), []);
  assert.deepEqual(idsOf("proverbs").filter((id) => rules.roundItems(id).length), []);
  assert.deepEqual(plain(rules.roundItems("alphabet-1")), ["က", "ခ", "ဂ", "ဃ", "ၚ"]);
});

test("a round carries only what its lesson teaches, on both keyboards", () => {
  for (const id of lessonsWithRound()) {
    const text = rules.lessons[id].lines.join(" ").split(/\s+/);
    const items = plain(rules.roundItems(id));
    assert.ok(items.length >= 3 && items.length <= 12, id);
    for (const item of items) {
      assert.ok(text.includes(item), `${item} in ${id}`);
      for (const layout of Object.keys(rules.layouts))
        for (const glyph of item) assert.ok(rules.findKey(layout, glyph), `${glyph} in ${id} on ${layout}`);
    }
  }
});

test("the hinted balloon can always be typed in every round", () => {
  for (const id of lessonsWithRound()) {
    const game = roundFor(id);
    for (let i = 0; i < 25; i++) {
      const { text } = rules.targetBalloon(game);
      assert.ok(type(game, text).popped, `${text} in ${id}`);
      rules.passTime(game, 100);
    }
    assert.equal(game.mistakes, 0, id);
  }
});

test("the second key picks between balloons that start the same", () => {
  const game = rules.newGame("balloons", "vowels", inOrder(["ကာ", "ကိ", "ကု"]), { limit: 30000 });
  assert.equal(rules.targetBalloon(game).text, "ကာ");
  assert.equal(type(game, "ကု").popped.text, "ကု");
  assert.equal(game.mistakes, 0);
});

test("a round ends after thirty seconds, however many fly away", () => {
  const game = roundFor("alphabet-1");
  wait(game, 29900);
  assert.equal(game.phase, "ready");
  assert.equal(rules.secondsLeft(game), 1);
  wait(game, 200);
  assert.equal(game.phase, "over");
  assert.equal(game.away.length, 0);
});

const buildGame = (level = "vowels") =>
  rules.newGame("build", level, rules.dealer(rules.gameItems("build", level)));
const buildWord = (game) => {
  type(game, rules.targetText(game));
  rules.passTime(game, 1300);
};

test("Build the word uses lesson words, and every key moves one part", () => {
  const known = new Set(
    Object.values(plain(rules.lessons))
      .filter(({ stage }) => stage === "words")
      .flatMap(({ lines }) => lines.join(" ").split(" ")),
  );
  for (const level of rules.GAMES.build)
    for (const word of rules.gameItems("build", level)) {
      const { parts } = rules.partsOfWord.get(word);
      assert.ok(known.has(word), word);
      assert.ok(parts.length >= 3 && parts.length <= 8, word);
      assert.equal(parts.reduce((sum, [, keys]) => sum + keys, 0), word.length, word);
      let start = 0;
      for (const [, keys] of parts) {
        assert.equal(keys, word[start] === "\u1039" ? 2 : 1, word);
        start += keys;
      }
    }
});

test("a round is ten different words, each with its parts mixed up", () => {
  const game = buildGame("words");
  assert.equal(new Set(game.words).size, 10);
  for (let i = 0; i < 10; i++) {
    const order = plain(game.order);
    assert.equal(game.at, i);
    assert.equal(order.length, rules.partsOfWord.get(rules.targetText(game)).parts.length);
    assert.notDeepEqual(order, [...order].sort((a, b) => a - b));
    buildWord(game);
  }
  assert.equal(game.phase, "over");
  assert.equal(game.full, true);
  assert.equal(game.score, 10);
  assert.deepEqual(plain(rules.itemsToPractise(game)), []);
});

test("a wrong key or a shown part means the word was not right the first time", () => {
  const game = buildGame();
  const [slipped, shown] = game.words;
  assert.equal(type(game, "၊").correct, false);
  buildWord(game);
  rules.showPart(game);
  assert.equal(game.shown, true);
  buildWord(game);
  buildWord(game);
  assert.equal(game.score, 1);
  assert.deepEqual(plain(rules.itemsToPractise(game)), [slipped, shown]);
});

test("a key pressed between two words only brings the next word", () => {
  const game = buildGame();
  type(game, rules.targetText(game));
  assert.equal(game.resting, true);
  const { attempts } = game;
  type(game, "၊");
  assert.equal(game.at, 1);
  assert.equal(game.attempts, attempts);
  assert.equal(game.slipped, false);
});

test("a stacked letter takes two keys", () => {
  const game = rules.newGame("build", "stacked", (isTaken) =>
    ["ပ္ဍဲ", ...rules.gameItems("build", "stacked")].find((item) => !isTaken(item)),
  );
  type(game, "ပ္");
  assert.equal(rules.partAt("ပ္ဍဲ", game.pos), 1);
  assert.equal(rules.isUnderNext(game), true);
  type(game, "ဍ");
  assert.equal(rules.partAt("ပ္ဍဲ", game.pos), 2);
});

test("a best score in Build the word is never above ten", () => {
  assert.deepEqual(plain(rules.mergeGames({ build: { words: 11, vowels: 10 } }, {})), {
    build: { vowels: 10 },
  });
});
