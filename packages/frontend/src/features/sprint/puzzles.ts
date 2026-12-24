/**
 * Each example is [input, expected result, result from the displayed Python].
 * Players only choose data. No user code is executed in the browser.
 * Keep v1 order stable so a shared challenge always deals the same questions.
 */
export type Example = [number[], number, number];

export interface Puzzle {
  title: string;
  task: string;
  code: string;
  fix: string;
  cases: Example[];
}

export const puzzles: Puzzle[] = [
  {
    title: 'Maximum value',
    task: 'Return the largest element of a nonempty list.',
    code: `best = 0
for x in a:
    best = max(best, x)
return best`,
    fix: 'Zero wins against every negative number. Start with best = a[0].',
    cases: [[[-3, -1], -1, 0], [[-5], -5, 0], [[0, -2], 0, 0], [[2, 2], 2, 2], [[-1, 3], 3, 3], [[4], 4, 4]],
  },
  {
    title: 'Even count',
    task: 'Count all even integers in the list.',
    code: `count = 0
for i in range(1, len(a)):
    if a[i] % 2 == 0:
        count += 1
return count`,
    fix: 'Index zero is skipped. Loop over the elements directly with for x in a.',
    cases: [[[2, 3, 4], 2, 1], [[0, 7], 1, 0], [[3, 2], 1, 1], [[1, 1, 1], 0, 0], [[-1, 0], 1, 1], [[7], 0, 0]],
  },
  {
    title: 'First zero',
    task: 'Return the first zero’s index, or −1 if absent. Indices start at zero.',
    code: `pos = -1
for i, x in enumerate(a):
    if x == 0:
        pos = i
return pos`,
    fix: 'Later zeroes overwrite the first match. Return i immediately on a match.',
    cases: [[[0, 4, 0], 0, 2], [[1, 0, 0], 1, 2], [[0, 1], 0, 0], [[1, 2, 0], 2, 2], [[], -1, -1], [[2, 2], -1, -1]],
  },
  {
    title: 'Positive sum',
    task: 'Sum the strictly positive elements of the list.',
    code: `total = 0
for x in a:
    if x < 0:
        break
    total += x
return total`,
    fix: 'A negative value ends the entire loop. Use continue to skip just that value.',
    cases: [[[1, -1, 2], 3, 1], [[-2, 5], 5, 0], [[1, 2, -1], 3, 3], [[-3, 0], 0, 0], [[0, 2], 2, 2], [[], 0, 0]],
  },

  {
    title: 'Strict order',
    task: 'Return 1 if every element is strictly larger than its predecessor, otherwise 0.',
    code: `for x, y in zip(a, a[1:]):
    if x > y:
        return 0
return 1`,
    fix: 'Equal neighbours are not strictly increasing. Reject x >= y.',
    cases: [[[1, 2, 2], 0, 1], [[0, 0], 0, 1], [[3, 2], 0, 0], [[1, 2], 1, 1], [[3, 3, 1], 0, 0], [[1], 1, 1]],
  },
  {
    title: 'Distinct values',
    task: 'Count the number of distinct values, in any order.',
    code: `count = 0
for i, x in enumerate(a):
    if i == 0 or a[i-1] != x:
        count += 1
return count`,
    fix: 'This counts runs. Equal values can be separated. Use len(set(a)).',
    cases: [[[1, 2, 1], 2, 3], [[0, 3, 0, 3], 2, 4], [[1, 1, 2], 2, 2], [[2, 1, 1], 2, 2], [[], 0, 0], [[2, 2], 1, 1]],
  },
  {
    title: 'Zero product',
    task: 'Return the product of all elements. The empty product is 1.',
    code: `p = 1
for x in a:
    if x:
        p *= x
return p`,
    fix: 'Zero is false in Python. Multiply by every element, including zero.',
    cases: [[[0, 2], 0, 2], [[-2, 0, 1], 0, -2], [[-2, -2], 4, 4], [[1, 1], 1, 1], [[], 1, 1], [[-3], -3, -3]],
  },
  {
    title: 'First repeat',
    task: 'Return the first value encountered a second time, or −1 if none repeats.',
    code: `for x in a:
    if a.count(x) > 1:
        return x
return -1`,
    fix: 'Looking ahead picks the earliest first occurrence. Scan left to right with a set of seen values.',
    cases: [[[1, 2, 2, 1], 2, 1], [[3, 0, 0, 3], 0, 3], [[1, 2, 1], 1, 1], [[3, 3, 2], 3, 3], [[2, 1], -1, -1], [[0, 0], 0, 0]],
  },

  {
    title: 'Target pair',
    task: 'Return 1 if two different indices have values summing to 10, otherwise 0.',
    code: `seen = set()
for x in a:
    seen.add(x)
    if 10 - x in seen:
        return 1
return 0`,
    fix: 'A single 5 can pair with itself. Look for the complement before adding x.',
    cases: [[[5, 3], 0, 1], [[2, 5, 1], 0, 1], [[5, 5], 1, 1], [[3, 7], 1, 1], [[1, 2], 0, 0], [[11, -1], 1, 1]],
  },
  {
    title: 'Second place',
    task: 'Return the second-largest distinct value. There are at least two distinct values.',
    code: `b = sorted(a)
return b[-2]`,
    fix: 'The largest value may occur more than once. Sort set(a) instead.',
    cases: [[[2, 2, 1], 1, 2], [[0, -2, 0], -2, 0], [[3, 1, 2], 2, 2], [[1, 1, 3], 1, 1], [[-3, -2], -3, -3], [[1, 2, 2, 3], 2, 2]],
  },
  {
    title: 'Longest run',
    task: 'Return the longest consecutive run of ones in a list of zeroes and ones.',
    code: `run = best = 0
for x in a:
    if x == 1:
        run += 1
    else:
        best = max(best, run)
        run = 0
return best`,
    fix: 'No zero closes the last run. Return max(best, run) after the loop.',
    cases: [[[0, 1, 1], 2, 0], [[1, 0, 1, 1], 2, 1], [[1, 1, 0], 2, 2], [[0, 0], 0, 0], [[1, 0, 1], 1, 1], [[], 0, 0]],
  },
  {
    title: 'Closest to zero',
    task: 'Return the value nearest to zero. On a tie, choose the larger value.',
    code: `best = a[0]
for x in a[1:]:
    if abs(x) < abs(best):
        best = x
return best`,
    fix: 'The first tied value wins. Compare (abs(x), -x) to (abs(best), -best).',
    cases: [[[-2, 2], 2, -2], [[3, -1, 1], 1, -1], [[2, -2], 2, 2], [[-2, 2, 0], 0, 0], [[-3, -1], -1, -1], [[1], 1, 1]],
  },

  {
    title: 'Best subarray',
    task: 'Return the largest sum of a nonempty contiguous subarray.',
    code: `best = a[0]
s = 0
for x in a:
    s = max(0, s + x)
    best = max(best, s)
return best`,
    fix: 'Resetting to zero allows an empty subarray. Use s = max(x, s + x).',
    cases: [[[-2, -4, -1], -1, 0], [[-1, -3], -1, 0], [[-1, 0], 0, 0], [[-5, 2, 1], 3, 3], [[1, -3, 1], 1, 1], [[3], 3, 3]],
  },
  {
    title: 'Zero-sum slice',
    task: 'Return 1 if a nonempty contiguous slice sums to zero, otherwise 0.',
    code: `seen = set()
s = 0
for x in a:
    s += x
    if s in seen:
        return 1
    seen.add(s)
return 0`,
    fix: 'A slice starting at index zero needs the empty prefix. Initialise seen = {0}.',
    cases: [[[2, -2, 1], 1, 0], [[0, 2], 1, 0], [[1, 0], 1, 1], [[2, -1, 1], 1, 1], [[1, 2, 3], 0, 0], [[-1], 0, 0]],
  },
  {
    title: 'Balance point',
    task: 'Find the first index with equal sums strictly to its left and right. Return −1 if absent.',
    code: `left, right = 0, sum(a)
for i, x in enumerate(a):
    if left == right:
        return i
    left += x
    right -= x
return -1`,
    fix: 'The pivot is counted on the right. Subtract x before the comparison.',
    cases: [[[1, 2, 1], 1, -1], [[3], 0, -1], [[1, 0, 1], 1, 1], [[1, 2], -1, -1], [[0], 0, 0], [[2, 3, 4], -1, -1]],
  },
  {
    title: 'Pair count',
    task: 'Count pairs of indices i < j with equal values.',
    code: `seen = set()
pairs = 0
for x in a:
    if x in seen:
        pairs += 1
    seen.add(x)
return pairs`,
    fix: 'Each repeat pairs with every previous copy. Store frequencies and add the old count.',
    cases: [[[2, 2, 2], 3, 2], [[1, 0, 1, 1], 3, 2], [[1, 2, 1, 2], 2, 2], [[1, 1], 1, 1], [[3, 2], 0, 0], [[], 0, 0]],
  },

  {
    title: 'One trade',
    task: 'Maximise profit by buying once and selling on a later day. You may skip the trade.',
    code: `return max(a) - min(a)`,
    fix: 'The highest price can come before the lowest. Track the lowest price seen before each sale.',
    cases: [[[8, 1, 4], 3, 7], [[5, 4, 2], 0, 3], [[1, 4, 2], 3, 3], [[4, 4], 0, 0], [[3, 1, 5], 4, 4], [[1, 2], 1, 1]],
  },
  {
    title: 'Lower bound',
    task: 'In a sorted list, return the first index with value ≥ 3, or len(a) if none exists.',
    code: `lo, hi = 0, len(a)
while lo < hi:
    m = (lo + hi) // 2
    if a[m] <= 3:
        lo = m + 1
    else:
        hi = m
return lo`,
    fix: 'The search moves past every 3. Move lo only when a[m] < 3.',
    cases: [[[1, 3, 3], 1, 3], [[3, 5], 0, 1], [[1, 2, 4], 2, 2], [[4, 4], 0, 0], [[], 0, 0], [[1, 2], 2, 2]],
  },
  {
    title: 'Longest unique slice',
    task: 'Return the length of the longest contiguous slice containing no duplicates.',
    code: `last = {}
left = best = 0
for i, x in enumerate(a):
    if x in last:
        left = last[x] + 1
    last[x] = i
    best = max(best, i-left+1)
return best`,
    fix: 'A repeat outside the window moves its left edge backwards. Use max(left, last[x] + 1).',
    cases: [[[1, 2, 2, 1], 2, 3], [[3, 1, 1, 2, 3], 3, 4], [[1, 2, 1, 2], 2, 2], [[1, 2, 3], 3, 3], [[3, 3, 3], 1, 1], [[], 0, 0]],
  },
  {
    title: 'Inversion count',
    task: 'Count out-of-order pairs i < j with a[i] > a[j].',
    code: `count = 0
for i in range(len(a) - 1):
    if a[i] > a[i+1]:
        count += 1
return count`,
    fix: 'This sees only neighbours. Check all later indices, or count inversions during merge sort.',
    cases: [[[3, 1, 2], 2, 1], [[3, 2, 1], 3, 2], [[1, 3, 2], 1, 1], [[2, 1, 3], 1, 1], [[1, 1, 2], 0, 0], [[3, 1], 1, 1]],
  },
];
