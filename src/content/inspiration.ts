// The words that help people get started. Edit them here; the interface picks them up.

export const SPARK_TITLE = "Need a spark?";
export const SPARK_SUBTITLE = "Tap a theme for a few questions.";

export type Theme = { title: string; questions: string[] };

/** The first theme is open by default. */
export const THEMES: Theme[] = [
  {
    title: "Start here",
    questions: [
      "How do you want to feel?",
      "What makes your life feel meaningful?",
      "What do you want more of?",
      "What do you want to let go of?",
    ],
  },
  {
    title: "Career",
    questions: [
      "What does success look like?",
      "What does your ideal Tuesday look like?",
      "What are you known for?",
    ],
  },
  {
    title: "Money",
    questions: [
      "What does wealth look like?",
      "How is your money growing?",
      "What do you love spending on?",
    ],
  },
  {
    title: "Health",
    questions: [
      "What does your healthiest self look like?",
      "How do you feel in your skin?",
      "What does well-rested feel like?",
    ],
  },
  {
    title: "Love",
    questions: [
      "What makes you feel seen and loved?",
      "When do you feel most supported?",
      "What does loving yourself look like?",
    ],
  },
  {
    title: "Family and friends",
    questions: [
      "How do you want to show up for your people?",
      "Who do you want to see more of?",
      "What traditions do you want to start or keep?",
    ],
  },
  {
    title: "Travel",
    questions: [
      "Where do you wake up?",
      "What are you tasting, seeing or hearing for the first time?",
      "Who's with you?",
    ],
  },
  {
    title: "Home",
    questions: [
      "Where do you live?",
      "How does it feel when you walk in the door?",
      "Who's around your table?",
    ],
  },
  {
    title: "Growth",
    questions: [
      "What values do you live by?",
      "What does making an impact mean to you?",
      "What would you try if nobody was watching?",
      "What would you do if money were no object?",
    ],
  },
  {
    title: "Creativity",
    questions: [
      "What lights you up?",
      "What are you creating or building?",
      "Where does your work get seen or heard?",
    ],
  },
  {
    title: "Fun",
    questions: [
      "How do you spend a free Saturday?",
      "What makes you laugh the hardest?",
      "What are you saying yes to?",
    ],
  },
];

export type Tip = { title: string; text: string };

/** No scientific or medical claims here. */
export const TIPS: Tip[] = [
  {
    title: "Dream",
    text: "Picture your life in the future, on any timeframe you like. Think big.",
  },
  {
    title: "Make",
    text: "Drop in photos and thoughts freely. Then edit, refine and make it yours.",
  },
  {
    title: "Review",
    text: "Spend a minute a day with your board. Think about what you can do to get closer to your goals.",
  },
];
