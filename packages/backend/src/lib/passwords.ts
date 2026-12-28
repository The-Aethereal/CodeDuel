import bcrypt from 'bcrypt';

const COST = 11;
/**
 * The library hashes on Node's four worker threads, which also compress every response. Two at a time
 * leave the others free, so a class that signs in together waits for itself and not everyone for them.
 */
const AT_ONCE = 2;
let running = 0;
const waiting: (() => void)[] = [];

async function inTurn<T>(work: () => Promise<T>): Promise<T> {
  if (running >= AT_ONCE) await new Promise<void>((go) => waiting.push(go));
  else running++;
  try {
    return await work();
  } finally {
    const next = waiting.shift();
    if (next) next(); // takes over this place
    else running--;
  }
}

export const hashPassword = (password: string) => inTurn(() => bcrypt.hash(password, COST));
export const checkPassword = (password: string, hash: string) => inTurn(() => bcrypt.compare(password, hash));
