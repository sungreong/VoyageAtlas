import { legMotion, legPosition } from '../src/utils/legMotion.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { enginePower, starshipThrust } from '../src/utils/starshipEngines.js';
import { horizonTrack, frameRoute, sideView, routeHeight, routeSampler, starshipReadout } from '../src/utils/routeMotion.js';
import { normalizeTransport, TRANSPORTS } from '../src/config/transports.js';

const event = { from_lat: 35, from_lng: 170, to_lat: 35, to_lng: -170 };

test('ground and sea stay on the surface and cross the date line', () => {
  for (const mode of ['train', 'ground', 'ship']) {
    const height = routeHeight(mode, 1800, .25);
    assert.equal(height, 0);
    const p = routeSampler(event, height)(.5);
    assert.equal(Math.abs(p.lng), 180);
    assert.ok(p.lat > 35 && p.altitude < .002);
  }
});

test('flight and starship follow arcs without diving into the globe', () => {
  for (const mode of ['plane', 'starship']) {
    const sample = routeSampler({ ...event, to_lat: -30, to_lng: 12 }, routeHeight(mode, 17900, .25));
    assert.ok(sample(0).altitude < .00001 && sample(1).altitude < .00001);
    for (let i = 1; i < 100; i++) assert.ok(sample(i / 100).altitude > 0);
  }
});

test('the recorded mode and explicit airplane override remain distinct', () => {
  assert.equal(normalizeTransport({ transport: 'train' }, 'plane'), 'train');
  assert.equal(normalizeTransport({ transport: 'train' }, 'aircraft'), 'plane');
  assert.equal(normalizeTransport({ transport: 'SpaceX' }), 'starship');
});

test('the instrument panel uses the displayed position and settles at landing', () => {
  const position = { progress: .5, lat: 34, lng: 178, heading: 90 };
  const data = starshipReadout(position, 2000);
  assert.equal(data.headingRadians, Math.PI / 2);
  assert.equal(data.currentLng, 178);
  assert.equal(data.phase, '순항');
  assert.ok(starshipReadout({ ...position, progress: 1 }, 2000).altitudeKm < .00001);
});

test('route framing adapts to short legs, portrait screens and the date line', () => {
  const nearby = { from_lat: 37.56, from_lng: 127, to_lat: 37.26, to_lng: 127 };
  const short = frameRoute(nearby, 390, 844, 50);
  const portrait = frameRoute(event, 390, 844, 50);
  const desktop = frameRoute(event, 1366, 768, 50);
  assert.ok(short.altitude < .1 && portrait.altitude > desktop.altitude);
  assert.equal(Math.abs(portrait.lng), 180);
});

test('lateral follow has a finite offset and can safely skip stationary stops', () => {
  const sample = routeSampler(event, .12);
  for (const fraction of [0, .5, 1]) {
    const view = sideView(event, sample(fraction), 844, 50);
    assert.ok(view.offset.every(Number.isFinite));
    assert.ok(view.camera.altitude > sample(fraction).altitude);
  }
  assert.equal(sideView({ ...event, to_lng: 170 }, sample(0), 844, 50), null);
});

test('directional ignition mirrors across bearings and reverses for braking', () => {
  const power = (heading, t, angle = 0) => enginePower({ group: 'gimbal', angle },
    starshipReadout({ heading, progress: t }, 1200));
  assert.ok(power(90, .05) > power(270, .05));
  assert.equal(power(270, .05), 0);
  assert.ok(power(0, .05, -Math.PI / 2) > power(180, .05, -Math.PI / 2));
  assert.ok(power(90, .92) < power(270, .92));
  assert.ok(Math.abs(power(359, .1) - power(1, .1)) < .04);
});

test('boost, coast and touchdown use a continuous bounded throttle', () => {
  assert.equal(starshipThrust(0), 0);
  assert.equal(starshipThrust(1), 0);
  assert.ok(starshipThrust(.1) > starshipThrust(.9));
  assert.ok(starshipThrust(.9) > starshipThrust(.5));
  for (let i = 1; i <= 1000; i++) {
    const power = starshipThrust(i / 1000);
    assert.ok(power >= 0 && power <= 1);
    assert.ok(Math.abs(power - starshipThrust((i - 1) / 1000)) < .03);
  }
});

test('every mode decelerates to a full stop before advancing, then restarts from rest', () => {
  for (const mode of ['plane', 'starship', 'train', 'ship', 'ground', 'hero', 'comet', 'ufo']) {
    const at = t => legMotion(t, mode).progress;
    assert.equal(at(.06), 0);
    assert.ok(at(.87) - at(.86) < at(.5) - at(.49));
    for (let i = 1; i <= 100; i++) assert.ok(at(i / 100) >= at((i - 1) / 100));
    assert.equal(at(.88), 1);
    assert.equal(at(1), 1);
    assert.equal(legMotion(.93, mode).stopped, true);
  }
});

test('arrival retains the inbound heading, including across the date line', () => {
  const sample = routeSampler(event, .14);
  const last = legPosition(sample, 1);
  assert.ok(last.backwards);
  assert.ok(Math.abs(last.heading - legPosition(sample, .99).heading) < 1);
  assert.equal(starshipReadout({ ...last, progress: 1 }, 1000).throttle, 0);
});

test('connected side views start from the preceding touchdown camera', () => {
  const next = { from_lat: event.to_lat, from_lng: event.to_lng, to_lat: 60, to_lng: -145 };
  const stop = routeSampler(event, .12)(1);
  const end = sideView(event, stop, 768, 50);
  const start = sideView(next, stop, 768, 50, 0, event, 1);
  assert.ok(Math.abs(end.camera.lat - start.camera.lat) < .001);
  assert.ok(Math.abs(end.camera.lng - start.camera.lng) < .001);
});

test('airliner tracking stays close to the surface and levels off before descending', () => {
  for (const leg of [event, { from_lat: 51, from_lng: 0, to_lat: -20, to_lng: 0 }]) {
    const sample = horizonTrack(leg, 8200, TRANSPORTS.plane.side);
    assert.equal(sample(0).altitude, 0);
    assert.equal(sample(1).altitude, 0);
    assert.equal(sample(.3).altitude, sample(.7).altitude);
    for (const progress of [0, .25, .5, .75, 1]) {
      const position = { ...sample(progress), progress };
      const view = sideView(leg, position, 768, 50, 0, null, 0, TRANSPORTS.plane.side);
      assert.ok(view.offset.every(Number.isFinite));
      assert.ok(view.camera.altitude > position.altitude && view.camera.altitude < .15);
    }
  }
});

test('each transport has a bounded lateral view and arrives at surface height', () => {
  for (const { side } of Object.values(TRANSPORTS)) {
    assert.ok(side.mobile <= side.desktop);
    const sample = horizonTrack(event, 1500, side);
    assert.equal(sample(0).altitude, 0);
    assert.equal(sample(1).altitude, 0);
    assert.ok(sample(.5).altitude < side.distance);
    const view = sideView(event, sample(.5), 844, 50, .06, null, 0, side);
    assert.ok(view.offset.every(Number.isFinite));
    assert.ok(view.camera.altitude < .2);
  }
});
