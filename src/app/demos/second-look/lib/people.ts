import { readCv } from "./cv.ts";
import type { Applicant } from "./screen.ts";

export const ROLE = "Mobile developer";
/** The sample is fixed in time, so "present" always means the same month. */
export const NOW = new Date("2026-12-23T00:00:00Z");

const CVS = [
  `Priya Raman
Dubai, UAE
Mobile Developer, Harbour Pay, 03/2022 to present
Built the customer app in React Native and TypeScript
Released 14 versions on the App Store and Google Play
Junior Developer, Kite Labs, 01/2020 to 02/2022
Built web pages in React
Skills: React Native, TypeScript, Redux, Jest`,
  `Omar Farouk
Sharjah, UAE
React Native Developer, Delta Grocery, 06/2022 to present
Delivery app for drivers, on Google Play since 2023
Moved the code from JavaScript to TypeScript
Skills: React Native, TypeScript, Firebase`,
  `Arjun Nair
Dubai, UAE
Mobile Developer, Clinic One, 02/2024 to present
Built the patient app in React Native with TypeScript
Published on the App Store and Google Play, 40,000 users
Skills: React Native, TypeScript, Node.js`,
  `Mariam Saleh
Abu Dhabi, UAE
Mobile Developer, Souq Rides, 05/2022 to present
Built the rider app with Expo and TypeScript
Published on Google Play and the App Store
Skills: Expo, TypeScript, GraphQL`,
  `Lena Hoffmann
Berlin, Germany
Senior App Developer, Nordlicht, 04/2019 to present
Leads a React Native team of four, all code in TypeScript
Two apps on the App Store, one featured by Apple
Skills: React Native, TypeScript, Swift`,
  `Daniel Okoro
Dubai, UAE
Web Developer, Bright Media, 01/2021 to present
Built online shops in React and Next.js
Skills: React, Next.js, React Native, TypeScript`,
  `Sara Haddad
Dubai, UAE
Frontend Developer, Falcon Air, 08/2022 to present
Built the crew app in React Native
Internal release to 1,200 staff phones
Skills: React Native, JavaScript, TS, Figma`,
  `Yusuf Demir
Istanbul, Turkey, ready to relocate
Mobile Developer, Marmara Bank, 09/2023 to present
React Native banking app with biometric sign in
Released on Google Play and the App Store
Skills: React Native, JavaScript, Kotlin`,
  `Grace Lim
Abu Dhabi, UAE
App Developer, Coral Health, 10/2021 to present
React Native app for nurses, written in TypeScript
Skills: React Native, TypeScript, SQLite`,
  `Tomas Novak
Dubai, UAE
PHP Developer, Old Town Hotels, 01/2018 to present
Keeps the booking website running
Skills: PHP, Laravel, MySQL`,
];

export const addPerson = (id: string, text: string): Applicant => {
  const cv = readCv(text, NOW);
  return { id, name: cv.lines[0]?.text.slice(0, 40) ?? "No name", cv };
};
export const PEOPLE: Applicant[] = CVS.map((t, i) => addPerson(`p${i + 1}`, t));
