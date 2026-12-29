import json
import re
import subprocess
from io import BytesIO
from pathlib import Path

import uharfbuzz as hb
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
FONT = ROOT / "fonts" / "MyanSans-Regular.woff2"
USE_COUNTS = ROOT / "corpus" / "compiled" / "words-mondict.json"
TARGET = ROOT / "word-parts.js"
READ_WORDS = """
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const { lessons } = runInNewContext(readFileSync("lessons.js", "utf8") + "\\n({ lessons })", {});
const words = Object.values(lessons)
  .filter(({ stage }) => stage === "words")
  .flatMap(({ lines }) => lines.join(" ").split(" "));
console.log(JSON.stringify([...new Set(words)]));
"""

EM = 150
WIDEST = 560
FEWEST_PARTS = 3
WORDS_PER_LEVEL = 48
STACKER = "\u1039"
ONE_SYLLABLE = re.compile("^[က-အၐ-ၝ][ျ-ှၞ-ၠ]*[ါ-း]*$")
SIGN_BELOW_OR_BEFORE = re.compile("[ေျ-ှၞ-ၠ]")

LEVELS = {
    "vowels": lambda word: ONE_SYLLABLE.match(word) and len(word) in range(3, 7),
    "stacked": lambda word: STACKER in word and len(word) in range(4, 9),
    "words": lambda word: STACKER not in word
    and len(word) in range(5, 9)
    and SIGN_BELOW_OR_BEFORE.search(word),
}


def short(value):
    return f"{value:.1f}".rstrip("0").rstrip(".")


class Shapes:
    def __init__(self, path):
        font = TTFont(path)
        self.names = font.getGlyphOrder()
        self.glyphs = font.getGlyphSet()
        self.scale = EM / font["head"].unitsPerEm
        font.flavor = None
        plain = BytesIO()
        font.save(plain)
        self.shaper = hb.Font(hb.Face(plain.getvalue()))

    def outline(self, name):
        pen = SVGPathPen(self.glyphs, ntos=short)
        flipped = TransformPen(pen, (self.scale, 0, 0, -self.scale, 0, 0))
        self.glyphs[name].draw(flipped)
        return pen.getCommands()

    def bounds(self, name):
        pen = BoundsPen(self.glyphs)
        self.glyphs[name].draw(pen)
        left, low, right, high = pen.bounds
        return [round(v * self.scale, 1) for v in (left, -high, right, -low)]

    def place(self, word):
        buffer = hb.Buffer()
        buffer.add_str(word)
        buffer.guess_segment_properties()
        buffer.cluster_level = hb.BufferClusterLevel.CHARACTERS
        hb.shape(self.shaper, buffer)
        x = 0
        placed = []
        for info, spot in zip(buffer.glyph_infos, buffer.glyph_positions):
            name = self.names[info.codepoint]
            left = (x + spot.x_offset) * self.scale
            placed.append((info.cluster, name, left, -spot.y_offset * self.scale))
            x += spot.x_advance
        return sorted(placed)


def parts_of(shapes, word):
    placed = shapes.place(word)
    starts = [start for start, *_ in placed]
    if starts[0] != 0 or len(set(starts)) != len(starts):
        return None
    parts = []
    for (start, name, x, y), end in zip(placed, [*starts[1:], len(word)]):
        expected = 2 if word[start] == STACKER else 1
        if end - start != expected:
            return None
        parts.append((name, end - start, round(x, 1), round(y, 1)))
    return parts


def box_of(shapes, parts):
    boxes = []
    for name, _, x, y in parts:
        left, top, right, bottom = shapes.bounds(name)
        boxes.append((x + left, y + top, x + right, y + bottom))
    lefts, tops, rights, bottoms = zip(*boxes)
    return [round(v, 1) for v in (min(lefts), min(tops), max(rights), max(bottoms))]


def pick(shapes, words, fits):
    picked = []
    for word in filter(fits, words):
        parts = parts_of(shapes, word)
        if not parts or len(parts) < FEWEST_PARTS:
            continue
        box = box_of(shapes, parts)
        if box[2] - box[0] > WIDEST:
            continue
        picked.append((word, parts, box))
        if len(picked) == WORDS_PER_LEVEL:
            break
    return picked


def words_by_use():
    counts = json.loads(USE_COUNTS.read_text())["letters"]
    use = {word: count for rows in counts.values() for word, count in rows.items()}
    found = subprocess.run(
        ["node", "-e", READ_WORDS], cwd=ROOT, check=True, capture_output=True, text=True
    )
    return sorted(json.loads(found.stdout), key=lambda word: (-use.get(word, 0), word))


def write(shapes, levels):
    dump = lambda value: json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    names = list(
        dict.fromkeys(
            part[0] for words in levels.values() for _, parts, _ in words for part in parts
        )
    )
    lines = ["const PART_SHAPES = ["]
    lines += [f"  {dump([shapes.outline(name), *shapes.bounds(name)])}," for name in names]
    lines += ["];", "const BUILD_WORDS = {"]
    for level, words in levels.items():
        lines.append(f"  {level}: [")
        for word, parts, box in words:
            rows = [[names.index(name), *rest] for name, *rest in parts]
            lines.append(f"    {dump([word, rows, box])},")
        lines.append("  ],")
    lines += ["};", ""]
    TARGET.write_text("\n".join(lines))


def main():
    shapes = Shapes(FONT)
    words = words_by_use()
    write(shapes, {level: pick(shapes, words, fits) for level, fits in LEVELS.items()})


main()
