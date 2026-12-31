const SCENE_PICTURES = {
  evening: "images/new-year-evening.webp",
  night: "images/new-year-night.webp",
  morning: "images/new-year-morning.webp",
  clouds: "images/new-year-clouds.webp",
  lantern: "images/new-year-lantern.webp",
  hongsa: "images/new-year-hongsa.webp",
};
const SCENE_FONT = "MyanSans, MonFallback, sans-serif";
const OLD_YEAR = "၂၀၂၆";
const NEW_YEAR = "၂၀၂၇";
const SCENE_INK = "#1e1a16";
const SCENE_CREAM = "#fff3de";
const SCENE_AMBER = "#f5a81c";
const SKIES = {
  evening: ["#4b2650", "#a8434a", "#e9793a", "#ffc05c", "#ffd98a"],
  dusk: ["#1d1c46", "#472c5c", "#8f4359", "#d96a4a", "#f29a56"],
  night: ["#080d26", "#0b1230", "#121b42", "#1d2856", "#2b3563"],
  dawn: ["#5a6796", "#a98aa8", "#efa88f", "#fbc787", "#ffd08a"],
  morning: ["#a6d6e2", "#d6e8dc", "#fdedcb", "#ffe2a4", "#ffd080"],
};
const SKY_STOPS = [0, 0.34, 0.62, 0.86, 1];
const LAND_HORIZON = 0.37;
const LAND_CENTRE = 0.57;
const CLOUDS = [
  { sheet: [10, 0, 600, 186], x: -0.12, y: -0.05, drift: 0.006, high: true },
  { sheet: [630, 0, 600, 204], x: 0.8, y: -0.06, drift: -0.005, high: true },
  { sheet: [10, 280, 600, 189], x: 0.84, y: 0.5, drift: 0.005 },
  { sheet: [630, 280, 600, 184], x: -0.14, y: 0.53, drift: -0.004 },
];
const BIRD_FRAMES = 16;
const BIRD_COLUMNS = 4;
const BIRD_SIZE = { width: 440, height: 322 };
const BIRD_FRAMES_A_SECOND = 9.6;
const WINGS_UP = 14;
const LANTERN_LIFE = 14;
const LANTERN_LANES = [0.5, 0.18, 0.78, 0.34, 0.92, 0.08, 0.62, 0.26, 0.85, 0.42, 0.7, 0.13, 0.56, 0.96, 0.03];
const SPARK_LIFE = 2;
const SPARKS = 72;
const SPARK_REACH = [1, 0.52, 0.8, 0.4];
const SPARK_COLOURS = ["#ffcd6e", "#ffaf3c", "#ff96a5", "#ffebbe"];
const STAR_COUNT = 150;

const limit = (value, least = 0, most = 1) =>
  Math.min(most, Math.max(least, value));
const smooth = (value) => {
  const x = limit(value);
  return x * x * (3 - 2 * x);
};
const settle = (value) => 1 - (1 - limit(value)) ** 3;
const between = (from, to, amount) => from + (to - from) * amount;
const scatter = (seed) => {
  const value = Math.sin(seed * 127.1 + 11.7) * 43758.5453;
  return value - Math.floor(value);
};

const STARS = Array.from({ length: STAR_COUNT }, (_, i) => ({
  x: scatter(i),
  y: scatter(i + 500) * 0.95,
  size: 0.6 + scatter(i + 900) * 1.2,
  glow: 0.35 + scatter(i + 1300) * 0.6,
}));

function loadPicture(source) {
  const picture = new Image();
  picture.src = source;
  return picture.decode().then(() => picture);
}

async function loadScene() {
  const names = Object.keys(SCENE_PICTURES);
  const pictures = await Promise.all(
    names.map((name) => loadPicture(SCENE_PICTURES[name])),
  );
  await document.fonts.load(`40px ${SCENE_FONT}`, "မန်၂၇ Aa");
  return Object.fromEntries(names.map((name, i) => [name, pictures[i]]));
}

const channels = (colour) =>
  [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16));

function mixColour(from, to, amount) {
  const target = channels(to);
  const mixed = channels(from).map((value, i) =>
    Math.round(between(value, target[i], amount)),
  );
  return `rgb(${mixed.join(" ")})`;
}

function skyColour(index, { night, dawn }) {
  const at = (name) => SKIES[name][index];
  const [first, middle, last, amount] =
    dawn > 0
      ? ["night", "dawn", "morning", dawn * 2]
      : ["evening", "dusk", "night", night * 2];
  return amount < 1
    ? mixColour(at(first), at(middle), amount)
    : mixColour(at(middle), at(last), amount - 1);
}

function textWidth(ctx, text, size) {
  ctx.font = `${size}px ${SCENE_FONT}`;
  return ctx.measureText(text).width;
}

const fitText = (ctx, text, size, room) =>
  Math.min(size, (size * room) / textWidth(ctx, text, size));

function planScene(ctx, width, height, { greeting, header }) {
  const tall = height > width;
  const horizon = height * (tall ? 0.75 : 0.69);
  const greetingSize = fitText(
    ctx,
    greeting,
    height * (tall ? 0.19 : 0.2),
    width * 0.82,
  );
  const crowded = textWidth(ctx, greeting, greetingSize) > width * 0.6;
  const highest = crowded ? header + greetingSize * 0.72 : 0;
  const greetingY = Math.max(highest, height * (tall ? 0.17 : 0.19));
  const rise = tall ? 1.2 : 0.6;
  const room = horizon - greetingY - greetingSize * 1.12;
  const radius = Math.min(
    width * 0.2,
    height * (tall ? 0.148 : 0.165),
    room / (1 + rise),
  );
  return {
    width,
    height,
    tall,
    broad: width > height * 1.5,
    horizon,
    radius,
    greetingSize,
    unit: Math.min(width, height),
    greetingY,
    sunX: width / 2,
    sunset: radius * (tall ? 1.35 : 1.15),
    sunrise: radius * rise,
  };
}

function drawSky(ctx, plan, state) {
  const sky = ctx.createLinearGradient(0, 0, 0, plan.horizon);
  SKY_STOPS.forEach((stop, i) => sky.addColorStop(stop, skyColour(i, state)));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, plan.width, plan.height);
}

function drawStars(ctx, { width, horizon, unit }, { night, dawn, seconds }) {
  const shown = smooth(night * 2 - 1) * (1 - smooth(dawn * 3));
  if (!shown) return;
  ctx.fillStyle = "#fff6e2";
  STARS.forEach(({ x, y, size, glow }, i) => {
    ctx.globalAlpha = shown * glow * (0.75 + 0.25 * Math.sin(seconds * 1.3 + i));
    ctx.beginPath();
    ctx.arc(x * width, y * horizon, size * Math.max(0.8, unit / 760), 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
}

function drawCentred(ctx, text, x, y, size) {
  ctx.font = `${size}px ${SCENE_FONT}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const box = ctx.measureText(text);
  const left = x - (box.actualBoundingBoxRight - box.actualBoundingBoxLeft) / 2;
  const base = y + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2;
  ctx.fillText(text, left, base);
}

function sunHeight({ horizon, radius, sunset, sunrise }, { night, dawn }) {
  const down = horizon + radius * 1.3;
  return dawn > 0
    ? between(down, horizon - sunrise, settle(dawn * 1.15))
    : between(horizon - sunset, down, night ** 1.6);
}

function drawSun(ctx, plan, state) {
  const { sunX, radius } = plan;
  const y = sunHeight(plan, state);
  const rising = state.dawn > 0;
  if (!rising && state.night >= 1) return;
  const glow = ctx.createRadialGradient(sunX, y, radius, sunX, y, radius * 3.2);
  glow.addColorStop(0, "rgb(255 226 150 / 0.55)");
  glow.addColorStop(1, "rgb(255 226 150 / 0)");
  ctx.globalAlpha = rising ? smooth(state.dawn * 2) : 1 - smooth(state.night);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, plan.width, plan.height);
  ctx.globalAlpha = 1;
  ctx.fillStyle = rising
    ? SCENE_AMBER
    : mixColour("#ffe28a", "#fa8046", smooth(state.night * 1.6));
  ctx.beginPath();
  ctx.arc(sunX, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = SCENE_INK;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = Math.max(1, radius * 0.007);
  ctx.beginPath();
  ctx.arc(sunX, y, radius * 0.91, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.94;
  ctx.fillStyle = SCENE_INK;
  drawCentred(ctx, rising ? NEW_YEAR : OLD_YEAR, sunX, y, radius * 0.75);
  ctx.globalAlpha = 1;
}

function drawClouds(ctx, plan, { night, dawn, seconds, header }, pictures) {
  const { width, horizon, unit, tall, broad } = plan;
  const size = unit * (tall ? 0.42 : broad ? 0.46 : 0.34);
  ctx.globalAlpha =
    dawn > 0 ? between(0.28, 0.95, smooth(dawn)) : between(0.7, 0.28, night);
  for (const { sheet, x, y, drift, high } of CLOUDS) {
    if (high && header) continue;
    const [left, top, w, h] = sheet;
    const inset = broad && x < 0 ? 0.17 : 0;
    ctx.drawImage(
      pictures.clouds,
      left,
      top,
      w,
      h,
      (x + inset + drift * Math.sin(seconds * 0.12) * 4) * width,
      y * horizon,
      size,
      (size * h) / w,
    );
  }
  ctx.globalAlpha = 1;
}

function drawLand(ctx, { width, height, horizon }, { night, dawn }, pictures) {
  const { width: w, height: h } = pictures.evening;
  const scale = Math.max(
    width / w,
    (height - horizon) / (h * (1 - LAND_HORIZON)),
  );
  const fullWidth = w * scale;
  const x = limit(width / 2 - fullWidth * LAND_CENTRE, width - fullWidth, 0);
  const y = horizon - h * scale * LAND_HORIZON;
  const lay = (picture, amount) => {
    if (amount <= 0) return;
    ctx.globalAlpha = amount;
    ctx.drawImage(picture, x, y, fullWidth, h * scale);
  };
  if (night < 1) lay(pictures.evening, 1);
  if (dawn < 1) lay(pictures.night, smooth(night));
  lay(pictures.morning, smooth(dawn));
  ctx.globalAlpha = 1;
}

function drawLanterns(ctx, plan, { lanterns, dawn, seconds }, pictures) {
  const { width, height, horizon, unit } = plan;
  const fade = 1 - smooth(dawn * 2);
  if (!fade) return;
  const { lantern } = pictures;
  for (const { born, lane, depth, calm } of lanterns) {
    const age = calm ? 5 : seconds - born;
    if (age < 0 || age > LANTERN_LIFE) continue;
    const size = unit * 0.082 * depth * between(0.5, 1, settle(age));
    const rise = height * 0.075 * depth ** 0.5 * (age + 0.8 * (1 - Math.exp(-age * 2)));
    const x = lane * width + Math.sin(age * 0.8 + lane * 40) * size * 0.2;
    const y = horizon - rise;
    if (y < -size * 2) continue;
    const flicker = 0.93 + 0.07 * Math.sin(age * 9 + lane * 90);
    ctx.globalAlpha = fade * smooth(age * 3);
    const glow = ctx.createRadialGradient(x, y, 0, x, y, size * 1.9);
    glow.addColorStop(0, `rgb(255 146 46 / ${0.5 * flicker})`);
    glow.addColorStop(1, "rgb(255 120 30 / 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x - size * 2, y - size * 2, size * 4, size * 4);
    const tallness = (size * lantern.height) / lantern.width;
    ctx.drawImage(lantern, x - size / 2, y - tallness / 2, size, tallness);
  }
  ctx.globalAlpha = 1;
}

function drawFireworks(ctx, { width, height, unit }, { fireworks, seconds }) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  fireworks.forEach(({ born, x, y, size }, index) => {
    const age = seconds - born;
    if (age < 0 || age > SPARK_LIFE) return;
    const left = 1 - smooth((age - 0.75) / 1.25);
    ctx.strokeStyle = SPARK_COLOURS[index % SPARK_COLOURS.length];
    for (let i = 0; i < SPARKS; i++) {
      const angle = (i / SPARKS) * Math.PI * 2 + scatter(i + index * 90) * 0.08;
      const reach = unit * size * SPARK_REACH[i % SPARK_REACH.length];
      const pointAt = (when) => {
        const time = Math.max(0, when);
        const far = reach * (1 - Math.exp(-time * 3));
        return [
          x * width + Math.cos(angle) * far,
          y * height + Math.sin(angle) * far + unit * 0.045 * time * time,
        ];
      };
      for (let part = 0; part < 4; part++) {
        ctx.globalAlpha = left * ((part + 1) / 4) ** 1.6;
        ctx.lineWidth = Math.max(1, unit / 480);
        ctx.beginPath();
        ctx.moveTo(...pointAt(age - 0.6 * (1 - part / 4)));
        ctx.lineTo(...pointAt(age - 0.6 * (1 - (part + 1) / 4)));
        ctx.stroke();
      }
    }
  });
  ctx.restore();
}

function drawHongsas(ctx, plan, state, pictures) {
  const { width, sunX, radius, tall } = plan;
  const arrival = settle((state.dawn - 0.45) / 0.55);
  if (!arrival) return;
  const size = radius * 1.9;
  const tallness = (size * BIRD_SIZE.height) / BIRD_SIZE.width;
  const frame = state.still
    ? WINGS_UP
    : Math.floor(state.seconds * BIRD_FRAMES_A_SECOND) % BIRD_FRAMES;
  const near = radius * (tall ? 1.6 : 2.05);
  const far = width / 2 + size;
  const bob = state.still ? 0 : Math.sin(state.seconds * 1.9) * radius * 0.03;
  const y =
    sunHeight(plan, { night: 1, dawn: 1 }) -
    radius * between(1.6, tall ? 0.86 : 0.3, arrival) +
    bob;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(sunX + side * between(far, near, arrival), y);
    ctx.scale(-side, 1);
    ctx.drawImage(
      pictures.hongsa,
      (frame % BIRD_COLUMNS) * BIRD_SIZE.width,
      Math.floor(frame / BIRD_COLUMNS) * BIRD_SIZE.height,
      BIRD_SIZE.width,
      BIRD_SIZE.height,
      -size / 2,
      -tallness / 2,
      size,
      tallness,
    );
    ctx.restore();
  }
}

function drawCaret(ctx, x, y, size, seconds) {
  if ((seconds * 1.6) % 1 > 0.6) return;
  ctx.fillStyle = SCENE_AMBER;
  ctx.fillRect(x, y - size * 0.72, Math.max(2, size * 0.035), size * 0.95);
}

function drawGreeting(ctx, plan, state) {
  const { width, greetingSize: size, greetingY } = plan;
  const { greeting, typed, dawn, seconds } = state;
  const left = (width - textWidth(ctx, greeting, size)) / 2;
  const base = greetingY + size * 0.27;
  const day = smooth((dawn - 0.5) * 5);
  const { from, to } = syllableAt(
    greeting,
    Math.min(typed, greeting.length - 1),
  );
  const done = typed === greeting.length;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  if (!done) {
    ctx.fillStyle = SCENE_CREAM;
    ctx.globalAlpha = 0.42;
    ctx.fillText(greeting.slice(from, to), left + ctx.measureText(greeting.slice(0, from)).width, base);
    ctx.fillText(greeting.slice(to), left + ctx.measureText(greeting.slice(0, to)).width, base);
  }
  const written = greeting.slice(0, typed);
  ctx.globalAlpha = 1;
  if (day < 1) {
    ctx.save();
    ctx.shadowColor = `rgb(255 140 40 / ${0.85 * (1 - day)})`;
    ctx.shadowBlur = size * 0.16;
    ctx.fillStyle = mixColour(SCENE_CREAM, SCENE_INK, day);
    ctx.fillText(written, left, base);
    ctx.restore();
  } else {
    ctx.fillStyle = SCENE_INK;
    ctx.fillText(written, left, base);
  }
  if (!done && !state.still)
    drawCaret(ctx, left + ctx.measureText(written).width + size * 0.05, base, size, seconds);
}

function drawEnglish(ctx, plan, { dawn, wish }) {
  const shown = smooth((dawn - 0.7) / 0.3);
  if (!shown) return;
  const size = plan.greetingSize * (plan.tall ? 0.34 : 0.38);
  ctx.globalAlpha = shown;
  ctx.fillStyle = SCENE_INK;
  ctx.font = `${size}px ${SCENE_FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(wish, plan.width / 2, plan.greetingY + plan.greetingSize * (plan.tall ? 1.1 : 1.02));
  ctx.globalAlpha = 1;
}

function drawSignature(ctx, plan, { name, naming, address, seconds, still }) {
  if (!name && !naming && !address) return;
  const { width, height, horizon, tall, unit } = plan;
  const shade = ctx.createLinearGradient(0, horizon, 0, height);
  shade.addColorStop(0, "rgb(30 26 22 / 0)");
  shade.addColorStop(1, "rgb(30 26 22 / 0.86)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, horizon, width, height - horizon);
  ctx.fillStyle = SCENE_CREAM;
  ctx.textBaseline = "alphabetic";
  const small = unit * 0.027;
  const base = height - (address ? unit * 0.115 : height * 0.075);
  if (name || naming) {
    const size = fitText(ctx, name || " ", unit * (tall ? 0.078 : 0.13), width * 0.84);
    ctx.font = `${size}px ${SCENE_FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(name, width / 2, base);
    if (naming && !still)
      drawCaret(ctx, width / 2 + textWidth(ctx, name, size) / 2 + size * 0.08, base, size, seconds);
  }
  if (!address) return;
  ctx.font = `${small}px ${SCENE_FONT}`;
  ctx.textAlign = "center";
  ctx.globalAlpha = 0.86;
  ctx.fillText(address, width / 2, height - unit * 0.042);
  ctx.globalAlpha = 1;
}

function drawScene(ctx, width, height, state, pictures) {
  const plan = planScene(ctx, width, height, state);
  drawSky(ctx, plan, state);
  drawStars(ctx, plan, state);
  drawSun(ctx, plan, state);
  drawClouds(ctx, plan, state, pictures);
  drawLanterns(ctx, plan, state, pictures);
  drawFireworks(ctx, plan, state);
  drawLand(ctx, plan, state, pictures);
  drawHongsas(ctx, plan, state, pictures);
  drawGreeting(ctx, plan, state);
  drawEnglish(ctx, plan, state);
  drawSignature(ctx, plan, state);
}
