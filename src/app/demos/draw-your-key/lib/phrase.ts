import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { blake2b } from "@noble/hashes/blake2.js";
import { ripemd160 } from "@noble/hashes/legacy.js";
import { bech32, bech32m } from "@scure/base";
import { HDKey } from "@scure/bip32";
import { entropyToMnemonic, mnemonicToSeed, mnemonicToEntropy } from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english.js";
import type { Point } from "./drawing.ts";

/** Recovery words and addresses. All real, but only for the test networks, where coins have no value. */
export const WORDS = wordlist;
const LABEL = new TextEncoder().encode("mojito-me drawn entropy v1");

/**
 * The drawing never replaces the random numbers of the device, it is stirred into them. HKDF gives a good key if at least
 * one of the two is good: a poor drawing cannot hurt, and a good drawing helps if the device is broken.
 */
export function stir(device: Uint8Array, points: Point[], size: 16 | 32 = 16): Uint8Array {
  if (device.length < 32) throw new Error("The device must give at least 32 random bytes");
  const data = new Uint8Array(device.length + 4 + points.length * 8), view = new DataView(data.buffer); data.set(device); view.setUint32(device.length, points.length);
  points.forEach((p, i) => { const at = device.length + 4 + i * 8; view.setUint16(at, Math.round(p.x) & 0xffff); view.setUint16(at + 2, Math.round(p.y) & 0xffff); view.setUint32(at + 4, Math.round(p.t) >>> 0); });
  return hkdf(sha256, data, LABEL, new TextEncoder().encode(`bip39 ${size * 8}`), size);
}
export const toWords = (entropy: Uint8Array): string[] => entropyToMnemonic(entropy, WORDS).split(" ");
/** The last word carries a small check: 4 bits for 12 words, 8 bits for 24 words. */
export function checks(words: string[]): boolean { try { mnemonicToEntropy(words.join(" "), WORDS); return true; } catch { return false; } }
/** One wrong phrase in so many still passes the check. */
export const slips = (count: number) => 2 ** (count / 3);

export type Wallet = { mintlayer: string; bitcoin: string };
/** First receiving addresses on Mintlayer testnet (m/44'/1'/0'/0/0) and Bitcoin testnet (m/84'/1'/0'/0/0). */
export const PATHS = { mintlayer: "m/44'/1'/0'/0/0", bitcoin: "m/84'/1'/0'/0/0" };
/** As in mintlayer-core: one byte for "hash of a public key", then the first 20 bytes of Blake2b-512 over the kind of key and the key. */
export function mintlayerAddress(publicKey: Uint8Array, prefix = "tmt"): string { const h = blake2b(new Uint8Array([0, ...publicKey]), { dkLen: 64 }); return bech32m.encode(prefix, bech32m.toWords(new Uint8Array([1, ...h.slice(0, 20)])), false); }
const bitcoinAddress = (publicKey: Uint8Array, prefix = "tb") => bech32.encode(prefix, [0, ...bech32.toWords(ripemd160(sha256(publicKey)))]);
export async function wallet(words: string[]): Promise<Wallet> { const root = HDKey.fromMasterSeed(await seed(words)); return { mintlayer: mintlayerAddress(root.derive(PATHS.mintlayer).publicKey!), bitcoin: bitcoinAddress(root.derive(PATHS.bitcoin).publicKey!) }; }
/** 2048 rounds of PBKDF2. The browser does it itself where it can, because that is many times faster. */
async function seed(words: string[]): Promise<Uint8Array> {
  const text = words.join(" ").normalize("NFKD"), subtle = globalThis.crypto?.subtle; if (!subtle) return mnemonicToSeed(text);
  const key = await subtle.importKey("raw", new TextEncoder().encode(text), "PBKDF2", false, ["deriveBits"]); return new Uint8Array(await subtle.deriveBits({ name: "PBKDF2", hash: "SHA-512", salt: new TextEncoder().encode("mnemonic"), iterations: 2048 }, key, 512));
}

/** Every phrase that differs in one word and passes the check. */
export function* oneWordAway(words: string[]): Generator<{ at: number; word: string; words: string[] }> {
  const numbers = words.map((w) => WORDS.indexOf(w)), bits = words.length * 11, size = (words.length / 3) * 4, sum = bits - size * 8, data = new Uint8Array(size);
  for (let at = 0; at < words.length; at++) for (let n = 0; n < WORDS.length; n++) {
    if (n === numbers[at]) continue; let left = 0, have = 0, out = 0, tail = 0;
    for (let i = 0; i < numbers.length; i++) { left = (left << 11) | (i === at ? n : numbers[i]); have += 11; while (have >= 8 && out < size) { have -= 8; data[out++] = (left >> have) & 255; left &= (1 << have) - 1; } }
    tail = left; if (sha256(data)[0] >> (8 - sum) === tail) yield { at, word: WORDS[n], words: words.map((w, i) => (i === at ? WORDS[n] : w)) };
  }
}
/** Every phrase with two words in each other's place that passes the check. */
export function* twoSwapped(words: string[]): Generator<{ at: number; and: number; words: string[] }> { for (let a = 0; a < words.length; a++) for (let b = a + 1; b < words.length; b++) { if (words[a] === words[b]) continue; const w = [...words]; [w[a], w[b]] = [w[b], w[a]]; if (checks(w)) yield { at: a, and: b, words: w }; } }
/** What the check wants to see in the last word, and what is there. Both from 0 to 15 for 12 words. */
export function lastPin(words: string[]): { wants: number; has: number } {
  const size = (words.length / 3) * 4, sum = words.length / 3, data = new Uint8Array(size); let left = 0, have = 0, out = 0;
  for (const w of words) { left = (left << 11) | WORDS.indexOf(w); have += 11; while (have >= 8 && out < size) { have -= 8; data[out++] = (left >> have) & 255; left &= (1 << have) - 1; } }
  return { wants: sha256(data)[0] >> (8 - sum), has: left };
}
export type Found = { at: number; /** Set when two words had changed places. */ and?: number; word: string; words: string[]; tried: number };
/** Finds one wrong word, or two words in each other's place, if the owner still knows an address of the wallet. `tell` reports how far it is, and can stop it. */
export async function findWrongWord(words: string[], address: string, tell: (tried: number, about: number, now: string[]) => boolean = () => true, together = 8): Promise<Found | null> {
  const list: { at: number; and?: number; words: string[] }[] = [...twoSwapped(words), ...oneWordAway(words)], subtleWorks = !!globalThis.crypto?.subtle, step = subtleWorks ? together : 1;
  for (let i = 0; i < list.length; i += step) {
    const part = list.slice(i, i + step), got = await Promise.all(part.map(async (c) => mintlayerAddress(HDKey.fromMasterSeed(await seed(c.words)).derive(PATHS.mintlayer).publicKey!))), hit = got.indexOf(address);
    if (hit >= 0) { const c = part[hit]; return { at: c.at, and: c.and, word: c.words[c.at], words: c.words, tried: i + hit + 1 }; } if (!tell(i + part.length, list.length, part[0].words)) return null;
  }
  return null;
}
/** Changes one word by chance, many times, and counts how many mistakes the check misses. */
export function trial(words: string[], times: number, dice: () => number = Math.random): number { let missed = 0; for (let k = 0; k < times; k++) { const at = Math.floor(dice() * words.length); let w = WORDS[Math.floor(dice() * WORDS.length)]; while (w === words[at]) w = WORDS[Math.floor(dice() * WORDS.length)]; if (checks(words.map((x, i) => (i === at ? w : x)))) missed++; } return missed; }
