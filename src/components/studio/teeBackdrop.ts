// The stage and the exported PNG use the same vertical gradient.
export const teeBackdrops = {
  Light: ["#f9f9f7", "#e1e2e0"],
  Dark: ["#444951", "#262a31"],
  "Warm neutral": ["#f7efe3", "#d8c6ae"],
} as const;

export type TeeBackdrop = keyof typeof teeBackdrops;
