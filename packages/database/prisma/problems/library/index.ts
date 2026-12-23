import type { SeedProblem } from '../kit';
import { toSeed, type LibraryProblem } from './define';
import { openers } from './openers';

const BATCHES: LibraryProblem[][] = [openers];
/** One from each batch in turn, so neighbours in "newest first" differ in topic and level. Append new batches; order sets the dates. */
const all = Array.from({ length: Math.max(...BATCHES.map((b) => b.length)) }, (_, i) => BATCHES.flatMap((b) => b[i] ?? [])).flat();
export const libraryProblems = all;
export const library: SeedProblem[] = all.map(toSeed);
