const STORAGE = {
  settings: "mon_settings",
  sessions: "mon_sessions",
  progress: "mon_progress",
  history: "mnw_history",
  badges: "mnw_badges",
  keys: "mon_keys",
  tests: "mon_tests",
  own: "mon_own_lessons",
  games: "mon_games",
  backup: "mon_backup",
  oldSound: "soundOn",
  theme: THEME_KEY,
};

function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

function deletePracticeData() {
  try {
    for (const key of Object.values(STORAGE)) localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
