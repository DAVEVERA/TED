import * as THREE from 'three';
import {
  createBottleLabelTexture,
  createContactShadowTexture,
  createStoneBumpTexture,
} from './proceduralTextures.ts';

export interface BottleSceneBuildOptions {
  variant: 'colkina' | 'elipso';
  bottleName: string;
  subtitle: string;
  liquidHex: string;
  isSoftwareGl: boolean;
  maxAnisotropy: number;
}

export interface BuiltBottleAssembly {
  root: THREE.Group;
  bottleGroup: THREE.Group;
  glassGroup: THREE.Group;
  disposables: Array<{ dispose: () => void }>;
}

export function buildWhiskeyShowcaseAssembly(
  opts: BottleSceneBuildOptions
): BuiltBottleAssembly {
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();

  const stoneBump = createStoneBumpTexture(opts.maxAnisotropy);
  const shadowTex = createContactShadowTexture();
  const labelTex = createBottleLabelTexture({
    name: opts.bottleName,
    subtitle: opts.subtitle,
    variant: opts.variant,
    accentColor: opts.variant === 'colkina' ? '#B45309' : '#D4A860',
    abvText: opts.variant === 'colkina' ? '46% VOL' : '46,3% VOL',
    maxAnisotropy: opts.maxAnisotropy,
  });
  disposables.push(stoneBump, shadowTex, labelTex);

  // 1. Honed Basalt / Travertine Tasting Plinth (grounded at y = 0)
  const plinthMat = new THREE.MeshStandardMaterial({
    color: opts.variant === 'colkina' ? 0x262422 : 0xd6cfc2,
    roughness: 0.86,
    metalness: 0.05,
    bumpMap: stoneBump,
    bumpScale: 0.015,
  });
  const plinthTopGeo = new THREE.CylinderGeometry(2.15, 2.28, 0.24, 48);
  const plinthMesh = new THREE.Mesh(plinthTopGeo, plinthMat);
  plinthMesh.position.y = 0.12;
  plinthMesh.receiveShadow = true;
  plinthMesh.castShadow = true;
  root.add(plinthMesh);

  const plinthTrimGeo = new THREE.CylinderGeometry(2.29, 2.32, 0.04, 48);
  const plinthTrimMat = new THREE.MeshStandardMaterial({
    color: 0x9a6b38,
    roughness: 0.28,
    metalness: 0.85,
  });
  const plinthTrim = new THREE.Mesh(plinthTrimGeo, plinthTrimMat);
  plinthTrim.position.y = 0.02;
  root.add(plinthTrim);
  disposables.push(plinthMat, plinthTopGeo, plinthTrimGeo, plinthTrimMat);

  // Contact shadows on plinth surface (y = 0.24 + 0.015)
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const bottleShadowGeo = new THREE.CircleGeometry(0.95, 32);
  const bottleShadow = new THREE.Mesh(bottleShadowGeo, shadowMat);
  bottleShadow.rotation.x = -Math.PI / 2;
  bottleShadow.position.set(-0.25, 0.255, 0);
  root.add(bottleShadow);

  const glassShadowGeo = new THREE.CircleGeometry(0.55, 32);
  const glassShadow = new THREE.Mesh(glassShadowGeo, shadowMat);
  glassShadow.rotation.x = -Math.PI / 2;
  glassShadow.position.set(1.15, 0.255, 0.45);
  root.add(glassShadow);
  disposables.push(shadowMat, bottleShadowGeo, glassShadowGeo);

  // 2. Hero Whiskey Bottle Group (bottom-center seated on plinth y = 0.24)
  const bottleGroup = new THREE.Group();
  bottleGroup.position.set(-0.25, 0.24, 0);
  root.add(bottleGroup);

  // Part A: Glass Bottle Body via LatheGeometry
  const bottleProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.58, 0.0),
    new THREE.Vector2(0.64, 0.08),
    new THREE.Vector2(0.66, 0.22),
    new THREE.Vector2(0.66, 1.55),
    new THREE.Vector2(0.61, 1.82),
    new THREE.Vector2(0.45, 2.02),
    new THREE.Vector2(0.24, 2.15),
    new THREE.Vector2(0.21, 2.48),
    new THREE.Vector2(0.25, 2.53),
    new THREE.Vector2(0.25, 2.60),
    new THREE.Vector2(0.18, 2.60),
  ];
  const bottleGeo = new THREE.LatheGeometry(bottleProfile, 48);
  bottleGeo.computeTangents();

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: opts.variant === 'elipso' ? 0x2c2018 : 0xfaf7f0,
    roughness: 0.07,
    metalness: 0.02,
    transmission: opts.isSoftwareGl ? 0 : 0.9,
    transparent: true,
    opacity: opts.isSoftwareGl ? 0.4 : 1,
    ior: 1.52,
    thickness: 0.85,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    depthWrite: false,
  });
  const bottleMesh = new THREE.Mesh(bottleGeo, glassMat);
  bottleMesh.castShadow = true;
  bottleMesh.renderOrder = 3;
  bottleGroup.add(bottleMesh);
  disposables.push(bottleGeo, glassMat);

  // Part B: Thick Glass Punt Base
  const puntGeo = new THREE.CylinderGeometry(0.56, 0.54, 0.18, 36);
  const puntMat = new THREE.MeshPhysicalMaterial({
    color: 0xd8c29d,
    roughness: 0.14,
    metalness: 0.05,
    transparent: true,
    opacity: 0.45,
  });
  const puntMesh = new THREE.Mesh(puntGeo, puntMat);
  puntMesh.position.y = 0.09;
  bottleGroup.add(puntMesh);
  disposables.push(puntGeo, puntMat);

  // Part C: Internal Amber Whiskey Liquid
  const liquidProfile = [
    new THREE.Vector2(0.0, 0.19),
    new THREE.Vector2(0.60, 0.19),
    new THREE.Vector2(0.61, 1.50),
    new THREE.Vector2(0.55, 1.66),
    new THREE.Vector2(0.0, 1.64),
  ];
  const liquidGeo = new THREE.LatheGeometry(liquidProfile, 40);
  const liquidMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(opts.liquidHex),
    roughness: 0.12,
    metalness: 0.04,
    clearcoat: 0.8,
    envMapIntensity: 1.35,
  });
  const liquidMesh = new THREE.Mesh(liquidGeo, liquidMat);
  liquidMesh.renderOrder = 1;
  bottleGroup.add(liquidMesh);
  disposables.push(liquidGeo, liquidMat);

  // Part D: Artisanal Wrap-Around Paper Label
  const labelGeo = new THREE.CylinderGeometry(
    0.666,
    0.666,
    1.16,
    40,
    1,
    true,
    -Math.PI * 0.58,
    Math.PI * 1.16
  );
  const labelMat = new THREE.MeshStandardMaterial({
    map: labelTex,
    roughness: 0.78,
    metalness: 0.06,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const labelMesh = new THREE.Mesh(labelGeo, labelMat);
  labelMesh.position.y = 0.92;
  labelMesh.renderOrder = 4;
  bottleGroup.add(labelMesh);
  disposables.push(labelGeo, labelMat);

  // Part E: Brushed Metallic Neck Collar
  const collarGeo = new THREE.CylinderGeometry(0.228, 0.236, 0.32, 36);
  const collarMat = new THREE.MeshPhysicalMaterial({
    color: opts.variant === 'colkina' ? 0xb56938 : 0xc79e52,
    roughness: 0.24,
    metalness: 0.92,
    anisotropy: 0.75,
  });
  const collarMesh = new THREE.Mesh(collarGeo, collarMat);
  collarMesh.position.y = 2.34;
  bottleGroup.add(collarMesh);
  disposables.push(collarGeo, collarMat);

  // Part F: Natural Cork Neck Plug
  const corkGeo = new THREE.CylinderGeometry(0.185, 0.175, 0.18, 28);
  const corkMat = new THREE.MeshStandardMaterial({
    color: 0xa67c52,
    roughness: 0.9,
    metalness: 0.0,
  });
  const corkMesh = new THREE.Mesh(corkGeo, corkMat);
  corkMesh.position.y = 2.66;
  bottleGroup.add(corkMesh);
  disposables.push(corkGeo, corkMat);

  // Part G: Turned Dark Walnut Bar-Top Cap
  const capGeo = new THREE.CylinderGeometry(0.27, 0.255, 0.16, 36);
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x2a1c14,
    roughness: 0.52,
    metalness: 0.08,
  });
  const capMesh = new THREE.Mesh(capGeo, capMat);
  capMesh.position.y = 2.81;
  capMesh.castShadow = true;
  bottleGroup.add(capMesh);
  disposables.push(capGeo, capMat);

  // Part H: Copper Wire Clasp (Colkina) or Brass Crest Medallion (Elipso)
  if (opts.variant === 'colkina') {
    const wireCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.22, 2.36, 0.12),
      new THREE.Vector3(-0.28, 2.68, 0.14),
      new THREE.Vector3(-0.24, 2.91, 0.0),
      new THREE.Vector3(0.24, 2.91, 0.0),
      new THREE.Vector3(0.28, 2.68, 0.14),
      new THREE.Vector3(0.22, 2.36, 0.12),
    ]);
    const wireGeo = new THREE.TubeGeometry(wireCurve, 28, 0.016, 10, false);
    const wireMesh = new THREE.Mesh(wireGeo, collarMat);
    bottleGroup.add(wireMesh);
    disposables.push(wireGeo);
  } else {
    const crestGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.025, 28);
    const crestMesh = new THREE.Mesh(crestGeo, collarMat);
    crestMesh.position.y = 2.9;
    bottleGroup.add(crestMesh);
    disposables.push(crestGeo);
  }

  // 3. Companion Glencairn Tasting Glass Group (grounded on plinth)
  const glassGroup = new THREE.Group();
  glassGroup.position.set(1.15, 0.24, 0.45);
  root.add(glassGroup);

  const glencairnProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.32, 0.0),
    new THREE.Vector2(0.33, 0.04),
    new THREE.Vector2(0.12, 0.09),
    new THREE.Vector2(0.11, 0.20),
    new THREE.Vector2(0.34, 0.36),
    new THREE.Vector2(0.38, 0.56),
    new THREE.Vector2(0.28, 0.90),
    new THREE.Vector2(0.24, 1.06),
  ];
  const glencairnGeo = new THREE.LatheGeometry(glencairnProfile, 36);
  const glencairnMesh = new THREE.Mesh(glencairnGeo, glassMat);
  glencairnMesh.renderOrder = 3;
  glassGroup.add(glencairnMesh);
  disposables.push(glencairnGeo);

  const dramProfile = [
    new THREE.Vector2(0.0, 0.23),
    new THREE.Vector2(0.28, 0.33),
    new THREE.Vector2(0.34, 0.48),
    new THREE.Vector2(0.0, 0.47),
  ];
  const dramGeo = new THREE.LatheGeometry(dramProfile, 32);
  const dramMesh = new THREE.Mesh(dramGeo, liquidMat);
  dramMesh.renderOrder = 1;
  glassGroup.add(dramMesh);
  disposables.push(dramGeo);

  return {
    root,
    bottleGroup,
    glassGroup,
    disposables,
  };
}
