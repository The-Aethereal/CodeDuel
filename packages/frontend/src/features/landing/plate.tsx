const LETTERS = 'ABCDEFGHIKLMNOPQ';
const POINTS = Array.from({ length: 16 }, (_, i) => {
  const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
  return [500 + Math.cos(a) * 460, 500 + Math.sin(a) * 460] as const;
});
const chord = (a: number, b: number) =>
  [POINTS[a % 16]!, POINTS[b % 16]!].map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
const chords = (from: readonly number[], step: number) => from.map((i) => chord(i, i + step)).join('');

/** Circle, chords and paces, after the plates in 17th-century fencing manuals. Hidden unless a theme asks for it. */
export function Plate() {
  return (
    <svg aria-hidden className="plate" viewBox="0 0 1000 1000">
      <circle cx="500" cy="500" r="484" />
      <circle cx="500" cy="500" r="476" />
      <circle cx="500" cy="500" r="460" />
      <path d={chords([0, 4, 8, 12], 4) + chords([2, 6, 10, 14], 4) + chords([0, 2, 4, 6], 8)} />
      <path className="plate-fine" d={chords([...POINTS.keys()], 6)} />
      {POINTS.map(([x, y], i) => (
        <text key={i} x={(500 + (x - 500) * 0.955).toFixed(1)} y={(506 + (y - 500) * 0.955).toFixed(1)} textAnchor="middle">
          {LETTERS[i]}
        </text>
      ))}
    </svg>
  );
}
