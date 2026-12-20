import { TRANSPORTS } from '../config/transports';
import { smoothRange } from './legMotion';
import { starshipThrust } from './starshipEngines';
import { buildVehicleModel } from './vehicleModels';
import * as THREE from 'three';
import { TRAVELER_ICONS } from '../assets/travelerIcons';

const getTravelerTexture = (mode, textureCache) => {
  const icon = TRAVELER_ICONS[mode] || TRAVELER_ICONS.plane;
  const cached = textureCache.current.get(mode);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = mode === 'starship' ? 512 : 256;

  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(mode === "comet" ? 0 : icon.rotation);
  ctx.translate(-canvas.width / 2, -canvas.height / 2);

  const c = canvas.width / 2;
  const glow = ctx.createRadialGradient(c, c, c / 8, c, c, c * .83);
  glow.addColorStop(0, icon.glow);
  glow.addColorStop(0.46, 'rgba(255, 255, 255, 0.12)');
  glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  textureCache.current.set(mode, texture);

  if (mode === 'comet') {
    const tail = ctx.createLinearGradient(12, 0, 146, 0);
    tail.addColorStop(0, 'rgba(255,128,29,0)');
    tail.addColorStop(1, '#ffce7c');
    ctx.fillStyle = tail;
    ctx.fill(new Path2D('M0 128 L133 100 L133 156 Z'));
    ctx.fillStyle = '#fff9dc';
    ctx.shadowBlur = 34;
    ctx.shadowColor = '#ff9231';
    ctx.beginPath();
    ctx.arc(138, 128, 30, 0, Math.PI * 2);
    ctx.fill();
    texture.needsUpdate = true;
    return texture;
  }

  if (icon.imageSrc) {
    const image = new Image();
    image.onload = () => {
      const iconScale = icon.textureScale || 0.78;
      const maxWidth = canvas.width * iconScale;
      const maxHeight = canvas.height * iconScale;
      const aspect = icon.imageAspect || (image.naturalWidth / image.naturalHeight) || 1;
      let width = maxWidth;
      let height = width / aspect;

      if (height > maxHeight) {
        height = maxHeight;
        width = height * aspect;
      }

      ctx.save();
      ctx.shadowColor = '#001323';
      ctx.shadowBlur = 16;
      ctx.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
      ctx.restore();
      texture.needsUpdate = true;
    };
    image.src = icon.imageSrc;
    return texture;
  }

  // Keep front-view icons upright and legible against both terrain and city lights.
  ctx.fillStyle = 'rgba(4, 23, 33, .90)';
  ctx.strokeStyle = icon.accent;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(128, 128, 109, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  const iconScale = icon.textureScale || 0.66;
  const offset = canvas.width * (1 - iconScale) / 2;

  ctx.save();
  ctx.translate(offset, offset);
  ctx.scale(iconScale * (canvas.width / icon.viewBox), iconScale * (canvas.height / icon.viewBox));
  if (icon.draw) {
    icon.draw(ctx);
  } else {
    const path = new Path2D(icon.path);
    ctx.shadowColor = icon.accent;
    ctx.shadowBlur = 20;
    ctx.fillStyle = icon.primary;
    ctx.fill(path);
    ctx.shadowBlur = 0;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = icon.accent;
    ctx.lineWidth = Math.max(12, icon.viewBox * 0.018);
    ctx.stroke(path);
  }
  ctx.restore();

  texture.needsUpdate = true;
  return texture;
};

const getStarshipEngineTexture = (textureCache) => {
  const cacheKey = '__starship_engine_plume_v3';
  const cached = textureCache.current.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const centerY = canvas.height / 2;

  const plume = ctx.createLinearGradient(0, centerY, canvas.width, centerY);
  plume.addColorStop(0, 'rgba(93, 227, 255, 0)');
  plume.addColorStop(0.28, 'rgba(93, 227, 255, 0.12)');
  plume.addColorStop(0.58, 'rgba(255, 206, 120, 0.34)');
  plume.addColorStop(0.84, 'rgba(255, 244, 202, 0.68)');
  plume.addColorStop(1, 'rgba(255, 255, 245, 0.8)');

  ctx.save();
  ctx.filter = 'blur(2px)';
  ctx.fillStyle = plume;
  ctx.beginPath();
  ctx.moveTo(10, centerY);
  ctx.bezierCurveTo(86, 28, 232, 44, 384, 64);
  ctx.bezierCurveTo(232, 84, 86, 100, 10, centerY);
  ctx.fill();
  ctx.restore();

  const core = ctx.createLinearGradient(52, centerY, canvas.width, centerY);
  core.addColorStop(0, 'rgba(64, 215, 255, 0)');
  core.addColorStop(0.5, 'rgba(123, 239, 255, 0.22)');
  core.addColorStop(0.8, 'rgba(255, 195, 88, 0.97)');
  core.addColorStop(1, 'rgba(255, 255, 248, 0.74)');

  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.moveTo(58, centerY);
  ctx.bezierCurveTo(134, 51, 260, 52, 384, 64);
  ctx.bezierCurveTo(260, 76, 134, 77, 58, centerY);
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  textureCache.current.set(cacheKey, texture);
  return texture;
};


// A single sprite survives the entire leg. Its size is defined in CSS pixels,
// while a sightline check still hides it when it moves behind the globe.
export function createVehicleObject(mode, cache, sideProfile) {
  const group = new THREE.Group();
  group.renderOrder = 40;
  const makeSprite = (map, order) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map, sizeAttenuation: false, transparent: true, depthTest: false, depthWrite: false, toneMapped: false
    }));
    sprite.renderOrder = order;
    sprite.frustumCulled = false;
    sprite.raycast = () => {};
    group.add(sprite);
    return sprite;
  };
  const model = mode === 'plane' || (sideProfile && mode === 'ship')
    ? buildVehicleModel(mode) : null;
  if (model) group.add(model);
  const body = model || makeSprite(getTravelerTexture(mode, cache), 30);
  let rotation = 0;
  const plume = mode === 'starship' ? makeSprite(getStarshipEngineTexture(cache), 29) : null;
  const directional = model || ['plane', 'starship', 'hero', 'comet'].includes(mode);
  const target = new THREE.Vector3();
  const origin = new THREE.Vector3();
  const sightline = new THREE.Vector3();
  const wheelClearance = new THREE.Vector3();
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  function update(globe, point, dimensions, recording, side) {
    const { lat, lng, altitude, targetLat, targetLng, targetAltitude, progress } = point;
    const camera = globe.camera();
    const lift = side && (model || plume) ? .00025 : .003;
    group.position.copy(globe.getCoords(lat, lng, altitude + lift));
    // Exclude the far side of the planet, but never cut an icon in half
    // where it touches the orbit or the surface.
    sightline.subVectors(group.position, camera.position);
    const near = Math.min(1, Math.max(0, -camera.position.dot(sightline) / sightline.lengthSq()));
    group.visible = origin.copy(camera.position).addScaledVector(sightline, near).length() >= globe.getGlobeRadius();
    if (!group.visible) return;
    const small = Math.min(dimensions.width, dimensions.height) < 550;
    const plane = mode === 'plane';
    const profile = TRANSPORTS[mode].side;
    const overview = plane ? (small ? 49 : 64) : plume ? (small ? 68 : 94) : (small ? 36 : 44);
    const pixels = (side ? (small ? profile.mobile : profile.desktop) : overview) * (recording ? .88 : 1);
    const minScale = plane && side ? .89 : .74;
    const taper = minScale + (1 - minScale) * Math.min(1, progress * 8, (1 - progress) * 8);
    const size = 2 * pixels * taper / (dimensions.height * camera.projectionMatrix.elements[5]);
    if (!model) body.scale.setScalar(size);
    if (!directional) return;
    origin.copy(group.position).project(camera);
    target.copy(globe.getCoords(targetLat, targetLng, targetAltitude + lift)).project(camera);
    const dx = (target.x - origin.x) * dimensions.width;
    const dy = (target.y - origin.y) * dimensions.height;
    const sign = point.backwards ? -1 : 1;
    if (Math.hypot(dx, dy) > .001) rotation = Math.atan2(sign * dy, sign * dx);
    const edge = Math.min(progress, 1 - progress);
    const gear = 1 - smoothRange(edge, .045, .16);
    if (plane) {
      model.userData.deployGear(side ? gear : 0);
      model.userData.trails(side ? smoothRange(edge, .08, .26) : 0);
    }
    if (side && (plume || mode === 'plane')) {
      // Project local up in the current view. The runway is perpendicular to it.
      target.copy(globe.getCoords(lat, lng, altitude + lift + .01)).project(camera);
      const up = Math.atan2((target.y - origin.y) * dimensions.height, (target.x - origin.x) * dimensions.width);
      const turn = angle => Math.atan2(Math.sin(angle), Math.cos(angle));
      const direction = Math.sin(up - rotation) < 0 ? -1 : 1;
      const level = up - direction * Math.PI / 2;
      if (plume) {
        const upright = 1 - smoothRange(edge, .012, .17);
        rotation += turn(up - rotation) * upright;
        body.center.x = .5 - upright * .42;
      } else {
        const slope = direction * turn(rotation - level);
        const flare = smoothRange(edge, 0, .014) * (1 - smoothRange(edge, .014, .075));
        const pitch = Math.max(-.23, Math.min(.32, slope)) * smoothRange(edge, .012, .095);
        rotation = level + direction * (pitch + .09 * flare);
        wheelClearance.set(Math.cos(up), Math.sin(up), 0).multiplyScalar(.108 * gear);
      }
    }
    if (model) {
      const depth = -origin.copy(group.position).applyMatrix4(camera.matrixWorldInverse).z;
      // Off-axis side views amplify depth into a vertical displacement. Keep
      // the windows and landing gear aligned with the projected fuselage.
      model.scale.set(1, 1, plane ? .012 : .065).multiplyScalar(size * depth);
      model.position.copy(wheelClearance).multiplyScalar(size * depth).applyQuaternion(camera.quaternion);
      model.quaternion.copy(camera.quaternion);
      model.rotateZ(rotation);
      if (side && Math.cos(rotation) < 0) model.scale.y *= -1;
      const bank = reduced.matches ? 0 : .10 * Math.sin(progress * Math.PI * 2);
      if (plane) model.userData.bank(side ? .09 + (.28 + bank) * (1 - gear) : Math.PI / 2);
      else model.rotateX(bank);
      return;
    }
    body.material.rotation = rotation;
    if (!plume) return;
    const power = starshipThrust(progress);
    plume.visible = power > .001;
    const pulse = reduced.matches ? 0 : .035 * Math.sin(progress * 104);
    const length = (.13 + (.65 + pulse) * power) * (side ? .14 + .86 * smoothRange(edge, 0, .12) : 1);
    plume.scale.set(size * length, size * (.32 + .58 * power), 1);
    // Sprite pivots are in texture units. Pin the bright end to the nozzle.
    plume.center.set(1 + (.425 + body.center.x - .5) / length, .5);
    plume.material.rotation = rotation;
    plume.material.opacity = Math.min(1, power * 2.8);
  }
  return {
    group, update,
    dispose() {
      group.removeFromParent();
      const materials = new Set();
      group.traverse(child => {
        if (child.isMesh) child.geometry.dispose();
        if (child.material) materials.add(child.material);
      });
      materials.forEach(material => {
        if (model) material.map?.dispose();
        material.dispose();
      });
    }
  };
}
