import { ENGINES, enginePower } from './starshipEngines';
import * as THREE from 'three';

const fitText = (ctx, text, maxWidth) => {
  const value = String(text || '');
  if (ctx.measureText(value).width <= maxWidth) return value;

  let low = 0;
  let high = value.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (ctx.measureText(`${value.slice(0, mid)}...`).width <= maxWidth) low = mid;
    else high = mid - 1;
  }

  return `${value.slice(0, Math.max(1, low))}...`;
};

const roundRect = (ctx, x, y, width, height, radius) => {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
};

const clamp01 = (value) => Math.max(0, Math.min(1, value || 0));

const getAveragePower = (group, telemetry) => {
  const groupEngines = ENGINES.filter(engine => engine.group === group);
  return groupEngines.reduce((total, engine) => total + enginePower(engine, telemetry), 0) / groupEngines.length;
};

export const createScreenHudSprite = (width, height) => {
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false
  }));
  sprite.frustumCulled = false;
  sprite.renderOrder = 999;
  sprite.userData = {
    canvas,
    ctx: canvas.getContext('2d'),
    height,
    pixelRatio,
    texture,
    width
  };

  return sprite;
};

export const disposeScreenHudSprite = (sprite) => {
  if (!sprite) return;
  sprite.parent?.remove(sprite);
  sprite.material?.map?.dispose();
  sprite.material?.dispose();
};

export const positionScreenHudSprite = (sprite, camera, dimensions, anchor, pixelHeight) => {
  if (!sprite || !camera || !dimensions.width || !dimensions.height) return;

  const distance = 72;
  const direction = new THREE.Vector3();
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).normalize();
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion).normalize();
  camera.getWorldDirection(direction);

  const fov = THREE.MathUtils.degToRad(camera.fov || 45);
  const viewHeight = 2 * Math.tan(fov / 2) * distance;
  const viewWidth = viewHeight * (dimensions.width / dimensions.height);
  const worldHeight = viewHeight * (pixelHeight / dimensions.height);
  const aspect = sprite.userData.width / sprite.userData.height;
  const pixelWidth = aspect * pixelHeight;
  const safeMargin = Math.max(16, Number(anchor.margin ?? 28));
  const clampedCenterX = Math.max(
    safeMargin + pixelWidth / 2,
    Math.min(dimensions.width - safeMargin - pixelWidth / 2, (anchor.x ?? 0.5) * dimensions.width)
  );
  const clampedCenterY = Math.max(
    safeMargin + pixelHeight / 2,
    Math.min(dimensions.height - safeMargin - pixelHeight / 2, (anchor.y ?? 0.5) * dimensions.height)
  );
  const x = (clampedCenterX / dimensions.width - 0.5) * viewWidth;
  const y = (0.5 - clampedCenterY / dimensions.height) * viewHeight;

  sprite.position.copy(camera.position)
    .add(direction.multiplyScalar(distance))
    .add(right.multiplyScalar(x))
    .add(up.multiplyScalar(y));
  sprite.quaternion.copy(camera.quaternion);
  sprite.scale.set(aspect * worldHeight, worldHeight, 1);
};

export const drawRouteHud = (sprite, route) => {
  const { canvas, ctx, pixelRatio, texture, width, height } = sprite.userData;
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, 'rgba(4, 24, 34, 0.92)');
  gradient.addColorStop(1, 'rgba(3, 12, 20, 0.9)');

  ctx.shadowColor = 'rgba(74, 239, 255, 0.36)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = gradient;
  ctx.strokeStyle = 'rgba(74, 239, 255, 0.72)';
  ctx.lineWidth = 2;
  roundRect(ctx, 2, 2, width - 4, height - 4, 14);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.font = '900 29px "Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#4af5ff';
  ctx.fillText(fitText(ctx, `${route.fromName || '-'} → ${route.toName || '-'}`, width - 54), width / 2, 38);

  ctx.font = '700 15px "Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  ctx.fillStyle = 'rgba(230, 244, 241, 0.84)';
  ctx.fillText(fitText(ctx, [route.dateLabel, route.transportLabel].filter(Boolean).join(' / '), width - 72), width / 2, 66);

  texture.needsUpdate = true;
};

export const drawStarshipHud = (sprite, telemetry) => {
  const { canvas, ctx, pixelRatio, texture, width, height } = sprite.userData;
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, 'rgba(2, 4, 6, 0.94)');
  bg.addColorStop(1, 'rgba(8, 15, 18, 0.82)');
  ctx.fillStyle = bg;
  ctx.strokeStyle = 'rgba(246, 250, 244, 0.16)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, 1, 1, width - 2, height - 2, 10);
  ctx.fill();
  ctx.stroke();

  const centerX = 72;
  const centerY = height / 2;
  ctx.save();
  ctx.translate(centerX - 60, centerY - 60);
  ctx.strokeStyle = 'rgba(245, 248, 241, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(60, 60, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([3, 5]);
  ctx.strokeStyle = 'rgba(158, 207, 198, 0.18)';
  ctx.beginPath();
  ctx.arc(60, 60, 31, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  const heading = telemetry.headingRadians || 0;
  ctx.strokeStyle = 'rgba(158, 207, 198, 0.46)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(60, 60);
  ctx.lineTo(60 + Math.sin(heading) * 42, 60 - Math.cos(heading) * 42);
  ctx.stroke();

  ENGINES.forEach((engine) => {
    const power = enginePower(engine, telemetry);
    ctx.globalAlpha = .16 + power * .84;
    ctx.fillStyle = "#fffce5";
    ctx.strokeStyle = power > 0.54 ? 'rgba(255, 238, 199, 0.98)' : 'rgba(255, 226, 168, 0.72)';
    ctx.lineWidth = power > 0.54 ? 2.7 : 2.2;
    ctx.shadowColor = power > 0.54 ? 'rgba(255, 226, 168, 0.9)' : 'rgba(255, 226, 168, 0.32)';
    ctx.shadowBlur = power > 0.54 ? 10 : 4;
    ctx.beginPath();
    ctx.arc(engine.cx, engine.cy, engine.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.globalAlpha = 1;
  });
  ctx.restore();
  ctx.shadowBlur = 0;

  const metricX = 160;
  ctx.font = '900 18px "Orbitron", "Malgun Gothic", sans-serif';
  ctx.fillStyle = 'rgba(244, 247, 240, 0.9)';
  ctx.fillText('SPEED', metricX, 42);
  ctx.fillText('ALTITUDE', metricX, 82);

  ctx.font = '950 30px "Orbitron", "Malgun Gothic", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f7f8f1';
  ctx.fillText(Math.round(telemetry.speedKmh || 0).toLocaleString(), width - 62, 43);
  ctx.fillText(String(Math.round(telemetry.altitudeKm || 0)).padStart(2, '0'), width - 62, 83);

  ctx.font = '900 13px "Orbitron", "Malgun Gothic", sans-serif';
  ctx.fillStyle = 'rgba(244, 247, 240, 0.72)';
  ctx.fillText('KM/H', width - 16, 42);
  ctx.fillText('KM', width - 16, 82);
  ctx.textAlign = 'left';

  const drawFuel = (label, value, y, colorA, colorB) => {
    ctx.font = '900 16px "Orbitron", "Malgun Gothic", sans-serif';
    ctx.fillStyle = 'rgba(244, 247, 240, 0.9)';
    ctx.fillText(label, metricX, y + 4);
    ctx.fillStyle = 'rgba(244, 247, 240, 0.12)';
    roundRect(ctx, metricX + 54, y - 7, width - metricX - 74, 10, 6);
    ctx.fill();
    const bar = ctx.createLinearGradient(metricX + 54, y, width - 20, y);
    bar.addColorStop(0, colorA);
    bar.addColorStop(1, colorB);
    ctx.fillStyle = bar;
    roundRect(ctx, metricX + 54, y - 7, (width - metricX - 74) * clamp01(value), 10, 6);
    ctx.fill();
  };

  drawFuel('LOX', telemetry.lox, 118, '#f7f8f1', '#ffe2a8');
  drawFuel('CH4', telemetry.ch4, 148, '#dcecb8', '#9ecfc6');

  const powers = [
    ['FIXED', getAveragePower('fixed', telemetry), '#ffe2a8'],
    ['GIMBAL', getAveragePower('gimbal', telemetry), '#9ecfc6'],
    ['CORE', getAveragePower('core', telemetry), '#f7f8f1']
  ];
  powers.forEach(([label, value, color], index) => {
    const y = 178 + index * 13;
    ctx.font = '900 9px "Orbitron", "Malgun Gothic", sans-serif';
    ctx.fillStyle = 'rgba(244, 247, 240, 0.64)';
    ctx.fillText(label, metricX, y);
    ctx.fillStyle = 'rgba(244, 247, 240, 0.12)';
    ctx.fillRect(metricX + 58, y - 5, 120, 3);
    ctx.fillStyle = color;
    ctx.fillRect(metricX + 58, y - 5, 120 * clamp01(value), 3);
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(value * 100)}%`, width - 20, y);
    ctx.textAlign = 'left';
  });

  texture.needsUpdate = true;
};
