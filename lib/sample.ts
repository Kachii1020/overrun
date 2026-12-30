import type { Section } from "./allocate";

const scripts = [
  "Good evening everyone. Last month I waited fifty minutes for a night bus that never came. The timetable said it was on time. I was not alone. Every night in this city three thousand people wait for a bus after midnight, and one bus in five never arrives. Most of them are nurses, cooks and cleaners going home from work. They cannot afford a taxi, so they stand in the rain and hope. The city already knows where every bus is. The problem is that nobody tells the people at the stop. That is the gap we want to close tonight.",
  "We spent three weeks riding the night bus and we talked to sixty two riders. Almost all of them told us the same thing. Waiting is not the worst part. Not knowing is the worst part. One nurse told us she walks home for an hour because she would rather walk than guess. We also learned that half of the riders turn off mobile data to save money, so another app was never going to help them. What they do have is a phone that can send a text message. That changed our whole design. We threw away our first prototype and started again with text messages.",
  "Let me show you how it works. Every bus stop has a four digit number printed on the pole. I send that number to our service, and here is the reply on the screen. It says the bus is twelve minutes away and the seats are nearly full. Now watch what happens when the driver reports a breakdown. The message changes, and it offers two choices. Wait for the replacement, or share a taxi with other riders at the same stop. I will choose the taxi. Three other people chose it too, so the price drops to four dollars each.",
  "So what does this cost? One text message costs less than a cent, and the location data is already public. We can run the whole city for about nine hundred dollars a month. We are asking for a pilot on two routes for ninety days. We will measure one number, how long people wait without knowing. If that number does not fall by half, you should stop funding us. The hospital has agreed to put our signs in the staff room. We are ready to start in February. Thank you, and we would love your questions.",
];

/** A made-up team whose last rehearsal ran 11:24 against a 10:00 limit. */
export const sampleSections: Section[] = [
  { id: "s1", speaker: "Mina", title: "Why night buses fail", planSec: 120, locked: false, script: scripts[0] },
  { id: "s2", speaker: "Ken", title: "What riders told us", planSec: 180, locked: false, script: scripts[1] },
  { id: "s3", speaker: "Sofia", title: "Live demo", planSec: 180, locked: true, script: scripts[2] },
  { id: "s4", speaker: "Tomas", title: "Cost and next steps", planSec: 120, locked: false, script: scripts[3] },
];
export const sampleSpent = [155, 200, 205, 124];
export const sampleTitle = "Night Bus: final pitch";
