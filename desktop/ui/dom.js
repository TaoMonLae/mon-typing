const SVG = "http://www.w3.org/2000/svg";
const ICONS = {
  course: "M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z",
  keyboard: "M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2M6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15.5h8",
  clock: "M21 13a9 9 0 1 1-18 0 9 9 0 1 1 18 0M10 1h4M12 8v5l3 2",
  settings: "M4 7h10M18 7h2M4 17h2M10 17h10M16 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4M8 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4",
  back: "M15 5l-7 7 7 7",
  forward: "M9 5l7 7-7 7",
  check: "M5 12.5l4.5 4.5L19 7",
  restart: "M3 10a9 9 0 1 1 1 7M3 4v6h6",
  pause: "M8 5v14M16 5v14",
  hand: "M7 12V5a1.6 1.6 0 0 1 3.2 0v6-8a1.6 1.6 0 0 1 3.2 0v8-6a1.6 1.6 0 0 1 3.2 0v7-4a1.6 1.6 0 0 1 3.2 0v7a7 7 0 0 1-12 5l-5-7q-1-4 2-3l2.2 2Z",
};

function apply(node, attributes) {
  for (const [name, value] of Object.entries(attributes)) {
    if (value === undefined || value === null || value === false) continue;
    if (name.startsWith("on")) node.addEventListener(name.slice(2), value);
    else if (name === "style") for (const [property, setting] of Object.entries(value)) node.style.setProperty(property, setting);
    else node.setAttribute(name, value === true ? "" : value);
  }
  return node;
}

export function h(tag, attributes, ...children) {
  const node = apply(document.createElement(tag), attributes || {});
  node.append(...children.flat(3).filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

export function shape(tag, attributes, ...children) {
  const node = apply(document.createElementNS(SVG, tag), attributes);
  node.append(...children);
  return node;
}

export const icon = (name) =>
  shape("svg", { viewBox: "0 0 24 24", class: "icon", "aria-hidden": "true" }, shape("path", { d: ICONS[name] }));

export const logo = () => h("img", { class: "logo", src: "images/hongsa.webp", alt: "", draggable: "false" });

export const mon = (text, name = "") => h("span", { lang: "mnw", class: `mon ${name}`.trim() }, text);

export const button = (label, onclick, name = "") => h("button", { class: `button ${name}`.trim(), onclick }, label);

export const segments = (label, options, selected, choose) =>
  h("div", { class: "segments", role: "group", "aria-label": label },
    options.map(({ id, name }) => h("button", { "aria-pressed": String(id === selected), onclick: () => choose(id) }, name)));

export function duration(milliseconds) {
  const seconds = Math.floor(milliseconds / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
