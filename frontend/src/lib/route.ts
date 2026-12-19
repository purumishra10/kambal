export type Point = [number, number];

// An illustrative curve between known locations. No street routing or GPS.
export function curve(a: Point, b: Point): Point[] {
  const dy = b[0] - a[0], dx = b[1] - a[1];
  return Array.from({length: 61}, (_, i) => {
    if (!i) return a;
    if (i === 60) return b;
    const t = i / 60;
    const bend = .09 * Math.sin(2 * Math.PI * t) + .035 * Math.sin(4 * Math.PI * t);
    return [a[0] + dy * t - dx * bend, a[1] + dx * t + dy * bend];
  });
}

export function distance(a: Point, b: Point) {
  const rad = Math.PI / 180;
  const h = Math.sin((b[0]-a[0])*rad/2)**2 +
    Math.cos(a[0]*rad) * Math.cos(b[0]*rad) * Math.sin((b[1]-a[1])*rad/2)**2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}

export function measure(path: Point[]) {
  let km = 0;
  const marks = path.map((point,i) => {
    if (i) km += distance(path[i-1], point);
    return km;
  });
  return { path, marks, km };
}

export function trace(route: ReturnType<typeof measure>, km: number) {
  const {path, marks} = route;
  // A stopped leg is measured again after truncation. Keep its exact last
  // coordinate when interpolation changed the length by less than 1 mm.
  if (route.km - km < 1e-6) return { position: path[path.length - 1], passed: path };
  if (km <= 0) return { position: path[0], passed: [path[0]] };
  const i = marks.findIndex(d => d > km);
  if (i < 1) return { position: path[path.length - 1], passed: path };
  const a = path[i-1], b = path[i];
  const t = (km - marks[i-1]) / (marks[i] - marks[i-1]);
  const position: Point = [a[0] + t * (b[0]-a[0]), a[1] + t * (b[1]-a[1])];
  return { position, passed: [...path.slice(0,i),position] };
}

export function divert(path: Point[], km: number, destination?: Point) {
  const {passed, position} = trace(measure(path), km);
  return destination ? [...passed, ...curve(position, destination).slice(1)] : passed;
}
