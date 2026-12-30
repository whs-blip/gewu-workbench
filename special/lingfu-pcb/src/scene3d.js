// High-precision Three.js r187 3D Daylight Hardware Studio Engine for Pack-S3 《灵凫 · 翼下藏光》.
// Units: 1 Three.js unit = 1 mm (exact alignment with C-02 lingfu.glb & pcb-kernel.mjs).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  EDGE_POLYGON,
  BOARD_METRICS,
  MOUNTING_HOLES,
  INTERFACES,
  COMPONENTS,
  COPPER_TRACKS,
  PCB_STACK,
  LINK_CFG,
  evalLinkage,
  computeLinkageSweep360,
  generateFeatherVeins,
  clamp
} from '../../../labs/wing-pcb-fit/pcb-kernel.mjs';

const DEG2RAD = Math.PI / 180;

// Calibrated bright 5200K north-window studio softbox procedural PMREM environment
function createStudioPMREM(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0xe6ece8);

  // Neutral studio dome + bright north softbox + warm bounce card
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(50, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0xdbe3de, side: THREE.BackSide })
  );
  envScene.add(dome);

  const softboxKey = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 22),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
  );
  softboxKey.position.set(-14, 22, 24);
  softboxKey.lookAt(0, 0, 0);
  envScene.add(softboxKey);

  const softboxTop = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 28),
    new THREE.MeshBasicMaterial({ color: 0xf6f9f7, side: THREE.DoubleSide })
  );
  softboxTop.position.set(4, 30, 4);
  softboxTop.rotation.x = Math.PI / 2;
  envScene.add(softboxTop);

  const warmBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 16),
    new THREE.MeshBasicMaterial({ color: 0xf4e3cc, side: THREE.DoubleSide })
  );
  warmBounce.position.set(22, 6, 12);
  warmBounce.lookAt(0, 0, 0);
  envScene.add(warmBounce);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  dome.geometry.dispose(); dome.material.dispose();
  softboxKey.geometry.dispose(); softboxKey.material.dispose();
  softboxTop.geometry.dispose(); softboxTop.material.dispose();
  warmBounce.geometry.dispose(); warmBounce.material.dispose();
  return rt;
}

export async function createStudioScene(canvas, { onSelect = () => {} } = {}) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance'
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const dayBg = new THREE.Color(0xe7ede9);
  const nightBg = new THREE.Color(0x11171b);
  scene.background = dayBg.clone();
  scene.fog = new THREE.Fog(0xe7ede9, 460, 1250);

  const envRT = createStudioPMREM(renderer);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.72;

  const camera = new THREE.PerspectiveCamera(27, 16 / 9, 1, 2000);
  camera.position.set(28, 92, 232);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.target.set(6, 46, 12);
  controls.minDistance = 42;
  controls.maxDistance = 420;
  controls.maxPolarAngle = Math.PI * 0.495;

  // Disposal tracking
  const trackedGeos = new Set();
  const trackedMats = new Set();
  const trackedTexs = new Set();
  const TGeo = g => { trackedGeos.add(g); return g; };
  const TMat = m => { trackedMats.add(m); return m; };
  const TTex = t => { trackedTexs.add(t); return t; };

  // --- Lighting Rig: 5200K Crisp North-Window Daylight -> Smooth Blinds Dimmer ---
  const keyLight = new THREE.DirectionalLight(0xfffaf2, 2.55);
  keyLight.position.set(-130, 240, 195);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.bias = -0.00025;
  keyLight.shadow.normalBias = 0.25;
  keyLight.shadow.radius = 2.6;
  Object.assign(keyLight.shadow.camera, { left: -210, right: 210, top: 190, bottom: -160, near: 40, far: 720 });
  keyLight.shadow.camera.updateProjectionMatrix();
  scene.add(keyLight);

  const hemiLight = new THREE.HemisphereLight(0xf3f8ff, 0xd8cdb9, 0.92);
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(0xdff1f0, 0.75);
  rimLight.position.set(160, 130, -140);
  scene.add(rimLight);

  // Real 2200 K warm amber under-wing practical light (driven by nod & Rev.A/B state)
  const wingWarmLight = new THREE.PointLight(0xffa43c, 0, 145, 2.0);
  wingWarmLight.position.set(8, 25.5, 31.5);
  scene.add(wingWarmLight);

  const deskBounceLight = new THREE.PointLight(0xffb452, 0, 110, 2.0);
  deskBounceLight.position.set(10, 12, 34);
  scene.add(deskBounceLight);

  // --- Load Local Offline Textures & Blender-Baked Lingfu GLB ---
  const texLoader = new THREE.TextureLoader();
  const loadTex = async (rel, srgb = true, repeat = null) => {
    const t = TTex(await texLoader.loadAsync(rel));
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 8;
    if (repeat) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeat[0], repeat[1]);
    }
    return t;
  };

  const [
    matAlbedo, matRough,
    oakAlbedo, oakRough, oakNor,
    pcbTeal, pcbIvory, pcbBlack, pcbNor, pcbArm,
    paperTex,
    walnutDiff, walnutNor, walnutRough, brassOxide, walnutEdge,
    aoBuf
  ] = await Promise.all([
    loadTex('./assets/textures/cutting-mat-albedo.webp', true),
    loadTex('./assets/textures/cutting-mat-rough.webp', false),
    loadTex('./assets/textures/white-oak-albedo.webp', true, [2, 2]),
    loadTex('./assets/textures/white-oak-rough.webp', false, [2, 2]),
    loadTex('./assets/textures/white-oak-nor.webp', false, [2, 2]),
    loadTex('./assets/textures/pcb-teal-albedo.webp', true),
    loadTex('./assets/textures/pcb-ivory-albedo.webp', true),
    loadTex('./assets/textures/pcb-black-albedo.webp', true),
    loadTex('./assets/textures/pcb-normal.webp', false),
    loadTex('./assets/textures/pcb-arm.webp', false),
    loadTex('./assets/textures/paper-template.webp', true),
    loadTex('./assets/textures/walnut-diff.webp', true, [1, 1]),
    loadTex('./assets/textures/walnut-nor.webp', false, [1, 1]),
    loadTex('./assets/textures/walnut-rough.webp', false, [1, 1]),
    loadTex('./assets/textures/brass-oxide.webp', true, [1, 1]),
    loadTex('./assets/textures/walnut-edge.webp', true, [1, 1]),
    fetch('./assets/vertex-ao.bin').then(r => r.arrayBuffer()).catch(() => null)
  ]);

  for (const t of [walnutDiff, walnutNor, walnutRough, brassOxide, walnutEdge]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
  }

  // --- 1. Studio Bench: Pale White Oak Desk + Sage Cutting Mat + Precision Props ---
  const benchGroup = new THREE.Group();
  scene.add(benchGroup);

  const oakMat = TMat(new THREE.MeshStandardMaterial({
    map: oakAlbedo,
    normalMap: oakNor,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughnessMap: oakRough,
    roughness: 0.72,
    metalness: 0.0
  }));
  const desk = new THREE.Mesh(TGeo(new RoundedBoxGeometry(920, 26, 620, 3, 2.5)), oakMat);
  desk.position.set(0, -15.4, 15);
  desk.receiveShadow = true;
  benchGroup.add(desk);

  // Self-healing sage-green cutting mat (260 x 195 x 2.4 mm), top surface at Y = 0.00 mm!
  const matTop = TMat(new THREE.MeshStandardMaterial({
    map: matAlbedo,
    roughnessMap: matRough,
    roughness: 0.86,
    metalness: 0.02
  }));
  const matSide = TMat(new THREE.MeshStandardMaterial({ color: 0x617a6d, roughness: 0.78 }));
  const cuttingMat = new THREE.Mesh(
    TGeo(new THREE.BoxGeometry(260, 2.4, 195)),
    [matSide, matSide, matTop, matSide, matSide, matSide]
  );
  cuttingMat.position.set(8, -1.2, 12);
  cuttingMat.receiveShadow = true;
  cuttingMat.castShadow = true;
  benchGroup.add(cuttingMat);

  // Brass Vernier Caliper resting neatly in foreground-left
  const brassMat = TMat(new THREE.MeshStandardMaterial({
    map: brassOxide,
    color: 0xe6be72,
    metalness: 0.86,
    roughness: 0.30
  }));
  const steelMat = TMat(new THREE.MeshStandardMaterial({
    color: 0xd9e0e2,
    metalness: 0.90,
    roughness: 0.22
  }));
  const caliper = new THREE.Group();
  caliper.position.set(-76, 0.0, 44);
  caliper.rotation.y = 0.28;
  const beam = new THREE.Mesh(TGeo(new RoundedBoxGeometry(108, 2.2, 10.0, 2, 0.35)), brassMat);
  beam.position.set(0, 1.1, 0); beam.castShadow = true; beam.receiveShadow = true;
  caliper.add(beam);
  const fixedJaw = new THREE.Mesh(TGeo(new RoundedBoxGeometry(7.2, 2.4, 28, 2, 0.4)), brassMat);
  fixedJaw.position.set(-50.4, 1.2, 9.0); fixedJaw.castShadow = true;
  caliper.add(fixedJaw);
  const slideJaw = new THREE.Mesh(TGeo(new RoundedBoxGeometry(7.2, 2.6, 28, 2, 0.4)), brassMat);
  slideJaw.position.set(-25.5, 1.3, 9.0); slideJaw.castShadow = true;
  caliper.add(slideJaw);
  const sliderBody = new THREE.Mesh(TGeo(new RoundedBoxGeometry(22, 3.6, 13.0, 2, 0.5)), brassMat);
  sliderBody.position.set(-16, 1.8, 0.4); sliderBody.castShadow = true;
  caliper.add(sliderBody);
  const thumbScrew = new THREE.Mesh(TGeo(new THREE.CylinderGeometry(2.5, 2.5, 4.2, 20)), steelMat);
  thumbScrew.position.set(-14, 4.3, -4.8); thumbScrew.castShadow = true;
  caliper.add(thumbScrew);
  benchGroup.add(caliper);

  // Precision Stainless Angled Tweezers resting in foreground-right
  const tweezers = new THREE.Group();
  tweezers.position.set(78, 0.0, 48);
  tweezers.rotation.y = -0.34;
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(TGeo(new THREE.BoxGeometry(82, 1.2, 2.0)), steelMat);
    leg.position.set(0, 1.6 + side * 0.4, side * 2.1);
    leg.rotation.y = -side * 0.042;
    leg.castShadow = true;
    tweezers.add(leg);
  }
  const twTail = new THREE.Mesh(TGeo(new THREE.BoxGeometry(9, 2.4, 6.0)), steelMat);
  twTail.position.set(-39, 1.4, 0); twTail.castShadow = true;
  tweezers.add(twTail);
  benchGroup.add(tweezers);

  // 1:1 Printed Paper Fit-Check Template lying flat on the right side of cutting mat
  const paperMat = TMat(new THREE.MeshStandardMaterial({
    map: paperTex,
    roughness: 0.90,
    metalness: 0.0
  }));
  const paperCard = new THREE.Mesh(TGeo(new THREE.BoxGeometry(84, 0.35, 56)), paperMat);
  paperCard.position.set(84, 0.20, -18);
  paperCard.rotation.y = -0.14;
  paperCard.receiveShadow = true;
  paperCard.castShadow = true;
  benchGroup.add(paperCard);

  // --- 2. Load Real Blender-Baked Walnut《灵凫》(lingfu.glb) ---
  const birdRoot = new THREE.Group();
  scene.add(birdRoot);

  const headPivot = new THREE.Group();
  headPivot.position.set(LINK_CFG.H[0], LINK_CFG.H[1], 0);
  birdRoot.add(headPivot);

  const wingHinge = new THREE.Group();
  wingHinge.position.set(0, PCB_STACK.hingeAxisY, PCB_STACK.hingeAxisZ);
  birdRoot.add(wingHinge);

  // Build vertex AO lookup cache from C-02 vertex-ao.bin
  const aoCache = new Map();
  const aoKey = (x, y, z) => ((Math.round(x * 5) + 500) * 1500 + Math.round(y * 5)) * 1000 + Math.round(z * 5);
  if (aoBuf && aoBuf.byteLength >= 8) {
    const dv = new DataView(aoBuf);
    if (dv.getUint32(0) === 0x46553031) {
      for (let i = 8; i + 7 <= dv.byteLength; i += 7) {
        aoCache.set(aoKey(dv.getInt16(i, true) / 100, dv.getInt16(i + 2, true) / 100, dv.getInt16(i + 4, true) / 100), dv.getUint8(i + 6) / 255);
      }
    }
  }

  const woodBase = {
    map: walnutDiff,
    normalMap: walnutNor,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: walnutRough,
    roughness: 0.72
  };
  const birdSolidMats = {
    walnut: TMat(new THREE.MeshStandardMaterial({ ...woodBase, color: 0xcba987, vertexColors: true, side: THREE.DoubleSide })),
    heart:  TMat(new THREE.MeshStandardMaterial({ ...woodBase, color: 0x7b5b44, vertexColors: true, side: THREE.DoubleSide })),
    edge:   TMat(new THREE.MeshStandardMaterial({ map: walnutEdge, roughness: 0.88, vertexColors: true, side: THREE.DoubleSide })),
    gold:   TMat(new THREE.MeshStandardMaterial({ color: 0xe6bc6c, metalness: 0.86, roughness: 0.28, vertexColors: true })),
    silver: TMat(new THREE.MeshStandardMaterial({ color: 0xe0ddd0, metalness: 0.78, roughness: 0.34, vertexColors: true })),
    brass:  TMat(new THREE.MeshStandardMaterial({ map: brassOxide, color: 0xe5b874, metalness: 0.80, roughness: 0.36, vertexColors: true })),
    onyx:   TMat(new THREE.MeshStandardMaterial({ color: 0x16100b, roughness: 0.16, metalness: 0.05, vertexColors: true }))
  };
  const birdXrayMat = TMat(new THREE.MeshPhysicalMaterial({
    color: 0x9bbab2,
    transparent: true,
    opacity: 0.15,
    roughness: 0.25,
    metalness: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide
  }));
  const birdXrayMetalMat = TMat(new THREE.MeshBasicMaterial({
    color: 0xd6a648,
    transparent: true,
    opacity: 0.28,
    depthWrite: false
  }));

  const bodyMeshes = [];
  const wingRightMeshes = [];

  const draco = new DRACOLoader().setDecoderPath('./runtime/addons/libs/draco/gltf/').setDecoderConfig({ type: 'wasm' }).setWorkerLimit(2);
  const gltf = await new GLTFLoader().setDRACOLoader(draco).loadAsync('./assets/lingfu.glb');
  draco.dispose();

  gltf.scene.traverse(obj => {
    if (!obj.isMesh) return;
    const g = TGeo(obj.geometry);
    obj.material?.dispose?.();
    // Apply baked vertex AO cleanly
    const pos = g.attributes.position;
    const colAttr = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const v = aoCache.get(aoKey(pos.getX(i), pos.getY(i), pos.getZ(i))) ?? 0.94;
      colAttr[i * 3] = colAttr[i * 3 + 1] = colAttr[i * 3 + 2] = v;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colAttr, 3));

    const [part, matKey] = obj.name.split('_');
    // Skip right relief overlap so the recessed PCB sits cleanly in the flank pocket without z-fighting!
    if (part === 'reliefR') return;

    const solidMat = birdSolidMats[matKey] || birdSolidMats.walnut;
    const m = new THREE.Mesh(g, solidMat);
    m.name = obj.name;
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData = { part, matKey, solidMat };

    if (part === 'head') {
      // Shift geometry into headPivot local frame around H=[-29, 45, 0]
      g.translate(-LINK_CFG.H[0], -LINK_CFG.H[1], 0);
      headPivot.add(m);
      bodyMeshes.push(m);
    } else if (part === 'wingR' || part === 'capR') {
      // Shift geometry into wingHinge local frame around Y=hingeAxisY, Z=hingeAxisZ,
      // offset +2.2 mm outward in +Z so closed wing neatly shrouds components + leaves clean 0.6 mm warm-glow slot!
      g.translate(0, -PCB_STACK.hingeAxisY, -PCB_STACK.hingeAxisZ + 2.2);
      wingHinge.add(m);
      wingRightMeshes.push(m);
    } else {
      // CNC-recess the right cheek pocket strictly behind Z_pcb_back (23.40 mm) so zero wood bulges through the PCB!
      if (part === 'cheekR') g.scale(1, 1, 0.80);
      birdRoot.add(m);
      bodyMeshes.push(m);
    }
  });
  aoCache.clear();

  // Machined Brass Dorsal Hinge Knuckle connecting wingR to walnut body
  const hingeKnuckle = new THREE.Mesh(TGeo(new THREE.CylinderGeometry(1.75, 1.75, 22, 24)), brassMat);
  hingeKnuckle.rotation.z = Math.PI / 2;
  hingeKnuckle.position.set(10, PCB_STACK.hingeAxisY + 1.2, PCB_STACK.hingeAxisZ + 1.4);
  hingeKnuckle.castShadow = true;
  birdRoot.add(hingeKnuckle);

  // Rev.B Beveled Walnut Underside Light-Baffle Lip (3.2 mm) attached cleanly behind lower wing rim
  const baffleShape = new THREE.Shape();
  baffleShape.moveTo(-14, 24.8 - PCB_STACK.hingeAxisY);
  baffleShape.quadraticCurveTo(6, 22.0 - PCB_STACK.hingeAxisY, 27, 29.8 - PCB_STACK.hingeAxisY);
  baffleShape.lineTo(25.5, 31.8 - PCB_STACK.hingeAxisY);
  baffleShape.quadraticCurveTo(6, 24.4 - PCB_STACK.hingeAxisY, -13, 27.0 - PCB_STACK.hingeAxisY);
  baffleShape.closePath();
  const baffleMatSolid = TMat(new THREE.MeshStandardMaterial({ ...woodBase, color: 0x6b4b35 }));
  const baffleMesh = new THREE.Mesh(
    TGeo(new THREE.ExtrudeGeometry(baffleShape, { depth: 3.2, bevelEnabled: true, bevelSize: 0.25, bevelThickness: 0.25, bevelSegments: 2 })),
    baffleMatSolid
  );
  baffleMesh.position.set(0, 0, -1.6);
  baffleMesh.castShadow = true;
  wingHinge.add(baffleMesh);

  // --- 3. Bespoke 3D Double-Layer ENIG Feather-Vein PCB (Z = 23.40 .. 25.00 mm) ---
  const pcbGroup = new THREE.Group();
  birdRoot.add(pcbGroup);

  const pcbShape = new THREE.Shape();
  EDGE_POLYGON.forEach(([x, y], i) => {
    if (i === 0) pcbShape.moveTo(x, y); else pcbShape.lineTo(x, y);
  });
  pcbShape.closePath();
  // Cut true mounting holes into PCB substrate!
  for (const mh of MOUNTING_HOLES) {
    const hole = new THREE.Path();
    hole.absarc(mh.x, mh.y, mh.drillMm * 0.5, 0, Math.PI * 2, true);
    pcbShape.holes.push(hole);
  }

  const pcbGeo = TGeo(new THREE.ExtrudeGeometry(pcbShape, {
    depth: PCB_STACK.thicknessMm,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.14,
    bevelSegments: 2,
    curveSegments: 1
  }));
  // Normalize front/back planar UVs to exact EDGE_POLYGON bounds so our 2048x1200 PBR map aligns to 0.01 mm!
  const bnd = BOARD_METRICS.bounds;
  const posA = pcbGeo.attributes.position;
  const uvA = pcbGeo.attributes.uv;
  for (let i = 0; i < posA.count; i++) {
    const x = posA.getX(i), y = posA.getY(i);
    uvA.setXY(i, (x - bnd.minX) / (bnd.maxX - bnd.minX), (y - bnd.minY) / (bnd.maxY - bnd.minY));
  }
  uvA.needsUpdate = true;

  const pcbMaskMaps = { teal: pcbTeal, ivory: pcbIvory, black: pcbBlack };
  const pcbFaceMat = TMat(new THREE.MeshStandardMaterial({
    map: pcbTeal,
    normalMap: pcbNor,
    normalScale: new THREE.Vector2(1.15, 1.15),
    aoMap: pcbArm,
    roughnessMap: pcbArm,
    metalnessMap: pcbArm,
    roughness: 1.0,
    metalness: 1.0
  }));
  const pcbEdgeMat = TMat(new THREE.MeshStandardMaterial({
    color: 0xc9a350, // subtle ENIG-chamfered FR-4 edge rim!
    metalness: 0.65,
    roughness: 0.35
  }));
  const pcbMesh = new THREE.Mesh(pcbGeo, [pcbFaceMat, pcbEdgeMat]);
  pcbMesh.position.set(0, 0, PCB_STACK.zBackMm);
  pcbMesh.castShadow = true;
  pcbMesh.receiveShadow = true;
  pcbGroup.add(pcbMesh);

  // 3x Brass M2 Standoffs & Stainless Pan-Head Screws anchoring PCB
  for (const mh of MOUNTING_HOLES) {
    const standoff = new THREE.Mesh(TGeo(new THREE.CylinderGeometry(2.0, 2.0, 4.4, 20)), brassMat);
    standoff.rotation.x = Math.PI / 2;
    standoff.position.set(mh.x, mh.y, PCB_STACK.zBackMm - 2.2);
    pcbGroup.add(standoff);
    const screw = new THREE.Mesh(TGeo(new THREE.CylinderGeometry(1.75, 1.75, 0.9, 20)), steelMat);
    screw.rotation.x = Math.PI / 2;
    screw.position.set(mh.x, mh.y, PCB_STACK.zFrontMm + 0.5);
    pcbGroup.add(screw);
  }

  // Clickable 3D Electronic Components on +Z front face of PCB
  const pickables = [];
  const compMatDark = TMat(new THREE.MeshStandardMaterial({ color: 0x1a1f22, roughness: 0.44, metalness: 0.12 }));
  const mcuCanMat = TMat(new THREE.MeshStandardMaterial({ color: 0xd0d7da, roughness: 0.24, metalness: 0.92 }));
  const capTealMat = TMat(new THREE.MeshStandardMaterial({ color: 0x154b52, roughness: 0.38, metalness: 0.22 }));
  const fuseMat = TMat(new THREE.MeshStandardMaterial({ color: 0xc89a42, roughness: 0.40, metalness: 0.18 }));
  const ceramicMat = TMat(new THREE.MeshStandardMaterial({ color: 0xf4f1e6, roughness: 0.36, metalness: 0.04 }));
  const ledEmissiveMat = TMat(new THREE.MeshStandardMaterial({
    color: 0xffcf7a,
    emissive: new THREE.Color(0xff9a2e),
    emissiveIntensity: 1.8,
    roughness: 0.25
  }));
  const hdrPlasticMat = TMat(new THREE.MeshStandardMaterial({ color: 0x202528, roughness: 0.52 }));
  const goldPinMat = TMat(new THREE.MeshStandardMaterial({ color: 0xebca72, metalness: 0.92, roughness: 0.20 }));

  const zTop = PCB_STACK.zFrontMm + 0.14;
  for (const c of COMPONENTS) {
    const gComp = new THREE.Group();
    gComp.position.set(c.x, c.y, zTop);
    let hitMesh;
    if (c.kind === 'mcu') {
      const sub = new THREE.Mesh(TGeo(new RoundedBoxGeometry(c.w, c.h, 1.2, 2, 0.2)), compMatDark);
      sub.position.z = 0.6; sub.castShadow = true;
      gComp.add(sub);
      const shield = new THREE.Mesh(TGeo(new RoundedBoxGeometry(11.5, 10.5, 1.8, 2, 0.25)), mcuCanMat);
      shield.position.set(1.2, 0, 2.0); shield.castShadow = true;
      gComp.add(shield);
      const usbShell = new THREE.Mesh(TGeo(new RoundedBoxGeometry(6.8, 8.2, 2.4, 2, 0.3)), steelMat);
      usbShell.position.set(-7.8, 0, 2.2);
      gComp.add(usbShell);
      hitMesh = sub;
    } else if (c.kind === 'cap') {
      const cyl = new THREE.Mesh(TGeo(new THREE.CylinderGeometry(2.4, 2.4, 6.8, 24)), capTealMat);
      cyl.rotation.z = Math.PI / 2;
      cyl.position.z = 2.4; cyl.castShadow = true;
      gComp.add(cyl);
      const capEnd = new THREE.Mesh(TGeo(new THREE.CylinderGeometry(2.2, 2.2, 0.4, 24)), steelMat);
      capEnd.rotation.z = Math.PI / 2;
      capEnd.position.set(3.45, 0, 2.4);
      gComp.add(capEnd);
      hitMesh = cyl;
    } else if (c.kind === 'led') {
      const pkg = new THREE.Mesh(TGeo(new RoundedBoxGeometry(c.w, c.h, 0.7, 2, 0.12)), ceramicMat);
      pkg.position.z = 0.35;
      gComp.add(pkg);
      const die = new THREE.Mesh(TGeo(new THREE.BoxGeometry(c.w * 0.65, c.h * 0.62, 0.35)), ledEmissiveMat);
      die.position.z = 0.68;
      gComp.add(die);
      hitMesh = pkg;
    } else {
      const body = new THREE.Mesh(
        TGeo(new RoundedBoxGeometry(c.w, c.h, c.zH, 2, 0.14)),
        c.kind === 'fuse' ? fuseMat : compMatDark
      );
      body.position.z = c.zH * 0.5; body.castShadow = true;
      gComp.add(body);
      hitMesh = body;
    }
    hitMesh.userData.inspect = { id: c.id, title: c.name, net: c.net, desc: c.desc };
    pickables.push(hitMesh);
    pcbGroup.add(gComp);
  }

  // Dual-Revision Interface Connectors: Rev.B (Right-Angle +Z safe) vs Rev.A (Vertical -Z colliding!)
  const revBGroup = new THREE.Group();
  const revAGroup = new THREE.Group();
  pcbGroup.add(revBGroup, revAGroup);

  const alarmMat = TMat(new THREE.MeshStandardMaterial({
    color: 0xe83b28,
    emissive: new THREE.Color(0xc82214),
    emissiveIntensity: 0.9,
    transparent: true,
    opacity: 0.78
  }));
  const glareConeMat = TMat(new THREE.MeshBasicMaterial({
    color: 0xffaa38,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false
  }));
  const safeClearMat = TMat(new THREE.MeshBasicMaterial({
    color: 0x1fa37b,
    transparent: true,
    opacity: 0.85
  }));

  for (const f of INTERFACES) {
    // Rev.B right-angle low-profile front-mounted header
    const gB = new THREE.Group();
    gB.position.set(f.x, f.y, zTop);
    const housing = new THREE.Mesh(TGeo(new RoundedBoxGeometry(f.w, f.h, 2.5, 2, 0.25)), hdrPlasticMat);
    housing.position.z = 1.25; housing.castShadow = true;
    housing.userData.inspect = { id: f.id, title: f.title, net: f.pins.map(p => p.net).join(' · '), desc: `${f.footprintDesc} ${f.boardNote}` };
    pickables.push(housing);
    gB.add(housing);
    // Horizontal side-entry gold pins
    const n = f.pins.length;
    const pitch = n > 1 ? (f.w - 1.6) / (n - 1) : 0;
    for (let i = 0; i < n; i++) {
      const pin = new THREE.Mesh(TGeo(new THREE.BoxGeometry(0.5, 2.4, 0.5)), goldPinMat);
      pin.position.set(-pitch * (n - 1) * 0.5 + i * pitch, -f.h * 0.5 - 0.8, 1.3);
      gB.add(pin);
    }
    revBGroup.add(gB);

    // Rev.A fault geometry: straight rear-facing -Z pin headers on J1_TOF & J2_SRV colliding with linkage!
    const gA = new THREE.Group();
    gA.position.set(f.x, f.y, PCB_STACK.zBackMm);
    const prot = f.revAProtrusionBackMm;
    if (prot > 2.0) {
      const rearBody = new THREE.Mesh(TGeo(new THREE.BoxGeometry(f.w, f.h, prot)), hdrPlasticMat);
      rearBody.position.z = -prot * 0.5;
      gA.add(rearBody);
      for (let i = 0; i < n; i++) {
        const pin = new THREE.Mesh(TGeo(new THREE.BoxGeometry(0.55, 0.55, prot + 1.2)), goldPinMat);
        pin.position.set(-pitch * (n - 1) * 0.5 + i * pitch, 0, -(prot + 1.2) * 0.5);
        gA.add(pin);
      }
      // Glowing crimson collision marker sphere right at Z = 16.5 mm where header hits linkage!
      const hitRing = new THREE.Mesh(TGeo(new THREE.TorusGeometry(4.8, 0.65, 12, 32)), alarmMat);
      hitRing.position.set(0, 0, -prot + 1.2);
      gA.add(hitRing);
      const hitCore = new THREE.Mesh(TGeo(new THREE.SphereGeometry(2.6, 18, 14)), alarmMat);
      hitCore.position.set(0, 0, -prot + 1.2);
      gA.add(hitCore);
    }
    revAGroup.add(gA);
  }

  // Rev.A Unbaffled LED Glare Spillover Cones (42 deg harsh outward leak!)
  for (const c of COMPONENTS.filter(x => x.kind === 'led')) {
    const cone = new THREE.Mesh(TGeo(new THREE.ConeGeometry(14, 34, 24, 1, true)), glareConeMat);
    cone.position.set(c.x, c.y - 6, PCB_STACK.zFrontMm + 16);
    cone.rotation.x = Math.PI * 0.42;
    revAGroup.add(cone);
  }
  revAGroup.visible = false;

  // --- 4. Internal 4-Bar Linkage + X-Ray Analytical Layers ---
  const linkageGroup = new THREE.Group();
  birdRoot.add(linkageGroup);
  const linkBrassMat = TMat(new THREE.MeshStandardMaterial({ color: 0xe3b15c, metalness: 0.78, roughness: 0.30 }));
  const linkTealMat = TMat(new THREE.MeshStandardMaterial({ color: 0x268c7d, metalness: 0.45, roughness: 0.32 }));

  const barDefs = [
    ['O', 'A', 15.8, linkBrassMat],
    ['A', 'B', 13.0, linkTealMat],
    ['D', 'B', 10.2, linkBrassMat],
    ['E', 'K', 7.4, linkBrassMat],
    ['K', 'H', 4.6, linkTealMat]
  ];
  const barMeshes = barDefs.map(([u, v, z, mat]) => {
    const m = new THREE.Mesh(TGeo(new RoundedBoxGeometry(1, 3.0, 2.2, 2, 0.35)), mat);
    m.position.z = z;
    m.castShadow = true;
    linkageGroup.add(m);
    return { u, v, z, mesh: m };
  });
  // Servo horn boss at O=[31, 33] reaching Z = 18.5 mm
  const servoHorn = new THREE.Mesh(TGeo(new THREE.CylinderGeometry(4.2, 4.2, 3.0, 24)), linkBrassMat);
  servoHorn.rotation.x = Math.PI / 2;
  servoHorn.position.set(LINK_CFG.O[0], LINK_CFG.O[1], 17.0);
  linkageGroup.add(servoHorn);

  // X-Ray Analytical Overlay Layers (individually toggleable!)
  const xrayLayers = {
    edgeCuts: new THREE.Group(),
    copper: new THREE.Group(),
    silk: new THREE.Group(),
    keepout: new THREE.Group()
  };
  Object.values(xrayLayers).forEach(g => { g.visible = false; birdRoot.add(g); });

  // Edge.Cuts 3D highlighted rim
  const edgePts3 = EDGE_POLYGON.map(([x, y]) => new THREE.Vector3(x, y, PCB_STACK.zFrontMm + 0.35));
  edgePts3.push(edgePts3[0].clone());
  xrayLayers.edgeCuts.add(new THREE.Line(
    TGeo(new THREE.BufferGeometry().setFromPoints(edgePts3)),
    TMat(new THREE.LineBasicMaterial({ color: 0xff5a36, depthTest: false }))
  ));

  // F.Cu 3D copper routing highlight lines
  const cuLineMat = TMat(new THREE.LineBasicMaterial({ color: 0xf4c459, depthTest: false }));
  for (const tr of COPPER_TRACKS) {
    const pts = tr.pts.map(([x, y]) => new THREE.Vector3(x, y, PCB_STACK.zFrontMm + 0.45));
    xrayLayers.copper.add(new THREE.Line(TGeo(new THREE.BufferGeometry().setFromPoints(pts)), cuLineMat));
  }

  // F.SilkS 3D feather-vein highlight lines
  const silkLineMat = TMat(new THREE.LineBasicMaterial({ color: 0x5be3c4, depthTest: false }));
  for (const v of generateFeatherVeins(0.58)) {
    const pts = v.pts.map(([x, y]) => new THREE.Vector3(x, y, PCB_STACK.zFrontMm + 0.55));
    xrayLayers.silk.add(new THREE.Line(TGeo(new THREE.BufferGeometry().setFromPoints(pts)), silkLineMat));
  }

  // 4-Bar Linkage 360-degree Swept Mechanical Keepout Volume + Clearance Bar!
  const sw = computeLinkageSweep360(120);
  const swBox = new THREE.Mesh(
    TGeo(new THREE.BoxGeometry(sw.maxX - sw.minX, sw.maxY - sw.minY, sw.zHornMax - sw.zMin)),
    TMat(new THREE.MeshBasicMaterial({ color: 0x1fa37b, transparent: true, opacity: 0.14, depthWrite: false }))
  );
  swBox.position.set((sw.minX + sw.maxX) * 0.5, (sw.minY + sw.maxY) * 0.5, (sw.zMin + sw.zHornMax) * 0.5);
  xrayLayers.keepout.add(swBox);
  const swWire = new THREE.LineSegments(
    TGeo(new THREE.EdgesGeometry(swBox.geometry)),
    TMat(new THREE.LineBasicMaterial({ color: 0x168f6d, transparent: true, opacity: 0.85 }))
  );
  swWire.position.copy(swBox.position);
  xrayLayers.keepout.add(swWire);

  // Clearance caliper indicator between J2_SRV rear plane & linkage Z_horn_max!
  const clearanceLine = new THREE.Mesh(TGeo(new THREE.CylinderGeometry(0.45, 0.45, 4.12, 12)), safeClearMat);
  clearanceLine.rotation.x = Math.PI / 2;
  clearanceLine.position.set(24.0, 35.8, 18.5 + 4.12 * 0.5);
  xrayLayers.keepout.add(clearanceLine);

  // --- 5. Interactive State, Smooth Camera Tween & Animation Loop ---
  // Calibrated full-body framing with generous headroom + visible bench instruments (caliper, tweezers, 1:1 paper template)!
  const CAMERA_PRESETS = {
    closed:  { pos: new THREE.Vector3(16, 98, 298), target: new THREE.Vector3(6, 54, 6), fov: 28 },
    open:    { pos: new THREE.Vector3(16, 98, 298), target: new THREE.Vector3(6, 54, 6), fov: 28 },
    detail:  { pos: new THREE.Vector3(10, 42, 128), target: new THREE.Vector3(10, 41, 24), fov: 25 },
    compare: { pos: new THREE.Vector3(132, 66, 134), target: new THREE.Vector3(12, 39, 14), fov: 26 },
    xray:    { pos: new THREE.Vector3(82, 88, 238), target: new THREE.Vector3(6, 50, 10), fov: 28 },
    export:  { pos: new THREE.Vector3(48, 152, 206), target: new THREE.Vector3(34, 24, 4), fov: 28 }
  };

  const st = {
    mode: 'closed',       // 'closed' | 'open' | 'detail' | 'compare' | 'xray' | 'export'
    rev: 'B',             // 'A' | 'B'
    mask: 'teal',         // 'teal' | 'ivory' | 'black'
    blinds: 0.12,         // 0 = 5200K bright day, 1 = darkroom
    wingOpenTarget: 0,    // 0 .. 1 (0 -> 75 deg display / 112 deg gullwing clear lift)
    wingOpen: 0,
    nodPhase: 0.4,
    nodPlaying: false,
    xray: false,
    layers: { edgeCuts: true, copper: true, silk: true, wingBaffle: true, keepout: true },
    elapsed: 0,
    camTween: null
  };

  function updateVisibility() {
    const isA = st.rev === 'A';
    const isCompare = st.mode === 'compare';
    const ghostBody = st.xray || isCompare;

    revAGroup.visible = isA;
    revBGroup.visible = !isA;
    baffleMesh.visible = !isA && st.layers.wingBaffle;
    baffleMesh.material = st.xray ? birdXrayMat : baffleMatSolid;

    // X-ray & Compare cutaway transparency on walnut body so internal linkage & Rev.A rear collision are crystal clear!
    for (const m of bodyMeshes) {
      const isMetal = ['gold', 'brass', 'silver'].includes(m.userData.matKey);
      m.material = ghostBody ? (isMetal ? birdXrayMetalMat : birdXrayMat) : m.userData.solidMat;
    }
    for (const m of wingRightMeshes) {
      m.visible = st.layers.wingBaffle;
      m.material = st.xray ? birdXrayMat : m.userData.solidMat;
    }
    hingeKnuckle.visible = st.layers.wingBaffle;

    const showX = st.xray || isCompare;
    xrayLayers.edgeCuts.visible = st.xray && st.layers.edgeCuts;
    xrayLayers.copper.visible = st.xray && st.layers.copper;
    xrayLayers.silk.visible = st.xray && st.layers.silk;
    xrayLayers.keepout.visible = showX && st.layers.keepout;
    clearanceLine.material = isA ? alarmMat : safeClearMat;
    // Only show internal 4-bar linkage in X-Ray or Compare cutaway so it never pokes through solid walnut skin in Open/Detail!
    linkageGroup.visible = st.xray || isCompare;
  }

  function applyBlindsAndGlow() {
    const d = clamp(st.blinds, 0, 1);
    scene.background.copy(dayBg).lerp(nightBg, d);
    scene.fog.color.copy(scene.background);
    keyLight.intensity = 2.55 * (1 - 0.86 * d);
    keyLight.color.setHex(d > 0.65 ? 0xd9e4f2 : 0xfffaf2);
    hemiLight.intensity = 0.92 * (1 - 0.84 * d);
    rimLight.intensity = 0.75 * (1 - 0.72 * d);
    scene.environmentIntensity = 0.72 * (1 - 0.75 * d);

    // Warm 2200K LED emission during nod or open inspection
    const nodPulse = Math.max(0, Math.sin(st.nodPhase));
    const baseGlow = st.mode === 'closed' ? (0.35 + 0.65 * nodPulse) :
      st.mode === 'compare' && st.rev === 'A' ? 1.35 : 0.78;
    const boost = 1 + 1.8 * d;
    ledEmissiveMat.emissiveIntensity = baseGlow * (1.8 + 2.4 * d);
    wingWarmLight.intensity = baseGlow * 280 * boost;
    deskBounceLight.intensity = baseGlow * 120 * boost;
    wingWarmLight.position.set(8, 25.5, st.rev === 'A' ? 35.0 : 30.2);
  }

  function applyKinematics() {
    const lSt = evalLinkage(st.nodPhase);
    if (!lSt) return;
    // Rotate head around H=[-29, 45, 0] smoothly (13.8 deg total nod!)
    headPivot.rotation.z = -(lSt.nodNorm * 13.8) * DEG2RAD;

    // Position 4-bar linkage bars in real workshop mm
    for (const bar of barMeshes) {
      const p1 = lSt[bar.u], p2 = lSt[bar.v];
      if (!p1 || !p2) continue;
      const dx = p2[0] - p1[0], dy = p2[1] - p1[1];
      const len = Math.hypot(dx, dy);
      bar.mesh.scale.x = Math.max(1, len);
      bar.mesh.position.set((p1[0] + p2[0]) * 0.5, (p1[1] + p2[1]) * 0.5, bar.z);
      bar.mesh.rotation.z = Math.atan2(dy, dx);
    }
    servoHorn.rotation.y = st.nodPhase;

    // Rotate right wooden wing cleanly UPWARD like a gullwing hood around the dorsal brass hinge (full open clears 100% of PCB!)
    wingHinge.rotation.x = -(st.wingOpen * 116) * DEG2RAD;
  }

  function goToCamera(presetKey, instant = false) {
    const p = CAMERA_PRESETS[presetKey] || CAMERA_PRESETS.closed;
    if (instant) {
      camera.position.copy(p.pos);
      controls.target.copy(p.target);
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
      controls.update();
      st.camTween = null;
      return;
    }
    st.camTween = {
      t: 0, dur: 0.65,
      p0: camera.position.clone(), p1: p.pos.clone(),
      t0: controls.target.clone(), t1: p.target.clone(),
      f0: camera.fov, f1: p.fov
    };
  }

  // Clickable 3D component raycaster
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  function onPointerDown(e) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(pickables, false);
    if (hits.length && hits[0].object.userData.inspect) {
      onSelect(hits[0].object.userData.inspect);
    }
  }
  canvas.addEventListener('pointerdown', onPointerDown);

  let rafId = 0;
  let lastTs = performance.now();
  let disposed = false;

  function step(dt) {
    if (disposed) return;
    const h = Math.min(0.05, Math.max(0, dt));
    st.elapsed += h;

    // Smooth wing opening interpolation
    st.wingOpen += (st.wingOpenTarget - st.wingOpen) * Math.min(1, h * 9.5);
    if (Math.abs(st.wingOpen - st.wingOpenTarget) < 0.002) st.wingOpen = st.wingOpenTarget;

    if (st.nodPlaying) {
      st.nodPhase += h * 2.2;
      if (st.nodPhase >= Math.PI * 2) {
        st.nodPhase = 0;
        st.nodPlaying = false;
      }
    }

    if (st.camTween) {
      st.camTween.t = Math.min(1, st.camTween.t + h / st.camTween.dur);
      const u = 1 - Math.pow(1 - st.camTween.t, 3);
      camera.position.lerpVectors(st.camTween.p0, st.camTween.p1, u);
      controls.target.lerpVectors(st.camTween.t0, st.camTween.t1, u);
      camera.fov = st.camTween.f0 + (st.camTween.f1 - st.camTween.f0) * u;
      camera.updateProjectionMatrix();
      if (st.camTween.t >= 1) st.camTween = null;
    }

    applyKinematics();
    applyBlindsAndGlow();
    controls.update();
    renderer.render(scene, camera);
  }

  function resize(w, h, dpr = Math.min(window.devicePixelRatio || 1, 2)) {
    if (disposed || !w || !h) return;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }

  const ro = new ResizeObserver(entries => {
    const r = entries[0]?.contentRect;
    if (r) resize(Math.max(1, Math.round(r.width)), Math.max(1, Math.round(r.height)));
  });
  ro.observe(canvas);

  function loop(ts) {
    if (disposed) return;
    step((ts - lastTs) / 1000);
    lastTs = ts;
    rafId = requestAnimationFrame(loop);
  }

  updateVisibility();
  applyKinematics();
  applyBlindsAndGlow();
  resize(canvas.clientWidth || 1280, canvas.clientHeight || 720);
  rafId = requestAnimationFrame(loop);

  return {
    getState: () => ({
      mode: st.mode,
      rev: st.rev,
      mask: st.mask,
      blinds: st.blinds,
      wingOpenDeg: +(st.wingOpen * 75).toFixed(1),
      nodPhase: st.nodPhase,
      xray: st.xray,
      layers: { ...st.layers },
      memory: { ...renderer.info.memory }
    }),
    setMode: (mode, { instant = false } = {}) => {
      st.mode = mode;
      st.xray = mode === 'xray';
      if (mode === 'closed') { st.wingOpenTarget = 0; st.layers.wingBaffle = true; }
      else if (mode === 'open' || mode === 'detail') { st.wingOpenTarget = 1; st.layers.wingBaffle = true; }
      else if (mode === 'compare') { st.wingOpenTarget = 0.06; st.layers.wingBaffle = true; }
      else if (mode === 'xray') { st.wingOpenTarget = 0.14; }
      else if (mode === 'export') { st.wingOpenTarget = 1; }
      if (instant) st.wingOpen = st.wingOpenTarget;
      updateVisibility();
      goToCamera(mode, instant);
      step(0);
    },
    setRevision: (rev) => {
      st.rev = String(rev).toUpperCase() === 'A' ? 'A' : 'B';
      updateVisibility();
      step(0);
    },
    setMask: (mask) => {
      if (pcbMaskMaps[mask]) {
        st.mask = mask;
        pcbFaceMat.map = pcbMaskMaps[mask];
        pcbFaceMat.needsUpdate = true;
        step(0);
      }
    },
    setBlinds: (v) => {
      st.blinds = clamp(Number(v), 0, 1);
      step(0);
    },
    triggerNod: (phase = null) => {
      if (typeof phase === 'number') {
        st.nodPhase = phase;
        st.nodPlaying = false;
      } else {
        st.nodPhase = 0.05;
        st.nodPlaying = true;
      }
      step(0);
    },
    setLayer: (key, val) => {
      if (key in st.layers) {
        st.layers[key] = !!val;
        updateVisibility();
        step(0);
      }
    },
    setXray: (on) => {
      st.xray = !!on;
      updateVisibility();
      step(0);
    },
    setWingOpen: (frac) => {
      st.wingOpenTarget = st.wingOpen = clamp(Number(frac), 0, 1);
      updateVisibility();
      step(0);
    },
    step,
    resize,
    snapshot4K: () => {
      const prevW = canvas.clientWidth || 1280;
      const prevH = canvas.clientHeight || 720;
      resize(3840, 2160, 1);
      const url = canvas.toDataURL('image/png');
      resize(prevW, prevH);
      return url;
    },
    dispose: () => {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      controls.dispose();
      envRT.dispose();
      for (const g of trackedGeos) g.dispose();
      for (const m of trackedMats) m.dispose();
      for (const t of trackedTexs) t.dispose();
      trackedGeos.clear(); trackedMats.clear(); trackedTexs.clear();
      scene.clear();
      renderer.dispose();
    }
  };
}
