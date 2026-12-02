import "server-only";
import bcrypt from "bcryptjs";

const COST = 12;
export const hashPassword = (password: string) => bcrypt.hash(password, COST);
export const verifyPassword = (password: string, hash: string) => bcrypt.compare(password, hash);
/** Compared against when the email is unknown, so a wrong email takes as long as a wrong password. */
export const DUMMY_HASH = "$2b$12$S2cTbsJyu1Onr7WdJvXT/ulF4ah2waAFQni2n5X8rJVSOV9VK/G82";
