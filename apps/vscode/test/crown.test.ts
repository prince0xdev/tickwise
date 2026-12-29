import { describe, expect, it } from 'vitest';
import { BOX, hand, pegs, TICKS } from '../src/webview/crown.ts';

const bar = (hour: number, human_seconds: number, agent_seconds = 0) => ({ hour, human_seconds, agent_seconds });

describe('couronne', () => {
  it('ne dessine rien pour un quart d’heure vide', () => expect(pegs([bar(9, 0, 0)])).toEqual([]));
  it('met midi au fond et minuit devant', () => {
    const [noon, midnight] = pegs([bar(23.9, 900), bar(11.9, 900)]);
    expect(noon!.hour).toBe(11.9);
    expect(midnight!.y1).toBeGreaterThan(noon!.y1);
  });
  it('avance dans le sens de la journée : le matin à gauche, le soir à droite', () => {
    const [x6, x18] = [6, 18].map((hour) => pegs([bar(hour, 900)])[0]!.x1);
    expect(x6).toBeLessThan(BOX.width / 2);
    expect(x18).toBeGreaterThan(BOX.width / 2);
  });
  it('donne une hauteur proportionnelle, plafonnée au quart d’heure', () => {
    const tall = (seconds: number) => { const [peg] = pegs([bar(9, seconds)]); return peg!.y1 - peg!.y2; };
    expect(tall(900)).toBeGreaterThan(tall(300));
    expect(tall(5000)).toBeCloseTo(tall(900), 1);
  });
  it('reste dans le cadre toute la journée', () => {
    const lines = [...TICKS, ...Array.from({ length: 96 }, (_, index) => [...pegs([bar(index / 4, 900, 900)]), hand(index / 4)]).flat()];
    for (const { x1, x2, y1, y2 } of lines) {
      for (const x of [x1, x2]) { expect(x).toBeGreaterThan(2); expect(x).toBeLessThan(BOX.width - 2); }
      for (const y of [y1, y2]) { expect(y).toBeGreaterThan(2); expect(y).toBeLessThan(BOX.height - 2); }
    }
  });
});
