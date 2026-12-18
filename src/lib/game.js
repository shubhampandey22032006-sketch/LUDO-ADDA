export const COL = ['red', 'green', 'yellow', 'blue'];
export const HEX = { red: '#d7263d', green: '#1b998b', yellow: '#f4b400', blue: '#2e5eaa' };
export const AVS = ['🦁', '🐯', '🐘', '🦚', '🌸', '🪔', '🦜', '🐍'];
export const EMO = ['👏', '😂', '🔥', '😡', '🙏', '🎉'];
export const QUICK = ['Chal bhai, jaldi kar!', 'Ab toh 6 aaya!', 'Maar diya! 💥', 'Ghar pahunch gaya 🏠', 'Good game! 🙏'];

export const HOME = 56;
export const ST = [1, 14, 27, 40];                       // track start cell per colour
export const SAFE = [1, 14, 27, 40, 9, 22, 35, 48];      // start cells and star cells

// 52 track cells, clockwise, as [row, col] on a 15x15 grid
export const T = [
  [6, 0], [6, 1], [6, 2], [6, 3], [6, 4], [6, 5], [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6], [0, 7],
  [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8], [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14], [7, 14],
  [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9], [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8], [14, 7],
  [14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6], [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0], [7, 0],
];

export const YO = { red: [0, 0], green: [0, 9], yellow: [9, 9], blue: [9, 0] }; // home yards [row, col]

export const LANE = (ci, k) => [[7, k], [k, 7], [7, 14 - k], [14 - k, 7]][ci];   // home lane cell k = 1..5

export const isLegal = (p, d) => (p < 0 ? d === 6 : p + d <= HOME);
export const slotsFor = n => (n === 2 ? [0, 2] : n === 3 ? [0, 1, 2] : [0, 1, 2, 3]);

const cellOf = (ci, p) => (p < 0 ? null : p <= 50 ? T[(ST[ci] + p) % 52] : p < HOME ? LANE(ci, p - 50) : [7, 7]);

export const centerOf = (ci, p, i) => {
  if (p < 0) {
    const [r, c] = YO[COL[ci]];
    return [c + 1.9 + (i % 2) * 2.2, r + 1.9 + (i >> 1) * 2.2];
  }
  const [r, c] = cellOf(ci, p);
  return [c + 0.5, r + 0.5];
};
