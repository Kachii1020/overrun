import type { Judgement } from "./shorten";

const part = (worths: string, leans: string, shorts: Record<number, string>): Judgement[] => {
  const leansOn = leans.split(" ").map(Number);
  return worths.split(" ").map((w, i) => ({ worth: Number(w), short: shorts[i] ?? "", leansOn: leansOn[i] }));
};

/** What gemini-3.5-flash-lite answered for the sample scripts on 30 December 2026, for when Gemini is too busy. */
export const sampleJudged = [
  part(
    "2 5 4 3 3 3 3 3 4 4 8 9 7 3 3 6 6 5 6 5 8 7 6 3 6 5 7 6 10 8 10",
    "-1 -1 1 -1 3 3 3 -1 7 -1 -1 10 11 -1 13 13 -1 16 16 -1 -1 20 20 22 -1 24 -1 -1 27 28 -1",
    {
      2: "It was raining and the timetable on the wall said the bus was on time.",
      5: "There was a cook who wanted his bed.",
      6: "There was a student with a suitcase.",
      14: "You wait ten minutes.",
      18: "They cannot afford a taxi, so they stand in the rain.",
      21: "Each one has a tracker on the roof.",
      22: "The control room has a map with a dot for every bus.",
      23: "We have seen it.",
      28: "What is the smallest thing we could build that would tell one tired person the truth about their bus?",
      30: "Ken will tell you what we learned.",
    },
  ),
  part(
    "8 7 4 5 3 9 5 6 4 9 7 7 8 4 7 8 6 4 4 7 7 6 8 9 8 8 6 7 5 9 8 5 4 10",
    "-1 -1 1 1 3 4 5 6 7 8 9 10 9 12 9 -1 15 16 17 18 19 20 21 22 23 24 25 24 27 28 29 30 31 -1",
    {
      3: "We talked to sixty two riders.",
      10: "If you know the bus is forty minutes away, you can go back inside.",
      11: "If you do not know, you cannot leave the stop.",
      17: "It had a map and we were very proud of it.",
      20: "Many of them have a cracked screen or an old phone.",
      25: "We threw away the prototype and we started again with text messages.",
      28: "We had been designing for people like us.",
      30: "If it works for her, it works for everybody.",
      32: "When we argue about a feature, somebody points at the wall.",
    },
  ),
  part(
    "3 4 8 5 6 8 4 6 9 2 5 7 8 7 3 4 9 9 7 8 6 7 9 8 7 7 8 5 6 10",
    "-1 -1 -1 2 2 4 5 5 7 -1 8 -1 -1 12 -1 13 15 16 17 17 19 20 21 22 23 -1 -1 -1 27 -1",
    {
      1: "Let me show you how it works, and I am going to do this live.",
      18: "Reply one to wait for the replacement.",
      20: "I will choose the taxi.",
    },
  ),
  part(
    "3 5 4 8 6 10 5 10 7 8 8 9 6 6 5 10 4 3 8 6 5 6 10",
    "-1 -1 1 1 1 1 5 -1 7 7 9 10 -1 -1 -1 -1 -1 16 15 -1 -1 20 -1",
    {
      0: "Thank you.",
      1: "What does this cost?",
      6: "For comparison, that is less than the city spends on printing paper timetables.",
      11: "If it does not fall by half, you should stop funding us.",
      13: "The hospital has agreed to put our signs in the staff room.",
      17: "That will take years.",
    },
  ),
];
