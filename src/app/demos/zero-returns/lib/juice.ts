export const JUICES = [
  { name: "Orange", color: "#ff8a0f", light: "#ff8a0f" },
  { name: "Mango", color: "#ffbf1f", light: "#ffc400" },
  { name: "Green apple", color: "#79b81c", light: "#8ed61e" },
  { name: "Watermelon", color: "#fb3f52", light: "#ff3f57" },
  { name: "Beetroot", color: "#a3114f", light: "#db1f74" },
];
/** Which juice stands in slot 0 to 19. */
export const juiceAt = (slot: number) => Math.floor((slot % 20) / 4);
/** The order in which the bottles are taken, and in which the later customers look at the empty places. */
export const TAKEN = [6, 13, 1, 17, 9, 3, 15, 11, 5, 19, 8, 0, 14, 4, 10, 18, 2, 12, 7, 16];
export const MISSED = [9, 2, 14, 6, 18, 11, 4, 16, 0, 12, 7, 19, 3, 10, 15, 5];
