import en from "./languages/en.js";
import mnw from "./languages/mnw.js";

export const LANGUAGES = [
  { id: "en", name: "English" },
  { id: "mnw", name: "ဘာသာမန်" },
];

const dictionaries = { en, mnw };
const MON_DIGITS = [..."၀၁၂၃၄၅၆၇၈၉"];
let current = "en";

export function setLanguage(id) {
  current = id in dictionaries ? id : "en";
  document.documentElement.lang = current;
}

export const language = () => current;

export const digits = (value) =>
  current === "mnw" ? String(value).replace(/[0-9]/g, (digit) => MON_DIGITS[digit]) : String(value);

export function t(key, ...values) {
  const translated = dictionaries[current][key];
  const entry = translated ?? en[key];
  if (typeof entry !== "function") return entry;
  return entry(...values.map((value) => (translated && typeof value === "number" ? digits(value) : value)));
}

export const stageName = (stage) => (current === "mnw" ? stage.mon : stage.name);

export function groupName(name) {
  const [english, mon] = name.split(" · ");
  return mon && current === "mnw" ? mon : english;
}

export function shortDate(iso) {
  const date = new Date(iso);
  if (current === "mnw") return digits(`${date.getDate()} · ${date.getMonth() + 1}`);
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(date);
}
