const beatLength = 0.4;
const phrases = [
  [0, 0, 4, 4, 5, 5, 4],
  [3, 3, 2, 2, 1, 1, 0],
  [4, 4, 3, 3, 2, 2, 1],
  [4, 4, 3, 3, 2, 2, 1],
  [0, 0, 4, 4, 5, 5, 4],
  [3, 3, 2, 2, 1, 1, 0],
];

let beat = 0;
export const melody = phrases.flatMap(phrase => phrase.map((pad, index) => {
  const beats = index === phrase.length - 1 ? 2 : 1;
  const note = { pad, time: beat * beatLength, beats };
  beat += beats;
  return note;
}));
export const songDuration = beat * beatLength;
