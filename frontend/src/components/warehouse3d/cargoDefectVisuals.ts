import * as THREE from 'three';

export interface CargoDefectVisualRefs {
  innerGoods: THREE.Group;
  sideLabelWest: THREE.Group;
  sideLabelSouth: THREE.Group;
  sideLabelNorth: THREE.Group;
  flapL: THREE.Group;
  flapR: THREE.Group;
}

const makeMat = (color: number, opts: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0.04, ...opts });

const addBox = (
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  parent: THREE.Object3D,
  mat: THREE.Material,
  rx = 0,
  ry = 0,
  rz = 0
) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
};

export function attachDefectVisualsToCargo(g: THREE.Group, refs: CargoDefectVisualRefs) {
  const damagedInnerGroup = new THREE.Group();
  damagedInnerGroup.visible = false;

  const tornFoamMat = makeMat(0xe2e8f0, { roughness: 0.92 });
  addBox(0.32, 0.03, 0.24, -0.22, 0.23, -0.18, damagedInnerGroup, tornFoamMat, 0.08, 0.42, -0.14);
  addBox(0.24, 0.025, 0.18, 0.24, 0.22, 0.22, damagedInnerGroup, tornFoamMat, -0.12, -0.55, 0.18);
  addBox(0.16, 0.02, 0.14, 0.02, 0.225, -0.26, damagedInnerGroup, tornFoamMat, 0.05, 0.8, 0.1);

  const crushedBoxMat = makeMat(0xc4a17a, { roughness: 0.9 });
  const bruisedMat = makeMat(0x8c6844, { roughness: 0.95 });
  const crackDarkMat = makeMat(0x1e293b, { roughness: 0.85 });
  const shardMat = makeMat(0x475569, { roughness: 0.4, metalness: 0.25 });

  addBox(0.38, 0.26, 0.24, -0.18, 0.36, -0.12, damagedInnerGroup, crushedBoxMat, 0.24, 0.38, -0.44);
  addBox(0.32, 0.03, 0.06, -0.17, 0.47, -0.12, damagedInnerGroup, crackDarkMat, 0.24, 0.38, -0.44);

  addBox(0.34, 0.32, 0.22, 0.2, 0.4, 0.08, damagedInnerGroup, bruisedMat, -0.35, -0.28, 0.48);
  addBox(0.24, 0.025, 0.04, 0.21, 0.54, 0.07, damagedInnerGroup, crackDarkMat, -0.35, -0.28, 0.48);

  addBox(0.32, 0.22, 0.24, -0.05, 0.33, 0.22, damagedInnerGroup, crushedBoxMat, 0.46, -0.62, 0.22);
  addBox(0.22, 0.18, 0.2, 0.18, 0.31, -0.22, damagedInnerGroup, bruisedMat, -0.22, 0.52, -0.36);

  addBox(0.12, 0.02, 0.08, -0.02, 0.52, 0.04, damagedInnerGroup, shardMat, 0.4, 0.9, -0.5);
  addBox(0.1, 0.018, 0.06, 0.12, 0.49, -0.08, damagedInnerGroup, shardMat, -0.3, 0.2, 0.65);
  addBox(0.08, 0.015, 0.07, -0.24, 0.46, 0.18, damagedInnerGroup, shardMat, 0.6, -0.4, 0.25);

  const crumpledSlipMat = makeMat(0xf8fafc, { roughness: 0.95 });
  addBox(0.24, 0.01, 0.16, 0.08, 0.56, 0.14, damagedInnerGroup, crumpledSlipMat, 0.35, 0.65, -0.28);
  addBox(0.14, 0.012, 0.03, 0.08, 0.57, 0.14, damagedInnerGroup, makeMat(0xdc2626), 0.35, 0.65, -0.28);

  g.add(damagedInnerGroup);

  const emptyInteriorGroup = new THREE.Group();
  emptyInteriorGroup.visible = false;
  const darkCardboardMat = makeMat(0x4b3621, { roughness: 0.96 });
  addBox(0.82, 0.02, 0.82, 0, 0.22, 0, emptyInteriorGroup, darkCardboardMat);
  addBox(0.8, 0.015, 0.02, 0, 0.235, 0, emptyInteriorGroup, makeMat(0x3a2817), 0, Math.PI / 4, 0);
  addBox(0.8, 0.015, 0.02, 0, 0.235, 0, emptyInteriorGroup, makeMat(0x3a2817), 0, -Math.PI / 4, 0);
  g.add(emptyInteriorGroup);

  const dentMarksGroup = new THREE.Group();
  dentMarksGroup.visible = false;
  const creaseMat = makeMat(0x523920, { roughness: 0.96 });
  const tearMat = makeMat(0x2f2012, { roughness: 0.98 });
  addBox(0.32, 0.24, 0.09, -0.28, 0.78, 0.44, dentMarksGroup, creaseMat, 0.12, 0.15, -0.26);
  addBox(0.28, 0.06, 0.09, -0.26, 0.84, 0.45, dentMarksGroup, tearMat, 0, 0, -0.32);
  addBox(0.09, 0.26, 0.3, 0.44, 0.74, -0.22, dentMarksGroup, creaseMat, -0.24, -0.14, 0.16);
  addBox(0.09, 0.05, 0.24, 0.45, 0.82, -0.2, dentMarksGroup, tearMat, -0.3, 0, 0);
  addBox(0.26, 0.2, 0.09, 0.25, 0.72, -0.44, dentMarksGroup, creaseMat, -0.14, 0.1, 0.22);
  g.add(dentMarksGroup);

  const wrongBarcodeGroup = new THREE.Group();
  wrongBarcodeGroup.visible = false;
  addBox(0.38, 0.014, 0.28, 0.02, 0.725, 0.02, wrongBarcodeGroup, makeMat(0xfef2f2), 0, 0.28, 0);
  addBox(0.34, 0.016, 0.05, 0.02, 0.733, -0.06, wrongBarcodeGroup, makeMat(0xdc2626), 0, 0.28, 0);
  addBox(0.26, 0.016, 0.025, 0.02, 0.733, 0.02, wrongBarcodeGroup, makeMat(0x0f172a), 0, 0.28, 0);
  addBox(0.22, 0.016, 0.025, 0.02, 0.733, 0.07, wrongBarcodeGroup, makeMat(0xdc2626), 0, 0.28, 0);
  g.add(wrongBarcodeGroup);

  g.userData.damagedInnerGroup = damagedInnerGroup;
  g.userData.emptyInteriorGroup = emptyInteriorGroup;
  g.userData.dentMarksGroup = dentMarksGroup;
  g.userData.wrongBarcodeGroup = wrongBarcodeGroup;
  g.userData.sideLabelWest = refs.sideLabelWest;
  g.userData.sideLabelSouth = refs.sideLabelSouth;
  g.userData.sideLabelNorth = refs.sideLabelNorth;
}

export function syncCargoDefectVisuals(box: THREE.Group, revealOuterHint = false) {
  const u = box?.userData;
  if (!u) return;
  const defectType: string | null = u.hiddenDefect?.type || null;

  const innerGoods = u.innerGoods as THREE.Group | undefined;
  const damagedInnerGroup = u.damagedInnerGroup as THREE.Group | undefined;
  const emptyInteriorGroup = u.emptyInteriorGroup as THREE.Group | undefined;
  const dentMarksGroup = u.dentMarksGroup as THREE.Group | undefined;
  const wrongBarcodeGroup = u.wrongBarcodeGroup as THREE.Group | undefined;
  const sideLabelWest = u.sideLabelWest as THREE.Group | undefined;
  const sideLabelSouth = u.sideLabelSouth as THREE.Group | undefined;
  const sideLabelNorth = u.sideLabelNorth as THREE.Group | undefined;

  if (sideLabelWest) {
    sideLabelWest.rotation.set(0, 0, 0);
    sideLabelWest.visible = true;
  }
  if (sideLabelSouth) {
    sideLabelSouth.rotation.set(0, 0, 0);
    sideLabelSouth.visible = true;
  }
  if (sideLabelNorth) {
    sideLabelNorth.rotation.set(0, 0, 0);
    sideLabelNorth.visible = true;
  }

  if (defectType === 'EMPTY_BOX') {
    if (innerGoods) innerGoods.visible = false;
    if (damagedInnerGroup) damagedInnerGroup.visible = false;
    if (emptyInteriorGroup) emptyInteriorGroup.visible = true;
    if (dentMarksGroup) dentMarksGroup.visible = false;
    if (wrongBarcodeGroup) wrongBarcodeGroup.visible = false;
    return;
  }

  if (defectType === 'DAMAGED_INNER') {
    if (innerGoods) innerGoods.visible = false;
    if (damagedInnerGroup) damagedInnerGroup.visible = true;
    if (emptyInteriorGroup) emptyInteriorGroup.visible = false;
    if (dentMarksGroup) dentMarksGroup.visible = Boolean(revealOuterHint || (u.openAmt ?? 0) > 0.08 || (u.targetOpen ?? 0) > 0.08);
    if (wrongBarcodeGroup) wrongBarcodeGroup.visible = false;
    return;
  }

  if (defectType === 'WRONG_BARCODE') {
    if (innerGoods) innerGoods.visible = true;
    if (damagedInnerGroup) damagedInnerGroup.visible = false;
    if (emptyInteriorGroup) emptyInteriorGroup.visible = false;
    if (dentMarksGroup) dentMarksGroup.visible = false;
    if (wrongBarcodeGroup) wrongBarcodeGroup.visible = true;
    if (revealOuterHint) {
      if (sideLabelSouth) sideLabelSouth.rotation.z = 0.26;
      if (sideLabelNorth) sideLabelNorth.rotation.z = -0.24;
      if (sideLabelWest) sideLabelWest.visible = false;
    }
    return;
  }

  if (innerGoods) innerGoods.visible = true;
  if (damagedInnerGroup) damagedInnerGroup.visible = false;
  if (emptyInteriorGroup) emptyInteriorGroup.visible = false;
  if (dentMarksGroup) dentMarksGroup.visible = false;
  if (wrongBarcodeGroup) wrongBarcodeGroup.visible = false;
}

