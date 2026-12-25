const SOURCE_KEY = "mon_visit_source";

function visitSource() {
  let source = "";
  try {
    const { hostname } = new URL(document.referrer);
    if (hostname !== window.location.hostname) source = hostname;
  } catch {}
  try {
    if (source) sessionStorage.setItem(SOURCE_KEY, source);
    return source || sessionStorage.getItem(SOURCE_KEY) || "";
  } catch {
    return source;
  }
}

const cameFrom = visitSource();
