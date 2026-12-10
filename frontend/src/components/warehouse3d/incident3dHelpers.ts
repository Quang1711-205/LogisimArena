import * as THREE from 'three';

export interface AnimatedNpcRig {
  group: THREE.Group;
  body: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  wrench: THREE.Group;
  screwdriver: THREE.Group;
  carryAnchor: THREE.Group;
}

export interface IncidentTruckRig {
  group: THREE.Group;
  cabDoor: THREE.Group;
  rearDoorL: THREE.Group;
  rearDoorR: THREE.Group;
  hazardLamps: THREE.MeshBasicMaterial[];
  cargoGroup: THREE.Group;
}

export interface RescueVanRig {
  group: THREE.Group;
  sideDoor: THREE.Group;
  beaconLight: THREE.Mesh;
  beaconMat: THREE.MeshBasicMaterial;
}

const makeMat = (color: number, roughness = 0.65, metalness = 0.15) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

const addBox = (
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  parent: THREE.Object3D,
  mat: THREE.Material,
) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
};

export function buildTechnicianNpc(
  vestColor: number,
  helmetColor: number,
  withTools: boolean,
): AnimatedNpcRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  addBox(0.52, 0.72, 0.3, 0, 1.15, 0, body, makeMat(vestColor));
  addBox(0.54, 0.1, 0.32, 0, 1.02, 0, body, makeMat(0xfef08a, 0.4));
  addBox(0.54, 0.08, 0.32, 0, 0.82, 0, body, makeMat(0x1e293b));

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), makeMat(0xf1c9a5));
  head.position.y = 1.72;
  head.castShadow = true;
  body.add(head);

  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.225, 14, 8, 0, Math.PI * 2, 0, 1.55),
    makeMat(helmetColor, 0.35),
  );
  helmet.position.y = 1.76;
  body.add(helmet);

  const legL = new THREE.Group();
  legL.position.set(-0.12, 0.8, 0);
  addBox(0.18, 0.8, 0.2, 0, -0.4, 0, legL, makeMat(0x1f2937));
  body.add(legL);

  const legR = new THREE.Group();
  legR.position.set(0.12, 0.8, 0);
  addBox(0.18, 0.8, 0.2, 0, -0.4, 0, legR, makeMat(0x1f2937));
  body.add(legR);

  const armL = new THREE.Group();
  armL.position.set(-0.34, 1.45, 0);
  addBox(0.13, 0.58, 0.13, 0, -0.29, 0, armL, makeMat(vestColor));
  body.add(armL);

  const armR = new THREE.Group();
  armR.position.set(0.34, 1.45, 0);
  addBox(0.13, 0.58, 0.13, 0, -0.29, 0, armR, makeMat(vestColor));
  body.add(armR);

  const wrench = new THREE.Group();
  addBox(0.05, 0.05, 0.42, 0, -0.56, 0.18, wrench, makeMat(0xcbd5e1, 0.25, 0.8));
  addBox(0.14, 0.05, 0.1, 0, -0.56, 0.4, wrench, makeMat(0x94a3b8, 0.25, 0.8));
  wrench.visible = withTools;
  armR.add(wrench);

  const screwdriver = new THREE.Group();
  addBox(0.06, 0.06, 0.16, 0, -0.56, 0.12, screwdriver, makeMat(0xdc2626, 0.4));
  addBox(0.025, 0.025, 0.24, 0, -0.56, 0.3, screwdriver, makeMat(0xe2e8f0, 0.2, 0.85));
  screwdriver.visible = withTools;
  armL.add(screwdriver);

  const carryAnchor = new THREE.Group();
  carryAnchor.position.set(0, 1.12, 0.46);
  body.add(carryAnchor);

  group.visible = false;
  return { group, body, legL, legR, armL, armR, wrench, screwdriver, carryAnchor };
}

export function animateNpcWalk(rig: AnimatedNpcRig, phase: number, carrying = false) {
  const swing = Math.sin(phase) * 0.65;
  rig.legL.rotation.x = swing;
  rig.legR.rotation.x = -swing;
  if (carrying) {
    rig.armL.rotation.x = -1.15;
    rig.armR.rotation.x = -1.15;
  } else {
    rig.armL.rotation.x = -swing * 0.7;
    rig.armR.rotation.x = swing * 0.7;
  }
  rig.body.position.y = Math.abs(Math.sin(phase)) * 0.05;
  rig.body.rotation.x = 0;
}

export function animateNpcRepair(rig: AnimatedNpcRig, time: number) {
  rig.legL.rotation.x = 0;
  rig.legR.rotation.x = 0;
  rig.body.position.y = -0.06 + Math.sin(time * 3) * 0.02;
  rig.body.rotation.x = 0.24;
  rig.armR.rotation.x = -1.05 + Math.sin(time * 9) * 0.38;
  rig.armR.rotation.z = -0.15 + Math.cos(time * 6) * 0.12;
  rig.armL.rotation.x = -0.95 + Math.cos(time * 7) * 0.28;
  rig.armL.rotation.z = 0.15;
}

export function resetNpcPose(rig: AnimatedNpcRig) {
  rig.legL.rotation.x = 0;
  rig.legR.rotation.x = 0;
  rig.armL.rotation.x = 0;
  rig.armL.rotation.z = 0;
  rig.armR.rotation.x = 0;
  rig.armR.rotation.z = 0;
  rig.body.position.y = 0;
  rig.body.rotation.x = 0;
}

export function buildIncidentTruckRig(cabColor: number): IncidentTruckRig {
  const group = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({
    color: 0xaabbcc,
    transparent: true,
    opacity: 0.3,
  });

  addBox(11.5, 0.3, 2.6, 5.75, 0.85, 0, group, makeMat(0x444b55));
  addBox(9.0, 0.2, 2.8, 4.5, 1.0, 0, group, makeMat(0xdfe3e8));
  addBox(0.2, 2.4, 2.8, 9.0, 2.3, 0, group, makeMat(0xdfe3e8));
  addBox(9.0, 2.4, 0.1, 4.5, 2.3, -1.4, group, glass);
  addBox(9.0, 2.4, 0.1, 4.5, 2.3, 1.4, group, glass);
  addBox(9.0, 0.1, 2.8, 4.5, 3.5, 0, group, glass);
  addBox(2.2, 2.3, 2.6, 10.5, 1.4, 0, group, makeMat(cabColor));
  addBox(0.06, 0.9, 2.2, 11.62, 1.9, 0, group, makeMat(0x9fd3ff, 0.2));

  const cabDoor = new THREE.Group();
  cabDoor.position.set(11.3, 1.4, 1.32);
  addBox(1.15, 1.5, 0.08, -0.58, 0, 0, cabDoor, makeMat(cabColor));
  group.add(cabDoor);

  const rearDoorL = new THREE.Group();
  rearDoorL.position.set(0.05, 2.3, -1.35);
  addBox(0.08, 2.3, 1.32, 0, 0, 0.66, rearDoorL, makeMat(0xcbd5e1));
  group.add(rearDoorL);

  const rearDoorR = new THREE.Group();
  rearDoorR.position.set(0.05, 2.3, 1.35);
  addBox(0.08, 2.3, 1.32, 0, 0, -0.66, rearDoorR, makeMat(0xcbd5e1));
  group.add(rearDoorR);

  const hazardLamps: THREE.MeshBasicMaterial[] = [];
  for (const [x, z] of [
    [11.62, -1.1],
    [11.62, 1.1],
    [0.02, -1.15],
    [0.02, 1.15],
  ]) {
    const lm = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    hazardLamps.push(lm);
    addBox(0.12, 0.24, 0.24, x, 1.05, z, group, lm);
  }

  for (const x of [1.5, 2.6, 8.0, 10.3]) {
    for (const z of [-1.35, 1.35]) {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.5, 0.5, 0.4, 16),
        makeMat(0x15181c, 0.85),
      );
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(x, 0.5, z);
      group.add(wheel);
    }
  }

  const cargoGroup = new THREE.Group();
  group.add(cargoGroup);
  group.visible = false;

  return { group, cabDoor, rearDoorL, rearDoorR, hazardLamps, cargoGroup };
}

export function buildRescueVanRig(): RescueVanRig {
  const group = new THREE.Group();
  addBox(5.6, 0.28, 2.2, 2.8, 0.72, 0, group, makeMat(0x334155));
  addBox(3.6, 1.85, 2.25, 1.9, 1.75, 0, group, makeMat(0xf59e0b));
  addBox(3.64, 0.26, 2.28, 1.9, 1.5, 0, group, makeMat(0xfef08a, 0.35));
  addBox(1.8, 1.65, 2.15, 4.6, 1.62, 0, group, makeMat(0xd97706));
  addBox(0.06, 0.75, 1.8, 5.52, 1.9, 0, group, makeMat(0x9fd3ff, 0.2));

  const sideDoor = new THREE.Group();
  sideDoor.position.set(5.2, 1.55, 1.1);
  addBox(0.95, 1.35, 0.08, -0.48, 0, 0, sideDoor, makeMat(0xd97706));
  group.add(sideDoor);

  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const beaconLight = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.26, 12), beaconMat);
  beaconLight.position.set(4.5, 2.6, 0);
  group.add(beaconLight);

  for (const x of [1.2, 4.5]) {
    for (const z of [-1.1, 1.1]) {
      const w = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.42, 0.34, 14),
        makeMat(0x15181c, 0.85),
      );
      w.rotation.x = Math.PI / 2;
      w.position.set(x, 0.42, z);
      group.add(w);
    }
  }

  group.visible = false;
  return { group, sideDoor, beaconLight, beaconMat };
}

export function buildWarningBeaconMesh(): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.28, 0.14, 14),
    makeMat(0x1e293b),
  );
  g.add(base);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 14, 12),
    new THREE.MeshBasicMaterial({ color: 0xef4444 }),
  );
  bulb.position.y = 0.22;
  bulb.name = 'beaconBulb';
  g.add(bulb);
  g.visible = false;
  return g;
}

export function computeCollisionFreeWarehousePath(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
): { x: number; z: number }[] {
  const MID_AISLE_X = -6.8;
  const MAIN_CORRIDOR_Z = 7.4;
  const SOUTH_CORRIDOR_Z = 11.4;
  const WEST_AISLE_X = -23.4;

  const pts: { x: number; z: number }[] = [];
  const pushUnique = (x: number, z: number) => {
    const prev = pts[pts.length - 1];
    if (!prev || Math.hypot(prev.x - x, prev.z - z) > 0.15) {
      pts.push({ x, z });
    }
  };

  if (Math.hypot(toX - fromX, toZ - fromZ) < 1.8) {
    pushUnique(toX, toZ);
    return pts;
  }

  const exitZ = fromZ > 9.4 ? SOUTH_CORRIDOR_Z : MAIN_CORRIDOR_Z;
  if (fromX < -12) {
    pushUnique(fromX, exitZ);
    pushUnique(MID_AISLE_X, exitZ);
  } else {
    pushUnique(MID_AISLE_X, fromZ);
    pushUnique(MID_AISLE_X, MAIN_CORRIDOR_Z);
  }

  if (toX < -11.5 && toZ < 5.2 && toZ > -3.5) {
    pushUnique(MID_AISLE_X, MAIN_CORRIDOR_Z);
    pushUnique(toX, MAIN_CORRIDOR_Z);
    pushUnique(toX, toZ);
  } else if (toX < -18) {
    pushUnique(MID_AISLE_X, MAIN_CORRIDOR_Z);
    pushUnique(WEST_AISLE_X, MAIN_CORRIDOR_Z);
    pushUnique(WEST_AISLE_X, toZ);
    pushUnique(toX, toZ);
  } else if (toZ > 8.5) {
    pushUnique(MID_AISLE_X, SOUTH_CORRIDOR_Z);
    pushUnique(toX, SOUTH_CORRIDOR_Z);
    pushUnique(toX, toZ);
  } else {
    pushUnique(MID_AISLE_X, MAIN_CORRIDOR_Z);
    pushUnique(MID_AISLE_X, toZ);
    pushUnique(toX, toZ);
  }

  return pts;
}

