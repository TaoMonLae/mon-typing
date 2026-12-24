const KEY_NAMES = {
  Backquote: "`",
  Minus: "-",
  Equal: "=",
  BracketLeft: "[",
  BracketRight: "]",
  Backslash: "\\",
  Semicolon: ";",
  Quote: "'",
  Comma: ",",
  Period: ".",
  Slash: "/",
};
const keyName = (code) => KEY_NAMES[code] || code.replace(/Key|Digit/, "");
const fingerOf = (code) => window.CODE_TO_FINGER[code];
const isLeft = (finger) => finger[0] === "L";
