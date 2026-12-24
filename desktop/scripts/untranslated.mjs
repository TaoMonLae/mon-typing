import en from "../ui/languages/en.js";
import mnw from "../ui/languages/mnw.js";

const missing = Object.keys(en).filter((key) => !(key in mnw));
console.log(`${missing.length} of ${Object.keys(en).length} labels still need Mon wording:\n`);
for (const key of missing) console.log(`${key}: ${typeof en[key] === "string" ? en[key] : "(sentence)"}`);
