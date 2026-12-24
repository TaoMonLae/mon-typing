import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import en from "../ui/languages/en.js";
import mnw from "../ui/languages/mnw.js";

const MISPLACED_MARK = /[ိ-ူ]်|်[ိ-ူ]|[ါ-း]္|(?<!ၚ)်္/u;
const folder = (path) => new URL(`../ui/${path}`, import.meta.url);

test("Mon labels match English ones", () => {
  for (const [key, value] of Object.entries(mnw)) {
    assert.ok(key in en, `${key} is not used in English`);
    assert.equal(typeof value, typeof en[key], key);
  }
});

test("Mon labels keep vowel signs and marks in order", () => {
  for (const [key, value] of Object.entries(mnw)) assert.ok(!MISPLACED_MARK.test(String(value)), key);
});

test("no file contains the Burmese nga", () => {
  for (const path of ["", "languages/", "views/"])
    for (const name of readdirSync(folder(path)).filter((file) => /\.(js|css|html)$/.test(file)))
      assert.ok(!readFileSync(folder(path + name), "utf8").includes("\u1004"), path + name);
});

test("every label used on screen exists", () => {
  for (const path of ["", "views/"])
    for (const name of readdirSync(folder(path)).filter((file) => file.endsWith(".js")))
      for (const [, key] of readFileSync(folder(path + name), "utf8").matchAll(/\bt\("([a-zA-Z0-9]+)"/g)) assert.ok(key in en, `${key} in ${name}`);
});
