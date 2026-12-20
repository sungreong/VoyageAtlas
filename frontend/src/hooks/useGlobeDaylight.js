import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { MeshPhongMaterial, Quaternion, SRGBColorSpace, TextureLoader, Vector3 } from 'three';
import { travelInterval, travelInstant, formatClock } from '../utils/journeyTime.js';
import { NIGHT_MAP_URL } from '../config/globeThemes.js';
import { calculateSunPosition, solarPhase } from '../utils/globeDateTime.js';

// Only shade the surface. The atmosphere, markers, vehicles and arcs keep
// their own materials, independent of which hemisphere faces the camera.
function installDaylight(material, sun, active, flightView) {
  const original = material.onBeforeCompile;
  const key = material.customProgramCacheKey;
  const night = { value: null };
  let disposed = false;
  const texture = new TextureLoader().load(NIGHT_MAP_URL, loaded => {
    if (disposed) return;
    loaded.colorSpace = SRGBColorSpace;
    night.value = loaded;
  });
  material.customProgramCacheKey = () => 'voyage-daylight-v1';
  material.onBeforeCompile = function (shader, renderer) {
    original.call(this, shader, renderer);
    shader.uniforms.sunDirection = { value: sun };
    shader.uniforms.nightMap = night;
    shader.uniforms.solarEnabled = active;
    shader.uniforms.flightView = flightView;
    shader.vertexShader = `varying vec3 globeNormal;
      ${shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        globeNormal = mat3(modelMatrix) * normal;
      `)}`;
    shader.fragmentShader = `
      uniform vec3 sunDirection;
      uniform sampler2D nightMap;
      uniform bool solarEnabled;
      uniform bool flightView;
      varying vec3 globeNormal;
      ${shader.fragmentShader.replace('#include <opaque_fragment>', `
        #ifdef USE_MAP
        if (solarEnabled) {
          float elevation = dot(normalize(globeNormal), sunDirection);
          float daylight = smoothstep(-0.14, 0.14, elevation);
          float dusk = 1.0 - smoothstep(0.0, 0.21, abs(elevation));
          vec3 lights = texture2D(nightMap, vMapUv).rgb;
          vec3 dark = diffuseColor.rgb * vec3(0.055, 0.11, 0.23)
                    + vec3(0.002, 0.006, 0.018) + lights * vec3(1.7, 1.27, 0.79);
          vec3 bright = diffuseColor.rgb * (0.64 + 0.36 * max(elevation, 0.0))
                      + 0.18 * outgoingLight;
          vec3 west = vec3(-globeNormal.z, 0.0, globeNormal.x);
          float evening = smoothstep(-0.18, 0.18, dot(west, sunDirection));
          vec3 warm = mix(vec3(0.12, 0.047, 0.052), vec3(0.19, 0.042, 0.008), evening);
          outgoingLight = mix(dark, bright, daylight) + dusk * warm;
        }
        // At very close zoom a single map texel spans many screen pixels.
        // Fade into a geographic grid instead of amplifying compression artifacts.
        float closeView = 1.0 - smoothstep(108.0, 130.0, length(cameraPosition));
        if (!flightView && closeView > 0.0) {
          vec2 degrees = vMapUv * vec2(360.0, 180.0);
          vec2 grid = degrees * 5.0;
          vec2 edge = abs(fract(grid - 0.5) - 0.5) / max(fwidth(grid), vec2(0.00001));
          float line = 1.0 - smoothstep(0.0, 1.0, min(edge.x, edge.y));
          vec3 chart = vec3(0.003, 0.017, 0.029) + outgoingLight * vec3(0.1, 0.25, 0.33);
          outgoingLight = mix(outgoingLight, chart + vec3(0.013, 0.041, 0.046) * line, closeView);
        }
        #endif
        #include <opaque_fragment>
      `)}`;
  };
  material.needsUpdate = true;
  return () => {
    disposed = true;
    material.onBeforeCompile = original;
    material.customProgramCacheKey = key;
    material.needsUpdate = true;
    texture.dispose();
  };
}

export function useGlobeDaylight(globeRef, mode, playing, event, position, resting, horizon = false) {
  const material = useMemo(() => new MeshPhongMaterial(), []);
  // Keep the same uniforms across toggles. Three.js caches compiled programs
  // and may reuse their original uniforms without running onBeforeCompile again.
  const flightView = useRef({ value: false });
  useLayoutEffect(() => { flightView.current.value = horizon; }, [horizon]);
  const active = useRef({ value: false });
  const direction = useMemo(() => new Vector3(), []);
  const enabled = mode !== 'off';
  const interval = useMemo(() => travelInterval(event), [event]);
  const followsTrip = mode === 'recorded' || (mode === 'auto' && playing);
  const recorded = followsTrip ? interval.start ?? null : null;
  const moving = recorded !== null && playing && interval.end !== undefined;
  const instant = moving ? travelInstant(interval, position?.progress ?? 0) : recorded;
  const solar = useMemo(() => instant === null ? null : calculateSunPosition(new Date(instant)), [instant]);
  const clock = solar && playing && position && event?.timing
    ? `${solarPhase(position, solar)} · ${formatClock(instant)}` : '';

  // Follow the same progress as the vehicle, with no second animation loop.
  useLayoutEffect(() => {
    if (moving && solar && !resting) {
      direction.copy(globeRef.current.getCoords(solar.lat, solar.lng)).normalize();
    }
  }, [direction, globeRef, moving, resting, solar]);

  useEffect(() => installDaylight(material, direction, active.current, flightView.current), [direction, material]);

  useEffect(() => {
    active.current.value = enabled;
    const sun = direction;
    if (!enabled || resting || moving) return;
    let frame;
    function update() {
      const { lat, lng } = calculateSunPosition(new Date(recorded ?? Date.now()));
      const target = new Vector3().copy(globeRef.current.getCoords(lat, lng)).normalize();
      if (!sun.lengthSq() || sun.dot(target) > 0.9999 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        sun.copy(target);
        return;
      }
      const start = sun.clone();
      const rotation = new Quaternion().setFromUnitVectors(start, target);
      const step = new Quaternion();
      const begin = performance.now();
      function blend(now) {
        const t = Math.min(1, Math.max(0, (now - begin) / 450));
        sun.copy(start).applyQuaternion(step.identity().slerp(rotation, t * t * (3 - 2 * t)));
        if (t < 1) frame = requestAnimationFrame(blend);
      }
      frame = requestAnimationFrame(blend);
    }
    update();
    const timer = recorded === null ? setInterval(update, 60000) : undefined;
    return () => {
      clearInterval(timer);
      cancelAnimationFrame(frame);
    };
  }, [direction, enabled, globeRef, moving, recorded, resting]);
  return { material, clock, sun: direction };
}
