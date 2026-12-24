import type { SeedProblem } from '../kit';
import { basics1 } from './basics-1';
import { basics2 } from './basics-2';
import { basics3 } from './basics-3';
import { basics4 } from './basics-4';
import { basics5 } from './basics-5';
import { toSeed, type LibraryProblem } from './define';
import { graphs1 } from './graphs-1';
import { graphs2 } from './graphs-2';
import { graphs3 } from './graphs-3';
import { graphs4 } from './graphs-4';
import { graphs5 } from './graphs-5';
import { mixed1 } from './mixed-1';
import { mixed2 } from './mixed-2';
import { mixed3 } from './mixed-3';
import { openers } from './openers';
import { sorted1 } from './sorted-1';
import { sorted2 } from './sorted-2';
import { sorted3 } from './sorted-3';
import { sorted4 } from './sorted-4';
import { sorted5 } from './sorted-5';

const BATCHES: LibraryProblem[][] = [openers, basics1, basics2, basics3, basics4, basics5, graphs1, graphs2, graphs3, graphs4, graphs5, sorted1, sorted2, sorted3, sorted4, sorted5, mixed1, mixed2, mixed3];
/** One from each batch in turn, so neighbours in "newest first" differ in topic and level. Append new batches; order sets the dates. */
const all = Array.from({ length: Math.max(...BATCHES.map((b) => b.length)) }, (_, i) => BATCHES.flatMap((b) => b[i] ?? [])).flat();
export const libraryProblems = all;
export const library: SeedProblem[] = all.map(toSeed);
