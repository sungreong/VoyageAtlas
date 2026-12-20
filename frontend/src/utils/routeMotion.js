import { smoothRange } from './legMotion.js';
import { starshipThrust } from './starshipEngines.js';
import { CubicBezierCurve3, Vector3 } from 'three';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export const createGreatCircleInterpolator = (lat1, lng1, lat2, lng2) => {
  const phi1 = lat1 * DEG_TO_RAD;
  const lambda1 = lng1 * DEG_TO_RAD;
  const phi2 = lat2 * DEG_TO_RAD;
  const lambda2 = lng2 * DEG_TO_RAD;
  const sinPhiDelta = Math.sin((phi2 - phi1) / 2);
  const sinLambdaDelta = Math.sin((lambda2 - lambda1) / 2);
  const d = 2 * Math.asin(Math.min(1, Math.sqrt(
    sinPhiDelta * sinPhiDelta +
    Math.cos(phi1) * Math.cos(phi2) * sinLambdaDelta * sinLambdaDelta
  )));
  const sinD = Math.sin(d);

  if (d === 0 || sinD === 0) {
    return () => ({ lat: lat1, lng: lng1 });
  }

  const cosPhi1 = Math.cos(phi1);
  const cosPhi2 = Math.cos(phi2);
  const sinPhi1 = Math.sin(phi1);
  const sinPhi2 = Math.sin(phi2);
  const cosLambda1 = Math.cos(lambda1);
  const sinLambda1 = Math.sin(lambda1);
  const cosLambda2 = Math.cos(lambda2);
  const sinLambda2 = Math.sin(lambda2);

  return (t) => {
    const a = Math.sin((1 - t) * d) / sinD;
    const b = Math.sin(t * d) / sinD;

    const x = a * cosPhi1 * cosLambda1 + b * cosPhi2 * cosLambda2;
    const y = a * cosPhi1 * sinLambda1 + b * cosPhi2 * sinLambda2;
    const z = a * sinPhi1 + b * sinPhi2;

    return {
      lat: Math.atan2(z, Math.sqrt(x * x + y * y)) * RAD_TO_DEG,
      lng: Math.atan2(y, x) * RAD_TO_DEG
    };
  };
};


export function routeHeight(mode, distanceKm, nominal) {
  if (['ship', 'train', 'ground'].includes(mode) || !distanceKm) return 0;
  const angle = Math.min(Math.PI, distanceKm / 6371);
  // The two raised controls must clear the sphere even on intercontinental routes.
  const clearance = (1 - 0.25 * Math.cos(angle / 2)) / (0.75 * Math.cos(angle / 4)) - 1;
  return Math.max(0, clearance / 1.5) + nominal * Math.min(1, distanceKm / 4200);
}

function unitPoint({ lat, lng }, height) {
  return new Vector3().setFromSphericalCoords(1 + height, (90 - lat) * DEG_TO_RAD, lng * DEG_TO_RAD);
}

// three-globe uses a cubic with controls at 1/4 and 3/4 of the great circle.
// Sample that same curve at uniform arc length so the vehicle stays on the line.
export function routeSampler(event, height) {
  const point = createGreatCircleInterpolator(+event.from_lat, +event.from_lng, +event.to_lat, +event.to_lng);
  if (!height) return t => ({ ...point(t), altitude: 0.001 });
  const curve = new CubicBezierCurve3(unitPoint(point(0), 0), unitPoint(point(0.25), height * 1.5),
    unitPoint(point(0.75), height * 1.5), unitPoint(point(1), 0));
  return t => {
    const v = curve.getPointAt(t);
    return {
      lat: Math.atan2(v.y, Math.hypot(v.x, v.z)) * RAD_TO_DEG,
      lng: Math.atan2(v.x, v.z) * RAD_TO_DEG,
      altitude: Math.max(0, v.length() - 1)
    };
  };
}

// Close tracking follows the surface at cruising height rather than the
// exaggerated arc used to separate routes in the world overview.
export function horizonTrack(event, distance, profile) {
  const location = createGreatCircleInterpolator(+event.from_lat, +event.from_lng, +event.to_lat, +event.to_lng);
  const height = profile.height * Math.min(1, Math.sqrt(distance / 320));
  return t => ({ ...location(t), altitude: height * smoothRange(Math.min(t, 1 - t), 0, profile.space ? .21 : .24) });
}

export function starshipReadout(position, distance) {
  const { progress: t, lat, lng, heading } = position;
  const lift = Math.sin(t * Math.PI);
  const throttle = starshipThrust(t);
  return {
    progress: t, currentLat: lat, currentLng: lng, headingRadians: heading * DEG_TO_RAD,
    phase: t === 1 ? '착륙 완료' : t === 0 ? '출발 준비' : t < .22 ? '터보 발사' : t < .42 ? '상승' : t < .72 ? '순항' : t < .94 ? '재진입' : '착륙',
    throttle, altitudeKm: lift * Math.min(105, distance * .085),
    speedKmh: lift * Math.min(7600, distance * 6),
    lox: 1 - t * .76, ch4: 1 - t * .64
  };
}


export function frameRoute(event, width, height, fov, arcHeight = 0) {
  if (!event || !width || !height) return null;
  const coords = [event.from_lat, event.from_lng, event.to_lat, event.to_lng].map(Number);
  if (!coords.every(Number.isFinite)) return null;
  const center = createGreatCircleInterpolator(...coords)(.5);
  const start = unitPoint({ lat: coords[0], lng: coords[1] }, 0);
  const axis = unitPoint(center, 0);
  const east = new Vector3(axis.z, 0, -axis.x).normalize();
  const north = axis.clone().cross(east);
  const focal = height / (2 * Math.tan(fov * DEG_TO_RAD / 2));
  // Reserve room for labels, the bottom controls and the side toolbar.
  const roomX = Math.max(56, width * .5 - (width < 720 ? 84 : 142));
  const roomY = Math.max(42, height * .5 - (height < 541 ? 110 : 222));
  const spread = focal * Math.max(Math.abs(start.dot(east)) / roomX, Math.abs(start.dot(north)) / roomY);
  const horizon = 1 / Math.max(.24, axis.dot(start)) - 1;
  const altitude = Math.min(10, Math.max(.05, horizon, spread + arcHeight * 1.16));
  return { ...center, altitude };
}



// Move the viewpoint toward the normal of the route plane. Offset the globe's
// projection to keep the vehicle in frame without altering the Three.js camera.
export function sideView(event, point, height, fov, pullback = 0, previous = null, blend = 0, profile = null) {
  const start = unitPoint({ lat: +event.from_lat, lng: +event.from_lng }, 0);
  const end = unitPoint({ lat: +event.to_lat, lng: +event.to_lng }, 0);
  const normal = start.clone().cross(end);
  if (normal.lengthSq() < 1e-10) return null;
  normal.normalize();
  if (normal.y > 0) normal.negate();
  const radial = unitPoint(point, 0);
  if (previous && blend > 0) {
    const prev = unitPoint({ lat: +previous.from_lat, lng: +previous.from_lng }, 0)
      .cross(unitPoint({ lat: +event.from_lat, lng: +event.from_lng }, 0));
    if (prev.lengthSq() > 1e-10) {
      prev.normalize();
      if (prev.y > 0) prev.negate();
      const angle = Math.atan2(normal.clone().cross(prev).dot(radial), normal.dot(prev));
      normal.applyAxisAngle(radial, angle * blend);
    }
  }
  if (profile) {
    // Keep the horizon below the aircraft even on north-south routes.
    const south = new Vector3(0, -1, 0).projectOnPlane(radial);
    if (south.lengthSq() > 1e-8) normal.lerp(south.normalize(), .68).normalize();
  }
  const radius = profile ? 1 + profile.distance + pullback * .24 : 1.44 + pullback + point.altitude * 1.85;
  const tilt = Math.acos(1 / radius) * (profile ? .96 : .9);
  const eye = radial.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(normal, Math.sin(tilt)).normalize();
  const right = new Vector3(eye.z, 0, -eye.x).normalize();
  const up = eye.clone().cross(right);
  const vehicle = radial.multiplyScalar(1 + point.altitude);
  const focal = height / (2 * Math.tan(fov * DEG_TO_RAD / 2));
  const scale = focal / (radius - vehicle.dot(eye));
  // Drift across the center during cruise and settle back over the stop.
  const travel = profile ? Math.sign(start.dot(right) - end.dot(right))
    * Math.sin(2 * Math.PI * (point.progress ?? .5)) * Math.min(34, height * .04) : 0;
  return {
    camera: {
      lat: Math.asin(eye.y) * RAD_TO_DEG,
      lng: Math.atan2(eye.x, eye.z) * RAD_TO_DEG,
      altitude: radius - 1
    },
    limbRadius: focal / Math.sqrt(radius * radius - 1),
    offset: [travel - vehicle.dot(right) * scale, vehicle.dot(up) * scale - height * .055]
  };
}
