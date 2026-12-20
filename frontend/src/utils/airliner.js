import * as THREE from 'three';

// One unit is the full length, nose along +X. Paint the cabin once per model
// so the windows and door outlines cost no extra draws during playback.
function cabinLivery() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f7fbff';
  ctx.fillRect(0, 0, 1024, 128);
  ctx.fillStyle = '#b3c6d6';
  ctx.fillRect(0, 92, 1024, 36);
  ctx.fillStyle = '#176073';
  ctx.fill(new Path2D('M0 0 H135 Q168 77 428 79 L860 79 Q544 104 207 83 L0 43Z'));
  ctx.fillStyle = '#51dec8';
  ctx.fill(new Path2D('M105 0 H146 Q200 68 366 75 Q179 71 105 0Z'));
  ctx.fillStyle = '#112a40';
  for (let x = 211; x <= 872; x += 16) {
    if ([333, 677, 880].some(d => Math.abs(x - d) < 22)) continue;
    ctx.beginPath();
    ctx.roundRect(x, 48, 8, 13, 3);
    ctx.fill();
  }
  ctx.strokeStyle = '#667e91';
  ctx.lineWidth = 2;
  for (const x of [180, 333, 677, 880]) {
    ctx.beginPath();
    ctx.roundRect(x - 10, 35, 20, 50, 5);
    ctx.stroke();
    ctx.fillRect(x - 4, 47, 8, 9);
  }
  ctx.fill(new Path2D('M927 37 L941 35 L941 52 L927 49 Z M944 35 L958 36 L965 51 L944 52 Z M961 36 L978 38 L990 48 L968 51Z'));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function buildAirliner() {
  const jet = new THREE.Group();
  jet.renderOrder = 41;
  const paint = (color, options = {}) => new THREE.MeshBasicMaterial({
    color, transparent: true, depthWrite: false, depthTest: false,
    toneMapped: false, side: THREE.DoubleSide, ...options
  });
  const silver = paint(0xc9d7e0);
  const shadow = paint(0x60798d);
  const rubber = paint(0x102134);
  const fin = paint(0x126477);
  const mint = paint(0x65f1d2);
  const white = paint(0xf6fcff);
  function add(geometry, material, parent = jet) {
    const part = new THREE.Mesh(geometry, material);
    part.renderOrder = 42 + jet.children.length + (parent === jet ? 0 : parent.children.length);
    part.raycast = () => {};
    parent.add(part);
    return part;
  }
  // Each station gives the longitudinal position, vertical center and radius.
  // Bake a soft sky reflection into the skin to keep the silhouette clear at night.
  function shell(stations, map = null) {
    const vertices = [], colors = [], uv = [], indices = [];
    const n = 24;
    const shade = new THREE.Color();
    stations.forEach(([x, y, radius, tint = 0xffffff], i) => {
      for (let j = 0; j <= n; j++) {
        const angle = j * 2 * Math.PI / n;
        const h = Math.cos(angle);
        const py = y + radius * h;
        vertices.push(x, py, radius * Math.sin(angle));
        uv.push(.5 + x, .5 + py / .125);
        shade.setHex(tint).multiplyScalar(.62 + .36 * h + .22 * Math.exp(-((h - .48) ** 2) * 24));
        colors.push(shade.r, shade.g, shade.b);
        const k = i * (n + 1) + j;
        if (i && j) indices.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1);
      }
    });
    const geometry = new THREE.BufferGeometry();
    for (const [name, data, count] of [['position', vertices, 3], ['color', colors, 3], ['uv', uv, 2]]) {
      geometry.setAttribute(name, new THREE.Float32BufferAttribute(data, count));
    }
    geometry.setIndex(indices);
    return add(geometry, paint(0xffffff, { vertexColors: true, map, side: THREE.FrontSide }));
  }
  function panel(material, points) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
    const faces = [];
    for (let i = 2; i < points.length; i++) faces.push(0, i - 1, i);
    g.setIndex(faces);
    return add(g, material);
  }
  function wing(side) {
    const z = side * .46;
    panel(side > 0 ? silver : shadow, [[.116,-.015,0],[-.174,.022,z],[-.202,.022,z],
      [-.096,-.022,side*.19],[-.084,-.026,0]]);
    panel(white, [[.116,-.015,0],[-.174,.022,z],[-.181,.022,z],[.086,-.014,0]]);
    panel(shadow, [[-.202,.022,z],[-.096,-.022,side*.19],[-.09,-.03,side*.19],[-.2,.016,z]]);
    panel(fin, [[-.174,.022,z],[-.204,.064,z*1.032],[-.216,.064,z*1.032],[-.202,.022,z]]);
    panel(shadow, [[.064,-.013,z*.3],[.104,-.057,z*.3],[.024,-.057,z*.3],[-.012,-.015,z*.3]]);
    const engine = shell([[-.028,0,.014,0x425567],[-.003,0,.018,0x657a89],
      [0,0,.027,0x204459],[.035,0,.033,0x27667b],[.092,0,.034,0x24778b],
      [.099,0,.033,0xf4faff],[.103,0,.029,0xe3f3ff],[.103,0,.025,0x192b39],[.098,0,0,0x0c1726]]);
    engine.position.set(.015,-.061,z*.3);
  }
  function stabilizer(z) {
    panel(silver, [[-.335,.025,0],[-.483,.047,z],[-.506,.047,z],[-.438,.022,0]]);
  }
  // Two fading ribbons share a single draw call. No particles or timers.
  const trail = new THREE.BufferGeometry();
  const positions = [], colors = [], faces = [];
  for (const z of [-.138, .138]) {
    const start = positions.length / 3;
    for (const [x, width, alpha] of [[-.16,.003,0],[-.38,.005,.48],[-.88,.01,.24],[-1.64,.019,0]]) {
      for (const dy of [-width, width]) {
        positions.push(x, -.061 + dy, z);
        colors.push(.83,.93,1,alpha);
      }
      const k = positions.length / 3 - 2;
      if (k > start) faces.push(k-2,k-1,k,k,k-1,k+1);
    }
  }
  trail.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  trail.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  trail.setIndex(faces);
  const contrails = add(trail, paint(0xffffff, { vertexColors: true }));
  wing(-1);
  stabilizer(-.16);
  panel(fin, [[-.473,.024,0],[-.506,.194,0],[-.469,.194,0],[-.376,.069,0],[-.314,.037,0]]);
  panel(mint, [[-.494,.137,.001],[-.46,.173,.001],[-.448,.157,.001],[-.49,.115,.001]]);
  panel(white, [[-.49,.105,.001],[-.443,.15,.001],[-.436,.141,.001],[-.487,.083,.001]]);
  shell([[-.5,.029,.002],[-.475,.029,.011],[-.39,.019,.028],[-.31,.006,.042],
    [-.245,0,.05],[.346,0,.05],[.393,-.001,.048],[.42,-.003,.044],
    [.447,-.009,.036],[.465,-.014,.029],[.488,-.016,.02],[.498,-.016,.01],[.5,-.016,0]], cabinLivery());
  stabilizer(.16);
  wing(1);

  const gear = new THREE.Group();
  gear.renderOrder = 41;
  jet.add(gear);
  for (const x of [-.063, .376]) {
    const main = x < 0;
    const radius = main ? .013 : .01;
    add(new THREE.BoxGeometry(.006,.063,.006), silver, gear).position.set(x,-.031,0);
    for (const offset of main ? [-.014,.014] : [0]) {
      for (const [r, mat] of [[radius, rubber], [radius*.45, silver]]) {
        add(new THREE.CylinderGeometry(r,r,.012,16).rotateX(Math.PI/2),mat,gear)
          .position.set(x + offset, -.078 + radius, .008);
      }
    }
  }
  gear.position.set(0,-.042,.018);
  jet.userData.deployGear = amount => {
    gear.visible = amount > .01;
    gear.position.x = .025 * Math.sin(amount * Math.PI);
    gear.scale.y = amount;
  };
  // Bank the airframe before compressing depth for the off-axis camera.
  const frame = new THREE.Group();
  frame.add(jet);
  frame.userData.deployGear = jet.userData.deployGear;
  frame.userData.trails = opacity => {
    contrails.visible = opacity > 0;
    contrails.material.opacity = opacity;
  };
  frame.userData.bank = angle => { jet.rotation.x = angle; };
  return frame;
}
