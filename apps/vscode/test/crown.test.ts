import { describe, expect, it } from 'vitest';
import { BOX, hand, pegs, TICKS } from '../src/webview/crown.ts';

const bar = (hour: number, human_seconds: number, agent_seconds = 0) => ({ hour, human_seconds, agent_seconds });

describe('couronne', () => {
  it('draws nothing for an empty quarter hour', () => expect(pegs([bar(9, 0, 0)])).toEqual([]));
  it('puts noon at the back and midnight in front', () => {
    const [noon, midnight] = pegs([bar(23.9, 900), bar(11.9, 900)]);
    expect(noon!.hour).toBe(11.9);
    expect(midnight!.y1).toBeGreaterThan(noon!.y1);
  });
  it('moves in the direction of the day: morning on the left, evening on the right', () => {
    const [x6, x18] = [6, 18].map((hour) => pegs([bar(hour, 900)])[0]!.x1);
    expect(x6).toBeLessThan(BOX.width / 2);
    expect(x18).toBeGreaterThan(BOX.width / 2);
  });
  it('gives a proportional height, capped at a quarter hour', () => {
    const tall = (seconds: number) => { const [peg] = pegs([bar(9, seconds)]); return peg!.y1 - peg!.y2; };
    expect(tall(900)).toBeGreaterThan(tall(300));
    expect(tall(5000)).toBeCloseTo(tall(900), 1);
  });
  it('stays in the frame all day', () => {
    const lines = [...TICKS, ...Array.from({ length: 96 }, (_, index) => [...pegs([bar(index / 4, 900, 900)]), hand(index / 4)]).flat()];
    for (const { x1, x2, y1, y2 } of lines) {
      for (const x of [x1, x2]) { expect(x).toBeGreaterThan(2); expect(x).toBeLessThan(BOX.width - 2); }
      for (const y of [y1, y2]) { expect(y).toBeGreaterThan(2); expect(y).toBeLessThan(BOX.height - 2); }
    }
  });
});
