export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const EMPTY: Rect = { x: 0, y: 0, w: 0, h: 0 };

/** Worst aspect ratio of a row of areas laid along a side of length `side`. */
function worst(row: readonly number[], sum: number, side: number): number {
  const max = Math.max(...row);
  const min = Math.min(...row);
  const s2 = side * side;
  return Math.max((s2 * max) / (sum * sum), (sum * sum) / (s2 * min));
}

/** Squarified treemap (Bruls et al.): one rectangle per value, area proportional to it, results in input order. */
export function squarify(values: readonly number[], box: Rect): Rect[] {
  const result: Rect[] = values.map(() => EMPTY);
  const total = values.reduce((sum, v) => sum + Math.max(0, v), 0);
  if (total <= 0 || box.w <= 0 || box.h <= 0) return result;
  const scale = (box.w * box.h) / total;
  const order = values.map((_, i) => i).filter((i) => (values[i] ?? 0) > 0).sort((a, b) => (values[b] ?? 0) - (values[a] ?? 0));
  const areas = new Map(order.map((i) => [i, (values[i] ?? 0) * scale]));
  let { x, y, w, h } = box;
  let at = 0;
  while (at < order.length) {
    const side = Math.min(w, h);
    const row: number[] = [];
    let sum = 0;
    let end = at;
    while (end < order.length) {
      const area = areas.get(order[end] ?? 0) ?? 0;
      if (row.length > 0 && worst([...row, area], sum + area, side) > worst(row, sum, side)) break;
      row.push(area);
      sum += area;
      end += 1;
    }
    const thickness = side > 0 ? sum / side : 0;
    let offset = 0;
    for (let k = at; k < end; k += 1) {
      const index = order[k] ?? 0;
      const length = thickness > 0 ? (areas.get(index) ?? 0) / thickness : 0;
      result[index] = w >= h ? { x, y: y + offset, w: thickness, h: length } : { x: x + offset, y, w: length, h: thickness };
      offset += length;
    }
    if (w >= h) {
      x += thickness;
      w -= thickness;
    } else {
      y += thickness;
      h -= thickness;
    }
    at = end;
  }
  return result;
}
