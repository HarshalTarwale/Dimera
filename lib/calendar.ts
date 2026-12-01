export type Placed<T> = { item: T; lane: number; lanes: number };

/**
 * Places items that overlap in time side by side. Each group of overlapping
 * items shares the column width equally, as in a calendar app.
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
    let lane = laneEnds.findIndex((end) => end <= item.start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(item.end);
    } else {
      laneEnds[lane] = item.end;
    }
    group.push({ item, lane });
    groupEnd = Math.max(groupEnd, item.end);
  }
  closeGroup();
  return placed;
}
