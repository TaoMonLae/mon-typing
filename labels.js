const t = (key) => TEXT[prefs.language][key] ?? TEXT.en[key];
const languageOf = (key) => (TEXT[prefs.language][key] ? prefs.language : "en");
const num = (value) =>
  prefs.language === "mnw"
    ? String(value).replace(/\d/g, (digit) => "၀၁၂၃၄၅၆၇၈၉"[digit])
    : String(value);
const wholeWords = (content) =>
  content
    .split(/( )/)
    .map((word) => (word === " " ? word : el("span", { class: "word" }, word)));

function say(node, key, content = t(key)) {
  const language = languageOf(key);
  if (node.lang === language && node.textContent === content) return;
  node.lang = language;
  if (node.lang === "mnw" && node.matches("h1, h2, p"))
    node.replaceChildren(...wholeWords(content));
  else node.textContent = content;
}
