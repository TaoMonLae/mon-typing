const $ = (id) => document.getElementById(id);

const ICONS = {
  check: "M5 12.5l4.5 4.5L19 7.5",
  Backspace: "M8 5h12v14H8l-6-7ZM11.5 9.5l5 5M16.5 9.5l-5 5",
  Enter: "M20 5v8H5M9 9l-4 4 4 4",
  Shift: "M12 4l8 8h-4v7H8v-7H4Z",
  down: "M6 9l6 6 6-6",
  history: "M3 11a9 9 0 1 1 2.6 7.4M3 5v6h6M12 7v5l3 2",
  settings:
    "M4 7h9M17 7h3M4 17h3M11 17h9M15 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M9 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5",
};

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (name.startsWith("on")) node[name] = value;
    else if (value !== false && value != null)
      node.setAttribute(name, value === true ? "" : value);
  }
  node.append(...children.flat().filter((child) => child != null));
  return node;
}

function svg(tag, props = {}, ...children) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(props))
    node.setAttribute(name, value);
  node.append(...children);
  return node;
}

const icon = (name) =>
  svg(
    "svg",
    { viewBox: "0 0 24 24", class: "icon", "aria-hidden": "true" },
    svg("path", { d: ICONS[name] }),
  );

const mon = (text, props = {}) => el("span", { lang: "mnw", ...props }, text);

function download(file) {
  const link = el("a", {
    href: URL.createObjectURL(file),
    download: file.name,
  });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

const onTouch = () => window.matchMedia("(pointer: coarse)").matches;
