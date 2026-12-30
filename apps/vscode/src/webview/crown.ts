/**
 * The day as a crown seen at an angle: 24 h make one turn, noon is at the back, midnight in front.
 * Geometry only, so it can be tested without a browser.
 */
export const BOX = { width: 240, height: 172 };
const CX = 120, CY = 94, FLAT = 0.56, OUTER = 106, INNER = 72, THICK = 13;
const HUMAN = 96, AGENT = 82, TALL = 36;

const spot = (radius: number, hour: number, drop = 0): [number, number] => {
  const turn = (hour / 24) * 2 * Math.PI;
  return [CX - radius * Math.sin(turn), CY + radius * FLAT * Math.cos(turn) + drop];
};
const n = (value: number) => Number(value.toFixed(2));
/** A half ellipse seen from above or below, extended by the thickness of the ruler. */
const wall = (radius: number, sweep: 0 | 1) => `M${CX - radius} ${CY}A${radius} ${n(radius * FLAT)} 0 0 ${sweep} ${CX + radius} ${CY}V${CY + THICK}A${radius} ${n(radius * FLAT)} 0 0 ${1 - sweep} ${CX - radius} ${CY + THICK}Z`;
const loop = (radius: number) => `M${CX - radius} ${CY}a${radius} ${n(radius * FLAT)} 0 1 0 ${radius * 2} 0a${radius} ${n(radius * FLAT)} 0 1 0 ${-radius * 2} 0Z`;

export const RING = { front: wall(OUTER, 0), inside: wall(INNER, 1), face: loop(OUTER) + loop(INNER), center: [CX, CY + 7] as const, drop: THICK + 6 };

export interface Line { x1: number; y1: number; x2: number; y2: number }
const upright = (radius: number, hour: number, tall: number): Line => { const [x, y] = spot(radius, hour); return { x1: n(x), y1: n(y), x2: n(x), y2: n(y - tall) }; };

/** Marks on the visible edge, longer every six hours. */
export const TICKS: Line[] = Array.from({ length: 24 }, (_, hour) => hour).filter((hour) => hour < 6 || hour > 18).map((hour) => {
  const [x, y] = spot(OUTER, hour);
  return { x1: n(x), y1: n(y + 1), x2: n(x), y2: n(y + (hour % 6 ? 5 : 9)) };
});

export interface Bar { hour: number; human_seconds: number; agent_seconds: number }
/** One block per quarter hour worked, from back to front so that the front blocks cover the others. */
export function pegs(bars: readonly Bar[]): (Line & { who: 'human' | 'agent'; hour: number })[] {
  return bars.flatMap(({ hour, human_seconds, agent_seconds }) => ([['human', human_seconds, HUMAN], ['agent', agent_seconds, AGENT]] as const)
    .filter(([, seconds]) => seconds > 0)
    .map(([who, seconds, radius]) => ({ who, hour, ...upright(radius, hour + 0.125, 3 + Math.min(1, seconds / 900) * (TALL - 3)) })))
    .sort((a, b) => a.y1 - b.y1);
}
export function hand(hour: number): Line { const [x1, y1] = spot(INNER - 6, hour), [x2, y2] = spot(OUTER + 6, hour); return { x1: n(x1), y1: n(y1), x2: n(x2), y2: n(y2) }; }
