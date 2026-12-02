import { randomInt } from "node:crypto";

/* Short public identifiers. The alphabet leaves out 0/O and 1/I so codes are easy to read aloud and type. */
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const random = (length: number) => Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

/** Player ID shown on profiles, for example "PK7M2QX9A". Uniqueness is enforced by the database. */
export const newPlayerCode = () => `P${random(8)}`;
/** Match ID that players share, for example "K7M2QX9A" (about a trillion combinations). */
export const newMatchCode = () => random(8);
export const PLAYER_CODE_PATTERN = /^P[2-9A-HJ-NP-Z]{8}$/;
export const MATCH_CODE_PATTERN = /^[2-9A-HJ-NP-Z]{8}$/;
/** Tidies what a player typed or pasted into the "join with match ID" box. */
export const normalizeMatchCode = (value: string) => value.toUpperCase().replace(/[^0-9A-Z]/g, "");
