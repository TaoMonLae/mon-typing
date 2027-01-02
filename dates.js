const MON_MONTHS = [
  "ဂျာန်နျူအာရဳ",
  "ဝှေဝ်ဗြူအာရဳ",
  "မာတ်ချ်",
  "ဨဗြဴ",
  "မေ",
  "ဂျုန်",
  "ဂျူလာၚ်",
  "အဝ်ဂေတ်",
  "သိပ်တီဗာ",
  "အံက်တဝ်ဗာ",
  "နဝ်ဝါမ်ဗာ",
  "ဒဳသီဗါ",
];
const MON_SHORT_MONTHS = [
  "ဂျာန်",
  "ဝှေဝ်",
  "မာတ်",
  "ဨ",
  "မေ",
  "ဂျုန်",
  "ဂျူ",
  "အဝ်",
  "သိပ်",
  "အံက်",
  "နဝ်",
  "ဒဳ",
];

const monNumber = (value) =>
  String(value).replace(/\d/g, (digit) => "၀၁၂၃၄၅၆၇၈၉"[digit]);

const monDate = (date) =>
  monNumber(
    `${date.getDate()} ${MON_MONTHS[date.getMonth()]} ${date.getFullYear()}`,
  );

const englishDate = (date) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "long" }).format(date);

function shortDate(value, language) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  if (language === "mnw")
    return `${date.getDate()} ${MON_SHORT_MONTHS[date.getMonth()]}`;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
  }).format(date);
}
