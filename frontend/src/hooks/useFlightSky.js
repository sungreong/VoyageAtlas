import { useLayoutEffect, useRef } from 'react';
import { Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3 } from 'three';

// Draw behind the globe. Distances are CSS pixels from its projected limb,
// so the twilight band hugs the curved horizon on any camera or screen size.
const fragmentShader = `
  varying vec2 coord;
  uniform vec2 viewport;
  uniform vec2 center;
  uniform float radius;
  uniform float elevation;
  uniform float evening;
  uniform float space;
  uniform float drift;

  float hash(vec2 p) {
    vec3 v = fract(vec3(p.xyx) * vec3(.1031,.11369,.13787));
    v += dot(v, v.yzx + 19.19);
    return fract((v.x + v.y) * v.z);
  }
  void main() {
    vec2 px = coord * viewport;
    float height = (length(px - center) - radius) / viewport.y;
    float h = max(0., height);
    float day = smoothstep(-.09, .26, elevation);
    float twilight = smoothstep(-.24, -.025, elevation) * (1. - smoothstep(.025, .32, elevation));
    float dusk = smoothstep(-.24,.24,evening);
    float band = exp(-h * mix(6., 12., space));
    vec3 midnight = vec3(.008,.02,.065);
    vec3 zenith = mix(midnight, mix(vec3(.075,.32,.61), vec3(.012,.04,.096), space), day);
    vec3 sky = mix(zenith, mix(vec3(.026,.124,.206), vec3(.68,.86,.97), day), band);
    vec3 violet = mix(vec3(.32,.34,.59), vec3(.42,.20,.45), dusk);
    vec3 amber = mix(vec3(1.,.61,.52), vec3(1.,.38,.13), dusk);
    vec3 sunset = mix(zenith, violet, exp(-h * mix(2.2, 5., space)));
    sunset = mix(sunset, amber, exp(-h * mix(7., 12., space)));
    sky = mix(sky, sunset, twilight);
    // Stylized glow on the sunward side. Its height tracks local solar elevation.
    float sunX = mix(.76,.24,dusk) * viewport.x;
    float x = sunX - center.x;
    float altitude = radius + elevation * .9 * viewport.y;
    float sunY = center.y + sqrt(max(0., altitude * altitude - x * x));
    float d = distance(px, vec2(sunX, sunY)) / viewport.y;
    float sun = smoothstep(-.10, .0, elevation) * (1. - smoothstep(.18,.53,elevation));
    sky += vec3(1.,.61,.27) * twilight * .59 * exp(-d * 6.);
    sky += vec3(1.,.85,.61) * sun * (exp(-d*31.) + 1. - smoothstep(.021,.024,d));
    vec2 cell = (px + vec2(drift,0.)) / 11.;
    float seed = hash(floor(cell));
    vec2 jitter = vec2(hash(floor(cell)+4.),hash(floor(cell)+11.)) * .64 + .18;
    float star = (1. - smoothstep(0.,.115,length(fract(cell)-jitter))) * smoothstep(.891,1.,seed);
    sky += vec3(.81,.92,1.) * star * (1. - band) * mix(1. - smoothstep(-.21,.0,elevation),.75,space);
    sky += (hash(floor(px)) - .5) / 255.;
    gl_FragColor = vec4(sky, 1.);
  }`;

export function useFlightSky(globe, view, profile, dimensions, position, sun, enabled) {
  const sky = useRef(null);
  const visible = Boolean(view && profile);
  useLayoutEffect(() => {
    if (!visible || !globe.current) return;
    const uniforms = {
      viewport: { value: new Vector2() }, center: { value: new Vector2() },
      radius: { value: 0 }, elevation: { value: 0 }, evening: { value: 0 },
      space: { value: 0 }, drift: { value: 0 }
    };
    const mesh = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
      uniforms, fragmentShader, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec2 coord; void main(){ coord=uv; gl_Position=vec4(position.xy,1.,1.); }'
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = -1000;
    mesh.raycast = () => {};
    const up = new Vector3();
    const west = new Vector3();
    mesh.onBeforeRender = () => {
      const lit = mesh.userData.enabled && sun.lengthSq() > 0;
      uniforms.elevation.value = lit ? up.dot(sun) : .55;
      uniforms.evening.value = lit ? west.dot(sun) : 0;
    };
    sky.current = { uniforms, mesh, up, west };
    globe.current.scene().add(mesh);
    return () => {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      sky.current = null;
    };
  }, [visible, globe, sun]);

  useLayoutEffect(() => {
    if (!visible || !sky.current || !position) return;
    const { uniforms, mesh, up, west } = sky.current;
    const { width, height } = dimensions;
    const lng = position.lng * Math.PI / 180;
    up.copy(globe.current.getCoords(position.lat, position.lng)).normalize();
    west.set(-Math.cos(lng), 0, Math.sin(lng));
    mesh.userData.enabled = enabled;
    uniforms.viewport.value.set(width, height);
    uniforms.center.value.set(width / 2 + view.offset[0], height / 2 - view.offset[1]);
    uniforms.radius.value = view.limbRadius;
    uniforms.space.value = profile.space ? 1 : 0;
    uniforms.drift.value = 36 * Math.sin(lng);
  }, [dimensions, enabled, globe, position, profile, view, visible]);
}
