const ENGINE_RINGS = [
  { count: 20, radius: 44, nodeRadius: 4.1, group: 'fixed' },
  { count: 10, radius: 27, nodeRadius: 4.9, group: 'gimbal', angleOffset: 0.18 },
  { count: 3, radius: 12, nodeRadius: 5.7, group: 'core' }
];

const ringEngines = () => ENGINE_RINGS.flatMap((ring) => (
  Array.from({ length: ring.count }, (_, index) => {
    const angle = -Math.PI / 2 + (ring.angleOffset || 0) + (Math.PI * 2 * index) / ring.count;
    return {
      angle,
      group: ring.group,
      radius: ring.nodeRadius,
      cx: 60 + Math.cos(angle) * ring.radius,
      cy: 60 + Math.sin(angle) * ring.radius
    };
  })
));

export const ENGINES = ringEngines().map((engine, index) => ({ ...engine, index }));

function ramp(start, end, t) {
  const v = Math.max(0, Math.min(1, (t - start) / (end - start)));
  return v * v * (3 - 2 * v);
}

export function starshipThrust(t) {
  return ramp(0, .07, t) * (1 - .26 * ramp(.17, .29, t) - .53 * ramp(.35, .5, t)
    + .59 * ramp(.71, .93, t)) * (1 - ramp(.95, 1, t));
}

// North is up on the instrument. Ignite the leading bank first and
// transfer load to the opposite bank during the simulated braking burn.
export function enginePower(engine, telemetry) {
  const { progress, throttle, headingRadians } = telemetry;
  const alignment = Math.sin(headingRadians - engine.angle);
  const load = alignment * (1 - 2 * ramp(.66, .8, progress));
  if (engine.group === 'core') return Math.sqrt(throttle);
  const fixed = engine.group === 'fixed';
  const onset = (fixed ? .04 : .012) + (1 - alignment) * .036;
  const ignition = ramp(onset, onset + .06, progress);
  const demand = fixed ? ramp(.33, .96, throttle) : Math.sqrt(throttle);
  return ignition * demand * (.77 + .23 * load);
}
