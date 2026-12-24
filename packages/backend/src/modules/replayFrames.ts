export interface FrameSize {
  id: bigint;
  user_id: string;
  bytes: number;
}

/**
 * Input is chronological within each track. Reserve both endpoints, then bisect
 * the gaps breadth-first across both players. A stride based on average frame
 * size can drop the shorter track entirely or overshoot the byte budget.
 * Only source bytes count here, not the surrounding JSON.
 */
export function selectFrameIds(frames: FrameSize[], budget: number): bigint[] {
  if (frames.reduce((sum, f) => sum + f.bytes, 0) <= budget) return frames.map((f) => f.id);
  const tracks = new Map<string, FrameSize[]>();
  for (const frame of frames) {
    const track = tracks.get(frame.user_id) ?? [];
    track.push(frame);
    tracks.set(frame.user_id, track);
  }

  const selected = new Set<bigint>();
  function take(frame: FrameSize) {
    if (selected.has(frame.id) || frame.bytes > budget) return;
    selected.add(frame.id);
    budget -= frame.bytes;
  }

  const gaps: [FrameSize[], number, number][] = [];
  for (const track of tracks.values()) {
    take(track.at(-1)!);
    take(track[0]!);
    gaps.push([track, 0, track.length - 1]);
  }
  for (const [track, lo, hi] of gaps) {
    if (hi - lo < 2) continue;
    const mid = Math.floor((lo + hi) / 2);
    take(track[mid]!);
    gaps.push([track, lo, mid], [track, mid, hi]);
  }
  return frames.filter((f) => selected.has(f.id)).map((f) => f.id);
}
