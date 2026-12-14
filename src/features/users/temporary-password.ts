import { randomInt } from "node:crypto";

// No 0/O, 1/l/I: the admin reads this out loud or writes it down.
const capitals = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const smalls = "abcdefghijkmnopqrstuvwxyz";
const digits = "23456789";
const alphabet = capitals + smalls + digits;

const pick = (from: string) => from[randomInt(from.length)];

/** Like "Kq7m-Xb4t-Wn9R": 12 characters in three groups, always with a capital, a small letter and a digit. */
export function generateTemporaryPassword(): string {
  const characters = Array.from({ length: 12 }, () => pick(alphabet));
  // Three different random places get one of each kind.
  const places: number[] = [];
  while (places.length < 3) {
    const place = randomInt(characters.length);
    if (!places.includes(place)) places.push(place);
  }
  characters[places[0]] = pick(capitals);
  characters[places[1]] = pick(smalls);
  characters[places[2]] = pick(digits);
  const text = characters.join("");
  return `${text.slice(0, 4)}-${text.slice(4, 8)}-${text.slice(8)}`;
}
