const lessonTips = [
  "Follow the highlighted keys. If you make a mistake, press the suggested key to continue. You don’t need [Backspace].",
  "Finish all five lines to see your speed and accuracy. Choose Try again or Next lesson.",
];

const TUTORIALS = [
  {
    id: "first-word",
    title: "Type your first Mon word",
    example: "မန်",
    video: "media/introduction.mp4",
    poster: "media/first-word-anonta.webp",
    captions: "media/introduction.vtt",
    steps: [
      "Open the exercise with Mon Anonta selected. Use your keyboard or tap the keys on screen.",
      "Press [R] for မ with your left index finger, then [E] for န with your left middle finger.",
      "Press [F] with your left index finger to finish မန်. It means “Mon”. Choose Type it again to practise.",
    ],
    a1: {
      video: "media/introduction-a1.mp4",
      poster: "media/first-word-a1.webp",
      steps: [
        "Open the exercise with Mon A1 selected. Use your keyboard or tap the keys on screen.",
        "Use your right index finger for all three keys. Press [M] for မ, then [N] for န.",
        "Press [J] to finish မန်. It means “Mon”. Choose Type it again to practise.",
      ],
    },
    action: "Try your first word",
    link: "index.html#demo",
  },
  {
    id: "first-lesson",
    title: "Start your first lesson",
    example: "က",
    steps: [
      "Open the first Alphabet lesson with Mon Anonta selected. If the keyboard is hidden, choose Show keyboard.",
      "Press [U] with your right index finger for က. Press [Space], then [C] for ခ.",
      ...lessonTips,
    ],
    a1: {
      steps: [
        "Open the first Alphabet lesson with Mon A1 selected. If the keyboard is hidden, choose Show keyboard.",
        "Press [K] with your right middle finger for က. Press [Space], then hold [Shift] and press [K] for ခ.",
        ...lessonTips,
      ],
    },
    action: "Open the first lesson",
    link: "practice.html#alphabet-1",
  },
  {
    id: "keyboard",
    title: "Switch keyboard layouts",
    steps: [
      "Open a lesson and find the two layout names above the keyboard.",
      "Choose Mon Anonta or Mon A1. The key for က is [U] on Mon Anonta and [K] on Mon A1.",
      "Follow the new key hints. In a lesson, switching layouts keeps your place. In the first-word exercise, it restarts the word.",
    ],
    action: "Try both layouts",
    link: "practice.html#alphabet-1",
  },
  {
    id: "own-lessons",
    title: "Make your own lesson",
    steps: [
      "Open My lessons. Under New lesson, paste a passage of Mon Unicode text. You can add a title or leave it blank.",
      "Read the preview under What learners will type. Check any marked lines or characters the tutor left out.",
      "Choose Save and start to practise now, or Save to keep the lesson in this browser.",
      "To share it, choose Copy link beside the saved lesson. Anyone with the link can read the text.",
    ],
    action: "Open My lessons",
    link: "practice.html#own",
  },
  {
    id: "progress",
    title: "Save and restore progress",
    steps: [
      "Open History. Under Keep your progress, choose Save to a file.",
      "Keep the downloaded file somewhere safe. To move to another device, transfer the file there.",
      "In History on the other device, choose Open a file and select your saved copy. The tutor combines your results and keeps your best scores.",
      "Save a new copy after you practise again. Your old file won’t update automatically.",
    ],
    action: "Open History",
    link: "practice.html#history",
  },
];
