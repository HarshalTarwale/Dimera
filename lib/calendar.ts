export type Placed<T> = { item: T; lane: number; lanes: number };

/** Shortest block that can still show a name, in minutes (one pixel each). */
export const MIN_BLOCK = 22;

/**
 * Places items that overlap on screen side by side. Very short visits are drawn
 * taller than they last, so they are placed by the space they take up. Each
 * group of overlapping items shares the column width equally.
 */
export function layoutLanes<T extends { start: number; end: number }>(
  items: T[],
): Placed<T>[] {
  const sorted = [...items].sort((a, b) => a.start - b.start || a.end - b.end);
  const placed: Placed<T>[] = [];
  let group: { item: T; lane: number }[] = [];
  let laneEnds: number[] = [];
  let groupEnd = -1;

  const closeGroup = () => {
    for (const g of group) placed.push({ ...g, lanes: laneEnds.length });
    group = [];
    laneEnds = [];
  };

  for (const item of sorted) {
    if (group.length > 0 && item.start >= groupEnd) closeGroup();
    // The first lane whose previous item has already finished.
    const itemEnd = Math.max(item.end, item.start + MIN_BLOCK);
    let lane = laneEnds.findIndex((end) => end <= item.start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(itemEnd);
    } else {
      laneEnds[lane] = itemEnd;
    }
    group.push({ item, lane });
    groupEnd = Math.max(groupEnd, itemEnd);
  }
  closeGroup();
  return placed;
}
