import type { GapKind } from "./process.ts";

/** Every gap has a road sign that people already know. The same drawings are used on the page and in the town. */
export const SIGNS: Record<GapKind, string> = {
  nobody: '<path d="M50 6 96 90H4Z" fill="#fff" stroke="#c4202c" stroke-width="9" stroke-linejoin="round"/><path d="M39 47c0-15 23-15 23-1 0 10-11 9-11 19" fill="none" stroke="#20242b" stroke-width="7.5" stroke-linecap="round"/><circle cx="51" cy="77" r="4.8" fill="#20242b"/>',
  "no-way": '<rect x="6" y="6" width="88" height="88" rx="9" fill="#0b57a4"/><path d="M42 84V38h16v46Z" fill="#fff"/><path d="M22 22h56v18H22Z" fill="#c4202c" stroke="#fff" stroke-width="4"/>',
  "no-limit": '<rect x="6" y="6" width="88" height="88" rx="9" fill="#0b57a4"/><path d="M37 80V22h17a17.500 17.500 0 0 1 0 35H37" fill="none" stroke="#fff" stroke-width="11.500" stroke-linejoin="round"/>',
  "no-backup": '<circle cx="50" cy="50" r="45" fill="#c4202c" stroke="#fff" stroke-width="3"/><rect x="20" y="40" width="60" height="20" rx="2" fill="#fff"/>',
  circle: '<circle cx="50" cy="50" r="45" fill="#0b57a4" stroke="#fff" stroke-width="3"/><g fill="none" stroke="#fff" stroke-width="8.500"><path d="M50 24a26 26 0 0 1 22 13"/><path d="M72.500 63A26 26 0 0 1 50 76"/><path d="M27.500 63A26 26 0 0 1 28 36"/></g><g fill="#fff"><path d="M81 24v22l-20-6Z"/><path d="M46 88 43 65l17 13Z" transform="rotate(8 50 76)"/><path d="M13 42 32 22l6 20Z"/></g>',
  self: '<circle cx="50" cy="50" r="41" fill="#fff" stroke="#c4202c" stroke-width="9"/><path d="M36 74V42a14 14 0 0 1 28 0v12" fill="none" stroke="#20242b" stroke-width="8.500"/><path d="M52 52h24L64 69Z" fill="#20242b"/><path d="M21 21 79 79" stroke="#c4202c" stroke-width="8"/>',
};
export const svg = (kind: GapKind) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="256" height="256">${SIGNS[kind]}</svg>`;
