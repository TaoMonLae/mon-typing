const STONE_CENTRE = 380;
const STONE_BASELINE = 205;
const ROW_MIDDLE = 389;
const ROW_PITCH = 92;
const LOOSE_SCALE = 0.6;
const CHIP = { width: 84, height: 94, rx: 14 };
const SLAB = { width: 760, height: 327, href: "images/game-stone.webp" };
const SHAKE = { translate: ["0 0", "-7px 0", "6px 0", "0 0"] };
const SHAKE_TIME = 320;
const laidOrders = new WeakMap();

const moveTo = (x, y, scale = 1) =>
  `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${scale})`;

function stonePart([shape, , x, y], spot, count, left) {
  const [d, ...sides] = PART_SHAPES[shape];
  const [from, top, to, bottom] = sides;
  const middle = STONE_CENTRE + (spot - (count - 1) / 2) * ROW_PITCH;
  const home = moveTo(left + x, STONE_BASELINE + y);
  const rest = moveTo(
    middle - (LOOSE_SCALE * (from + to)) / 2,
    ROW_MIDDLE - (LOOSE_SCALE * (top + bottom)) / 2,
    LOOSE_SCALE,
  );
  const chip = svg("rect", {
    ...CHIP,
    x: middle - CHIP.width / 2,
    y: ROW_MIDDLE - CHIP.height / 2,
  });
  return {
    carved: svg("path", { d, class: "carved", style: `transform: ${home}` }),
    loose: svg(
      "g",
      { class: "part", style: `--home: ${home}; --rest: ${rest}` },
      chip,
      svg("path", { d }),
    ),
  };
}

function layStone(stone, word, order) {
  const { parts, box } = partsOfWord.get(word);
  const left = STONE_CENTRE - (box[0] + box[2]) / 2;
  const laid = parts.map((part, i) =>
    stonePart(part, order[i], parts.length, left),
  );
  stone.setAttribute("aria-label", word);
  stone.replaceChildren(
    svg("image", SLAB),
    ...laid.map(({ carved }) => carved),
    ...laid.map(({ loose }) => loose),
  );
  laidOrders.set(stone, order);
}

function drawStone(stone, { word, order, pos, next = -1, slip = -1 }) {
  if (laidOrders.get(stone) !== order) layStone(stone, word, order);
  let start = 0;
  partsOfWord.get(word).parts.forEach(([, keys], i) => {
    const { classList } = stone.querySelectorAll(".part")[i];
    const placed = pos >= start + keys;
    const begun = pos > start && !placed;
    classList.toggle("placed", placed);
    classList.toggle("lifted", begun || i === next);
    classList.toggle("slip", i === slip);
    start += keys;
  });
  stone.classList.toggle("whole", pos === word.length);
}

const shakeSlip = (stone) =>
  stone.querySelector(".slip")?.animate(SHAKE, SHAKE_TIME);
