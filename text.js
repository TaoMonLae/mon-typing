const FINGERS_EN = { P: "little", R: "ring", M: "middle", I: "index" };
const FINGERS_MON = {
  P: "ကောန်တဲ",
  R: "ကြဴတဲ",
  M: "တဲလဒေါဝ်",
  I: "တဲစၞောန်",
};
const shiftName = (name, shifted) => (shifted ? `Shift ${name}` : name);

const TEXT = {
  en: {
    course: "Course",
    lines: "Lines",
    keyboard: "Keyboard",
    right: "right",
    history: "History",
    settings: "Settings",
    done: "Done",
    started: "Started",
    restartLine: "Restart line",
    pause: "Pause",
    resume: "Type to continue",
    showKeyboard: "Show keyboard",
    hideKeyboard: "Hide keyboard",
    hands: "Hands beside the keyboard",
    shiftLetters: "Shift letters on keys",
    darkMode: "Dark mode",
    sounds: "Key sounds",
    shuffle: "Shuffle lines",
    shuffleNote:
      "Shuffle starts with your next lesson. Paragraphs and articles stay in order.",
    keepProgress: "Keep your progress",
    keepProgressNote:
      "Your progress is only in this browser. A file keeps it safe and lets you move it to another device.",
    saveToFile: "Save to a file",
    openFile: "Open a file",
    fileSaved: "Saved. Keep the file where you can find it again.",
    fileNothingNew: "Everything in this file was already here.",
    fileWrong: "This is not a Mon Typing progress file, so nothing changed.",
    fileAdded: ({ lessons: finished, results }) =>
      `Added ${finished} finished ${finished === 1 ? "lesson" : "lessons"} and ${results} ${results === 1 ? "result" : "results"}.`,
    unsavedResults: (count) => `${count} results are not in a file yet.`,
    offlineReady: "Saved on this device. It works without internet.",
    space: "Space",
    lessonDone: "Lesson complete",
    nextLesson: "Next lesson",
    tryAgain: "Try again",
    practiseMistakes: "Practise mistakes",
    missed: "The syllables you missed are marked",
    noMistakes: "No mistakes in this lesson.",
    noHistory: "Finish a lesson to see your results.",
    backToLesson: "Back to the lesson",
    byLetter: "Lessons are grouped by first letter.",
    byOrder: "Work through them in order, or open any one.",
    firstTime: "This is your first result here.",
    badges: "Badges",
    speed: "Speed, WPM",
    accuracy: "Accuracy, %",
    date: "Date",
    lesson: "Lesson",
    firstLesson: "First lesson",
    perfect: "Perfect accuracy",
    fast: "30 WPM",
    fiveSessions: "5 sessions",
    chooseLesson: (name) => `Choose a lesson. Now: ${name}`,
    linePosition: (line, count) => `Line ${line} of ${count}`,
    lineLabel: (line, done) => `Line ${line}${done ? ", done" : ""}`,
    lineCount: (count) => `${count} ${count === 1 ? "line" : "lines"}`,
    finishedIn: (count, time) => `${count} lines in ${time}.`,
    newBest: (wpm) => `New best speed. It was ${wpm} WPM.`,
    previousBest: (wpm) => `Your best speed here is ${wpm} WPM.`,
    hint: ({ finger, name, shifted }) => {
      if (finger === "TH") return "Either thumb on Space";
      const side = isLeft(finger) ? "Left" : "Right";
      const other = shifted ? ", other hand holds Shift" : "";
      return `${side} ${FINGERS_EN[finger[1]]} finger on ${name}${other}`;
    },
    wrong: ({ typed, wanted, name, shifted }) => {
      const action = shifted ? "Hold Shift, then press" : "Press";
      const purpose = wanted === name ? "" : ` for ${wanted}`;
      return `That typed ${typed}. ${action} ${name}${purpose}.`;
    },
    credits: {
      book: "From the book ဗီုဂလာန်မန်, compiled by ရာမညသဳရိန္ဓရ, collected by Mon Thit Sa",
      wiki: "From Mon Wikipedia, CC BY-SA 4.0",
      dictionary: "From Mon Wiktionary, CC BY-SA 4.0",
    },
  },
  mnw: {
    course: "ခန်လ္ၚတ်",
    keyboard: "ကဳဗုက်",
    right: "ဒး",
    history: "လၟေၚ်",
    settings: "ပလေဝ်ပလေတ်",
    done: "တုဲ",
    restartLine: "စပၞောန်တၟိ",
    pause: "ဒေါံ",
    resume: "ဆက်",
    showKeyboard: "ထ္ၜးကဳဗုက်",
    hideKeyboard: "ကၠေံကဳဗုက်",
    hands: "နဲထ္ၜးတဲ",
    shiftLetters: "ထ္ၜးအက္ခရ် Shift",
    darkMode: "ဂၠု",
    sounds: "ရမျာၚ်ကောန်ဍေၚ်",
    shuffle: "နှဴ",
    space: "ခြာ",
    lessonDone: "တုဲဒှ်အာရ",
    nextLesson: "ခန်လ္ၚတ်ဂတ",
    tryAgain: "စတၟိ",
    practiseMistakes: "ကလေၚ်တက်အက္ခရ်ဗၠေတ်",
    missed: "ဗၠေတ်ဂၠိုၚ်အိုတ်",
    noMistakes: "ပ္ဍဲကဵုခန်လ္ၚတ်ဏအ်မအက္ခရ်ဟွံဗၠေတ်ရ။",
    noHistory: "သ္ဂောံဆဵု စၟတ်မၞးဂှ် တက်ပတုဲ မွဲခန်လ္ၚတ်ညိ",
    backToLesson: "လက်ကြဴ",
    byLetter: "ခန်လ္ၚတ်တအ်ဂှ် ပကောံလဝ်နကဵုလၟေၚ်မအက္ခရ်အစရ။",
    firstTime: "ဣဏအ်ဂှ် စၟတ်မၞးကိုပ်ကၠာအိုတ်မဒှ်ရ။",
    lesson: "ခန်လ္ၚတ်",
    linePosition: (line, count) => `${line} / ${count}`,
    finishedIn: (count, time) => `${count} ပၞောန် ပ္ဍဲ ${time} မိနေတ်`,
    newBest: (wpm) => `အသိၚ်တက်လိက်တၟိ။ ကၠာတေံဂှ် ${wpm} WPM`,
    previousBest: (wpm) => `အသိၚ်တက်လိက်ပရဟ်ဣဏအ်ဂှ် ${wpm} WPM ရ။`,
    hint: ({ finger, name, shifted }) => {
      if (finger === "TH") return "ၝောံတဲ · ခြာ";
      const side = isLeft(finger) ? "ပါဲ" : "ပုၚ်";
      return `${side} · ${FINGERS_MON[finger[1]]} · ${shiftName(name, shifted)}`;
    },
    wrong: ({ wanted, name, shifted }) =>
      `တက်ပၠန် · ${shiftName(name, shifted)}${wanted === name ? "" : ` → ${wanted}`}`,
  },
};

const OLD_LEVELS = {
  beginner: "Beginner",
  words: "Words",
  intermediate: "Intermediate",
  advanced: "Advanced",
};
