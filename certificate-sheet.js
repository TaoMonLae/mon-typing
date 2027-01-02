const SHEET = { width: 1123, height: 794 };
const SHEET_FONT = "MyanSans, MonFallback, sans-serif";
const SHEET_INK = "#1e1a16";
const SHEET_SOFT = "#3d352c";
const SHEET_FAINT = "#857867";
const SHEET_LINE = "#b9ad9a";
const SHEET_LOOKS = {
  beginner: { band: "#f5a81c", letters: SHEET_INK, rule: "#f5a81c", title: "#875000" },
  intermediate: { band: "#9c1d33", letters: "#ffe3ab", rule: "#9c1d33", title: "#9c1d33" },
  advanced: { band: SHEET_INK, letters: "#ffc24a", rule: SHEET_INK, title: "#875000" },
};
const BLACK_LOOK = { letters: SHEET_INK, rule: SHEET_INK, title: SHEET_INK };
const BAND = { left: 38, top: 38, width: 1047, height: 718, thickness: 48 };
const RULE_GAP = 7;
const GRID_SIZE = 25;
const RUNNING_SIZE = 22;
const FLOWER_SIZE = 13;
const FLOWER =
  "M10 0C13.5 4 13.5 7 10 10 6.5 7 6.5 4 10 0ZM20 10C16 13.5 13 13.5 10 10 13 6.5 16 6.5 20 10ZM10 20C6.5 16 6.5 13 10 10 13.5 13 13.5 16 10 20ZM0 10C4 6.5 7 6.5 10 10 7 13.5 4 13.5 0 10Z";
const LEFT_EDGE = 142;
const RIGHT_EDGE = 981;
const NAME_ROOM = { width: 412, base: 250, lineHeight: 46 };
const NAME_SIZES = [66, 58, 52, 46, 40];
const TWO_LINE_NAME = 34;
const BIRD_ROOM = { left: 567, width: 440, bottom: 640, lean: 0.78 };
const GOAL_STAR = { x: 166, y: 546, size: 48 };
const WEBSITE = "Mon Typing, montypingtutor.com";

function writeText(ctx, text, x, y, size, color, align = "left") {
  ctx.font = `${size}px ${SHEET_FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

function textRoom(ctx, text, size) {
  ctx.font = `${size}px ${SHEET_FONT}`;
  return ctx.measureText(text).width;
}

function drawFlower(ctx, x, y, color) {
  const scale = FLOWER_SIZE / 20;
  ctx.save();
  ctx.translate(x - FLOWER_SIZE / 2, y - FLOWER_SIZE / 2);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.fill(new Path2D(FLOWER));
  ctx.restore();
}

function gridSeats({ across, down }) {
  const seats = [];
  for (let column = 0; column < across; column++) seats.push([column, 0]);
  for (let row = 1; row < down; row++) seats.push([across - 1, row]);
  for (let column = across - 2; column >= 0; column--)
    seats.push([column, down - 1]);
  for (let row = down - 2; row > 0; row--) seats.push([0, row]);
  return seats;
}

function drawLetterFrame(ctx, { frame, grid }, color) {
  const width = BAND.width / grid.across;
  const height = BAND.height / grid.down;
  gridSeats(grid).forEach(([column, row], i) =>
    writeText(
      ctx,
      frame[i % frame.length],
      BAND.left + (column + 0.5) * width,
      BAND.top + (row + 0.5) * height + GRID_SIZE * 0.24,
      GRID_SIZE,
      color,
      "center",
    ),
  );
}

function drawRunningText(ctx, items, room, color) {
  const widths = items.map((item) => textRoom(ctx, item, RUNNING_SIZE));
  const flowers = items.length + 1;
  const taken =
    widths.reduce((sum, width) => sum + width, 0) + flowers * FLOWER_SIZE;
  const gap = (room - taken) / (items.length + flowers + 1);
  let x = -room / 2 + gap;
  drawFlower(ctx, x + FLOWER_SIZE / 2, 0, color);
  items.forEach((item, i) => {
    x += FLOWER_SIZE + gap;
    writeText(ctx, item, x, RUNNING_SIZE * 0.3, RUNNING_SIZE, color);
    x += widths[i] + gap;
    drawFlower(ctx, x + FLOWER_SIZE / 2, 0, color);
  });
}

function drawTextFrame(ctx, { frame }, color) {
  const { left, top, width, height, thickness } = BAND;
  const middle = { x: left + width / 2, y: top + height / 2 };
  const edge = thickness / 2;
  const sides = [
    { x: middle.x, y: top + edge, turn: 0, room: width - thickness * 2 },
    { x: left + width - edge, y: middle.y, turn: 1, room: height - thickness * 2 },
    { x: middle.x, y: top + height - edge, turn: 0, room: width - thickness * 2 },
    { x: left + edge, y: middle.y, turn: -1, room: height - thickness * 2 },
  ];
  sides.forEach(({ x, y, turn, room }, i) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((turn * Math.PI) / 2);
    drawRunningText(ctx, frame[i], room, color);
    ctx.restore();
  });
}

function strokeInside(ctx, inset, color) {
  const { left, top, width, height } = BAND;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(
    left + inset,
    top + inset,
    width - inset * 2,
    height - inset * 2,
  );
}

function drawFrame(ctx, certificate, look) {
  const { left, top, width, height } = BAND;
  const { grid } = certificate;
  const thickness = grid ? height / grid.down : BAND.thickness;
  if (look.band) {
    ctx.fillStyle = look.band;
    ctx.fillRect(left, top, width, height);
    ctx.fillStyle = "#fff";
    ctx.fillRect(
      left + thickness,
      top + thickness,
      width - thickness * 2,
      height - thickness * 2,
    );
  } else strokeInside(ctx, thickness, look.rule);
  strokeInside(ctx, thickness + RULE_GAP, look.rule);
  (grid ? drawLetterFrame : drawTextFrame)(ctx, certificate, look.letters);
}

function halves(name) {
  const middle = name.length / 2;
  const spaces = [...name.matchAll(/ /g)].map(({ index }) => index);
  if (!spaces.length) return [name];
  const at = spaces.reduce((best, index) =>
    Math.abs(index - middle) < Math.abs(best - middle) ? index : best,
  );
  return [name.slice(0, at), name.slice(at + 1)];
}

function fitName(ctx, name) {
  const fits = (text, size) => textRoom(ctx, text, size) <= NAME_ROOM.width;
  const size = NAME_SIZES.find((each) => fits(name, each));
  if (size) return { lines: [name], size };
  const lines = halves(name.trim());
  const widest = Math.max(
    ...lines.map((line) => textRoom(ctx, line, TWO_LINE_NAME)),
  );
  return {
    lines,
    size: TWO_LINE_NAME * Math.min(1, NAME_ROOM.width / widest),
  };
}

function drawName(ctx, { name, placeholder, caret }, color) {
  const shown = name || (caret ? "" : placeholder);
  const { lines, size } = fitName(ctx, shown);
  const firstBase =
    NAME_ROOM.base - (lines.length - 1) * NAME_ROOM.lineHeight * 0.72;
  lines.forEach((line, i) =>
    writeText(
      ctx,
      line,
      LEFT_EDGE,
      firstBase + i * NAME_ROOM.lineHeight,
      size,
      name ? SHEET_INK : SHEET_FAINT,
    ),
  );
  if (!caret) return;
  const lastBase = firstBase + (lines.length - 1) * NAME_ROOM.lineHeight;
  const end = LEFT_EDGE + textRoom(ctx, lines.at(-1), size);
  ctx.fillStyle = color;
  ctx.fillRect(end + 4, lastBase - size * 0.76, 3, size * 0.95);
}

function writePair(ctx, mon, english, y, { size, small, gap, color, soft = color }) {
  writeText(ctx, mon, LEFT_EDGE, y, size, color);
  const end = LEFT_EDGE + textRoom(ctx, mon, size);
  writeText(ctx, english, end + gap, y, small, soft);
}

function drawFooterField(ctx, x, width, value, mon, english) {
  writeText(ctx, value, x, 628, 20, SHEET_INK);
  ctx.fillStyle = SHEET_LINE;
  ctx.fillRect(x, 644, width, 1.5);
  writeText(ctx, mon, x, 665, 17, SHEET_SOFT);
  const end = x + textRoom(ctx, mon, 17);
  writeText(ctx, english, end + 7, 665, 17, SHEET_SOFT);
}

function drawBird(ctx, bird, tallest) {
  if (!bird) return;
  const scale = Math.min(
    tallest / bird.naturalHeight,
    BIRD_ROOM.width / bird.naturalWidth,
  );
  const width = bird.naturalWidth * scale;
  const height = bird.naturalHeight * scale;
  const x = BIRD_ROOM.left + (BIRD_ROOM.width - width) * BIRD_ROOM.lean;
  ctx.drawImage(bird, x, BIRD_ROOM.bottom - height, width, height);
}

function drawGoalStar(ctx, { wpm, accuracy }, black) {
  const { x, y, size } = GOAL_STAR;
  ctx.save();
  ctx.translate(x - size / 2, y - size / 2);
  ctx.scale(size / 100, size / 100);
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.fillStyle = black ? "#fff" : "#ffd57e";
  ctx.fill(new Path2D(STAR_SHAPE));
  ctx.fillStyle = black ? "#d9d9d9" : "#f2a326";
  ctx.fill(new Path2D(STAR_SHADE));
  ctx.strokeStyle = black ? SHEET_INK : "#8a4a08";
  ctx.lineWidth = 1.6;
  ctx.stroke(new Path2D(STAR_LINES));
  ctx.strokeStyle = black ? SHEET_INK : "#2e121e";
  ctx.lineWidth = 5;
  ctx.stroke(new Path2D(STAR_SHAPE));
  ctx.restore();
  const left = x + size / 2 + 14;
  const goal = `${wpm} WPM, ${accuracy}%`;
  const monGoal = `${TEXT.mnw.goalReached} ${monNumber(goal)}`;
  writeText(ctx, monGoal, left, 543, 20, SHEET_INK);
  writeText(ctx, `${TEXT.en.goalReached}: ${goal}`, left, 566, 16, SHEET_SOFT);
}

function drawCertificate(ctx, width, details) {
  const { stage, black, teacher, date, bird, goal } = details;
  const certificate = CERTIFICATES[stage.id];
  const look = black ? BLACK_LOOK : SHEET_LOOKS[stage.level];
  const count = lessonIds(stage).length;
  ctx.save();
  ctx.scale(width / SHEET.width, width / SHEET.width);
  ctx.imageSmoothingQuality = "high";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, SHEET.width, SHEET.height);
  drawFrame(ctx, certificate, look);
  drawBird(ctx, bird, certificate.birdHeight);
  writePair(ctx, TEXT.mnw.certificate, TEXT.en.certificate, 153, {
    size: 32,
    small: 19,
    gap: 16,
    color: look.title,
  });
  drawName(ctx, details, look.title);
  ctx.fillStyle = look.rule;
  ctx.fillRect(LEFT_EDGE, 295, 400, 2);
  writeText(ctx, TEXT.mnw.finishedLessons(monNumber(count)), LEFT_EDGE, 342, 24, SHEET_INK);
  writeText(ctx, TEXT.en.finishedLessons(count), LEFT_EDGE, 375, 17, SHEET_SOFT);
  writePair(ctx, stage.mon, stage.name, 475, {
    size: 82,
    small: 30,
    gap: 22,
    color: SHEET_INK,
    soft: SHEET_SOFT,
  });
  if (goal) drawGoalStar(ctx, goal, black);
  drawFooterField(
    ctx,
    LEFT_EDGE,
    262,
    monDate(date),
    TEXT.mnw.date,
    `${TEXT.en.date}: ${englishDate(date)}`,
  );
  if (teacher)
    drawFooterField(ctx, 436, 196, "", TEXT.mnw.teacher, TEXT.en.teacher);
  writeText(ctx, WEBSITE, RIGHT_EDGE, 673, 17, SHEET_SOFT, "right");
  ctx.restore();
}
