"""Compare the shipped Python examples with independent reference answers.

Only the fixed, reviewed snippets in the repository are test code here.
This script is for development and CI. It never accepts submissions or stdin.
"""

from itertools import combinations
import json
from math import prod
from pathlib import Path
import subprocess
from textwrap import indent


def slices(a):
    return [a[i:j] for i in range(len(a)) for j in range(i + 1, len(a) + 1)]


def pairs(a):
    return combinations(a, 2)


# Small fixtures let us use exhaustive solutions even for the sliding window
# and prefix sum puzzles. These should not mirror the displayed algorithms.
REFERENCE = {
    "Maximum value": max,
    "Even count": lambda a: sum(x % 2 == 0 for x in a),
    "First zero": lambda a: a.index(0) if 0 in a else -1,
    "Positive sum": lambda a: sum(max(0, x) for x in a),
    "Strict order": lambda a: int(sorted(set(a)) == a),
    "Distinct values": lambda a: len(set(a)),
    "Zero product": prod,
    "First repeat": lambda a: next((x for i, x in enumerate(a) if x in a[:i]), -1),
    "Target pair": lambda a: int(any(x + y == 10 for x, y in pairs(a))),
    "Second place": lambda a: sorted(set(a))[-2],
    "Longest run": lambda a: max((len(b) for b in slices(a) if all(b)), default=0),
    "Closest to zero": lambda a: min(a, key=lambda x: (abs(x), -x)),
    "Best subarray": lambda a: max(map(sum, slices(a))),
    "Zero-sum slice": lambda a: int(any(sum(b) == 0 for b in slices(a))),
    "Balance point": lambda a: next(
        (i for i in range(len(a)) if sum(a[:i]) == sum(a[i+1:])), -1
    ),
    "Pair count": lambda a: sum(x == y for x, y in pairs(a)),
    "One trade": lambda a: max([0] + [y - x for x, y in pairs(a)]),
    "Lower bound": lambda a: sum(x < 3 for x in a),
    "Longest unique slice": lambda a: max(
        (len(b) for b in slices(a) if len(set(b)) == len(b)), default=0
    ),
    "Inversion count": lambda a: sum(x > y for x, y in pairs(a)),
}


def check():
    source = "./packages/frontend/src/features/sprint/puzzles.ts"
    read = f"import {{puzzles}} from '{source}'; console.log(JSON.stringify(puzzles))"
    puzzles = json.loads(subprocess.check_output(
        ["node", "--input-type=module", "-e", read], cwd=Path(__file__).resolve().parents[1]
    ))
    if sorted(p["title"] for p in puzzles) != sorted(REFERENCE):
        raise ValueError("Every puzzle needs a distinct title and a reference solution")
    count = 0
    for puzzle in puzzles:
        name = puzzle["title"]
        scope = {}
        snippet = "def solve(a):\n" + indent(puzzle["code"], "    ")
        exec(compile(snippet, name, "exec"), scope)
        for a, expected, displayed in puzzle["cases"]:
            result = REFERENCE[name](a), scope["solve"](a.copy())
            if result != (expected, displayed):
                raise AssertionError(f"{name} {a} produced {result}, stored {(expected, displayed)}")
            count += 1
    print(f"Verified {count} examples across {len(puzzles)} Python snippets")


if __name__ == "__main__":
    check()
