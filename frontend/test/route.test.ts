import { describe, expect, it } from 'vitest';
import { curve, divert, measure, trace, type Point } from '../src/lib/route';

describe('local delivery playback', () => {
  const start: Point = [17.4448,78.4659];
  const end: Point = [17.4344,78.5012];
  const next: Point = [17.392,78.4704];
  const route = measure(curve(start,end));

  it('interpolates travelled distance and stops at the correct destination', () => {
    expect(route.km).toBeGreaterThan(3);
    expect(trace(route,0).position).toEqual(start);
    expect(trace(route,route.km+5).position).toEqual(end);
    expect(measure(trace(route,1.52).passed).km).toBeCloseTo(1.52,4);
  });

  it('freezes at the van when a destination is withdrawn, then takes a new route', () => {
    const stopped = divert(route.path,1.52);
    const rerouted = divert(stopped,1.52,next);
    expect(rerouted.slice(0,stopped.length)).toEqual(stopped);
    expect(rerouted).not.toContainEqual(end);
    expect(rerouted.at(-1)).toEqual(next);
    expect(trace(measure(rerouted),1.52).position[0]).toBeCloseTo(stopped.at(-1)![0],6);
  });

  it('can start with an unassigned bundle and change before departure', () => {
    const first = divert([start],0,end);
    const second = measure(divert(first,0,next));
    expect(trace(second,0).position).toEqual(start);
    expect(trace(second,second.km).position).toEqual(next);
  });
});
