import { buildAirliner } from './airliner';
import * as THREE from 'three';

export function buildVehicleModel(mode) {
  if (mode === 'plane') return buildAirliner();
  const hull = new THREE.Group();
  hull.renderOrder = 41;
  const metal = new THREE.MeshPhongMaterial({
    color: 0xcedce4, emissive: 0x52616c, specular: 0xe6faff, shininess: 42,
    side: THREE.DoubleSide
  });
  const tile = new THREE.MeshBasicMaterial({ color: 0x182632 });
  const trim = new THREE.MeshBasicMaterial({ color: 0x7495ab });
  const glass = new THREE.MeshBasicMaterial({ color: 0x75e7ff });
  function mesh(geometry, material, x = 0, y = 0, z = 0) {
    // Test occlusion once for the vehicle. Its silhouette must cover the route.
    material.transparent = true;
    material.depthTest = false;
    material.depthWrite = false;
    const part = new THREE.Mesh(geometry, material);
    part.raycast = () => {};
    part.position.set(x, y, z);
    part.renderOrder = 41 + hull.children.length;
    hull.add(part);
    return part;
  }
  function panel(points, material, z) {
    const shape = new THREE.Shape(points.map(([x,y]) => new THREE.Vector2(x,y)));
    return mesh(new THREE.ExtrudeGeometry(shape, {depth:.014, bevelEnabled:false}), material, 0, 0, z);
  }
  if (mode === 'ship') {
    mesh(new THREE.BoxGeometry(.112,.13,.09),trim,-.142,.18);
    mesh(new THREE.BoxGeometry(.112,.03,.095),glass,-.142,.246);
    for (let i=0;i<3;i++) {
      const width = .77 - i*.108;
      const y = .014+.06*i;
      mesh(new THREE.BoxGeometry(width,.06,.18),metal,0,y);
      mesh(new THREE.BoxGeometry(width*.9,.025,.02),tile,0,y,.092);
    }
    panel([[-.49,.014],[.5,.014],[.38,-.141],[-.395,-.141]],trim,.11);
    panel([[-.44,-.083],[.453,-.083],[.38,-.141],[-.395,-.141]],glass,.13);
    return hull;
  }
  return hull;
}
