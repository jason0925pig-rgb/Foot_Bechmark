/* Interactive Pure-Static 3D Hill+Cobble Explorer powered by Three.js & vendored offline GLTFLoader/OrbitControls. */
import * as THREE from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';

const ZH = (document.documentElement.lang || '').startsWith('zh');
const T = (en, zh) => ZH ? zh : en;
const q = s => document.querySelector(s);

const FPS = 25;
const CAP_KPA = 1500;
const RAMP = [[243, 239, 249], [188, 170, 220], [128, 97, 180], [84, 39, 143], [45, 0, 75]];
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

function rampColor(v) {
  const t = Math.max(0, Math.min(1, v / CAP_KPA)) * (RAMP.length - 1);
  const i = Math.min(RAMP.length - 2, Math.floor(t)), f = t - i;
  const c = RAMP[i].map((a, j) => Math.round(a + (RAMP[i + 1][j] - a) * f));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

const rampEl = q('#rampBar');
if (rampEl) rampEl.style.background = `linear-gradient(90deg, ${[0, 0.25, 0.5, 0.75, 1].map(t => rampColor(t * CAP_KPA)).join(',')})`;

async function fetchJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url} (${r.status})`);
  return r.json();
}

/* ---------- 48-taxel ES-48P Canvas + GRF Chart ---------- */
let TAX = null;
function drawFeet(trail, k) {
  if (!TAX || !trail) return;
  const cv = q('#footCanvas');
  if (!cv) return;
  const g = cv.getContext('2d');
  g.clearRect(0, 0, cv.width, cv.height);
  const TX = TAX.taxels, L = TAX.insole_len_mm, Wd = TAX.insole_width_mm;
  const sc = Math.min((cv.height - 32) / L, (cv.width / 2 - 26) / Wd);
  const tl = trail.tl[k] || [], tr = trail.tr[k] || [];
  const cops = trail.cop[k] || [[null, null], [null, null]];
  const feet = [[T('Left foot', '左脚'), tl, 0, cv.width * 0.25, +1], [T('Right foot', '右脚'), tr, 1, cv.width * 0.75, -1]];
  for (const [label, arr, ci, cx, medDir] of feet) {
    const base = cv.height - 14;
    g.fillStyle = css('--ink-3') || '#64748b';
    g.font = '600 12px Inter, PingFang SC, Microsoft YaHei, sans-serif';
    g.textAlign = 'center';
    g.fillText(label, cx, 13);
    TX.forEach(([x, y, w, l], i) => {
      const v = arr[i] || 0;
      const px = cx + medDir * y * sc, py = base - x * sc;
      g.fillStyle = v > 0 ? rampColor(v) : (css('--surface-2') || '#f1f5f9');
      g.strokeStyle = css('--line') || '#cbd5e1';
      g.lineWidth = 1;
      g.fillRect(px - w * sc / 2, py - l * sc / 2, w * sc, l * sc);
      g.strokeRect(px - w * sc / 2, py - l * sc / 2, w * sc, l * sc);
    });
    const cop = cops[ci];
    if (cop && cop[0] !== null) {
      const px = cx + medDir * cop[1] * (Wd / 2) * sc, py = base - cop[0] * L * sc;
      g.fillStyle = '#e11d48';
      g.strokeStyle = '#ffffff';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(px, py, 5, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
  }
  const f1 = (a, d) => a.map(x => (x == null ? '–' : x.toFixed(d))).join(' / ');
  const grf = trail.grf[k] || [0, 0], area = trail.area[k] || [0, 0], peak = trail.peak[k] || [0, 0], rod = trail.rod[k] || [5, 5];
  q('#roPressure').innerHTML = `${T('GRF', '地面力')} <b>${f1(grf, 2)}</b> × ${T('BW', '体重')} · ${T('Area', '面积')} <b>${f1(area, 1)}</b> cm² · ${T('Peak', '峰值')} <b>${f1(peak, 0)}</b> kPa · ${T('Stiffness gear', '刚度行程')} <b>${f1(rod, 1)}</b> mm <span class="note">${T('(L / R)', '（左 / 右）')}</span>`;
}

function drawGrfChart(trail, onSeek) {
  const el = q('#grfChart');
  if (!el || !trail) return;
  const n = trail.n;
  const sum = trail.grf.map(a => (a[0] || 0) + (a[1] || 0));
  const lArr = trail.grf.map(a => a[0] || 0);
  const rArr = trail.grf.map(a => a[1] || 0);
  const mx = Math.max(2.6, ...sum);
  const X = i => 36 + i / Math.max(1, n - 1) * 584;
  const Y = v => 126 - v / mx * 104;
  const path = a => a.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join('');
  let s = `<svg viewBox="0 0 640 148" role="img" aria-label="${T('Vertical ground force (left / right)', '左/右脚竖直地面反力')}">`;
  s += `<text x="36" y="13" font-size="11.5" fill="var(--ink-3)">${T('Ground reaction force (× body weight): blue left, orange right', '地面竖直反力（× 体重）：蓝色左脚 · 橙色右脚')}</text>`;
  for (const t of [0, 1, 2, 3].filter(v => v <= mx)) {
    s += `<line x1="36" x2="620" y1="${Y(t)}" y2="${Y(t)}" stroke="var(--line)"/><text x="30" y="${Y(t) + 4}" font-size="10.5" text-anchor="end" fill="var(--ink-3)">${t}</text>`;
  }
  s += `<path d="${path(lArr)}" fill="none" stroke="var(--soft)" stroke-width="1.8" opacity="0.9"/>`;
  s += `<path d="${path(rArr)}" fill="none" stroke="var(--rigid)" stroke-width="1.8" opacity="0.9"/>`;
  s += `<line id="grfCursor3d" x1="36" x2="36" y1="18" y2="128" stroke="var(--ink)" stroke-width="1.6"/>`;
  s += `<text x="36" y="143" font-size="10.5" fill="var(--ink-3)">0 s</text><text x="620" y="143" font-size="10.5" text-anchor="end" fill="var(--ink-3)">${((n - 1) * trail.dt).toFixed(1)} s</text></svg>`;
  el.innerHTML = s;
  el.querySelector('svg').addEventListener('click', e => {
    const r = e.currentTarget.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, ((e.clientX - r.left) / r.width * 640 - 36) / 584));
    onSeek(Math.round(frac * (n - 1)));
  });
}

/* ---------- Main 3D Three.js Explorer ---------- */
async function initExplorer3D() {
  const wrap = q('#canvas3dWrap');
  if (!wrap) return;
  const loaderMask = q('#load3dMask');

  try {
    const [taxData, indexData, rigData, stonesData, hmData] = await Promise.all([
      fetchJSON('data/es48p_cad_taxels.json'),
      fetchJSON('data/explorer3d/index.json'),
      fetchJSON('data/explorer3d/r1_rig.json'),
      fetchJSON('data/explorer3d/hill_stones.json'),
      fetchJSON('data/explorer3d/hill_heightmap.json'),
    ]);
    TAX = taxData;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(wrap.clientWidth, wrap.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.domElement.className = 'gl';
    wrap.prepend(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#1a2639');
    scene.fog = new THREE.Fog('#1a2639', 16, 42);

    const camera = new THREE.PerspectiveCamera(44, wrap.clientWidth / wrap.clientHeight, 0.05, 80);
    camera.position.set(-2.3, 1.85, 2.25);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minDistance = 0.55;
    controls.maxDistance = 14.0;
    controls.target.set(0.3, 0.55, 0);

    // Three.js balanced studio+daylight lighting
    scene.add(new THREE.AmbientLight(0xffffff, 0.55));
    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x475569, 0.95));
    const sun = new THREE.DirectionalLight(0xfffbeb, 2.1);
    sun.position.set(5.5, 9.0, 4.0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 25;
    const dCam = 7.5;
    sun.shadow.camera.left = -dCam; sun.shadow.camera.right = dCam;
    sun.shadow.camera.top = dCam; sun.shadow.camera.bottom = -dCam;
    sun.shadow.bias = -0.0005;
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0x93c5fd, 0.55);
    fill.position.set(-5, 4, -5);
    scene.add(fill);

    // MuJoCo Z-up container inside Three.js Y-up space
    const mjWorld = new THREE.Group();
    mjWorld.rotation.x = -Math.PI / 2;
    scene.add(mjWorld);

    const gltfLoader = new GLTFLoader();
    const loadGLB = url => new Promise((res, rej) => gltfLoader.load(url, res, undefined, rej));

    const [groundGltf, cobbleGltf, robotGltf] = await Promise.all([
      loadGLB('media/3d/hill_ground.glb'),
      loadGLB('media/3d/hill_cobbles.glb'),
      loadGLB('media/3d/r1_3x4_parts.glb'),
    ]);

    // 1. Hill smooth terrain mesh (ensure crisp computed normals for vertex-colored shading)
    const rayTargets = [];
    groundGltf.scene.traverse(obj => {
      if (obj.isMesh) {
        if (!obj.geometry.attributes.normal) obj.geometry.computeVertexNormals();
        obj.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.04, side: THREE.DoubleSide });
        obj.receiveShadow = true;
        rayTargets.push(obj);
      }
    });
    mjWorld.add(groundGltf.scene);

    // 2. Instanced 3,543 cobbles across 12 prototypes (compute normals on each prototype)
    const protoMeshes = {};
    cobbleGltf.scene.traverse(obj => {
      if (obj.isMesh) {
        const pname = obj.name.startsWith('proto_') ? obj.name : (obj.parent?.name || '');
        if (pname.startsWith('proto_')) {
          obj.geometry.computeVertexNormals();
          protoMeshes[parseInt(pname.split('_')[1], 10)] = obj.geometry;
        }
      }
    });
    const byProto = Array.from({ length: 12 }, () => []);
    for (const s of stonesData) byProto[s[0]].push(s);
    const dummyM = new THREE.Matrix4(), dummyP = new THREE.Vector3(), dummyQ = new THREE.Quaternion(), dummyS = new THREE.Vector3(1, 1, 1), dummyC = new THREE.Color();
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.74, metalness: 0.05 });
    byProto.forEach((arr, pi) => {
      if (!arr.length || !protoMeshes[pi]) return;
      const im = new THREE.InstancedMesh(protoMeshes[pi], stoneMat, arr.length);
      im.castShadow = true;
      im.receiveShadow = true;
      arr.forEach((s, i) => {
        dummyP.set(s[1], s[2], s[3]);
        dummyQ.set(s[4], s[5], s[6], s[7]);
        dummyM.compose(dummyP, dummyQ, dummyS);
        im.setMatrixAt(i, dummyM);
        dummyC.setRGB(s[8] / 255, s[9] / 255, s[10] / 255, THREE.SRGBColorSpace);
        im.setColorAt(i, dummyC);
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      mjWorld.add(im);
      rayTargets.push(im);
    });

    // 3. Build articulated Unitree R1 + SoftFoot 3x4 skeleton
    const bodyGroups = {};
    const jointNodes = {};
    for (const n of rigData.nodes) {
      const grp = new THREE.Group();
      grp.name = n.name;
      grp.position.set(n.pos[0], n.pos[1], n.pos[2]);
      grp.quaternion.set(n.quat_xyzw[0], n.quat_xyzw[1], n.quat_xyzw[2], n.quat_xyzw[3]);
      grp.userData.baseQuat = grp.quaternion.clone();
      if (n.axis) grp.userData.axis = new THREE.Vector3(n.axis[0], n.axis[1], n.axis[2]).normalize();
      bodyGroups[n.name] = grp;
      if (n.joint) jointNodes[n.joint] = grp;
    }
    for (const n of rigData.nodes) {
      if (n.parent === 'world') mjWorld.add(bodyGroups[n.name]);
      else if (bodyGroups[n.parent]) bodyGroups[n.parent].add(bodyGroups[n.name]);
    }
    const pelvisNode = bodyGroups['pelvis_link'];

    const variantParts = { v1: [], v2: [], coil: [], base: [] };
    robotGltf.scene.traverse(obj => {
      if (!obj.isMesh) return;
      const partName = obj.name.startsWith('part__') ? obj.name : (obj.parent?.name?.startsWith('part__') ? obj.parent.name : '');
      if (!partName) return;
      const [, ancName, variantTag, mkey] = partName.split('__');
      const targetBody = bodyGroups[ancName];
      if (!targetBody) return;
      const meshClone = new THREE.Mesh(obj.geometry, obj.material);
      meshClone.castShadow = true;
      meshClone.receiveShadow = true;
      targetBody.add(meshClone);
      if (mkey && mkey.includes('coil')) variantParts.coil.push(meshClone);
      else if (variantTag === 'v1') variantParts.v1.push(meshClone);
      else if (variantTag === 'v2') variantParts.v2.push(meshClone);
      else variantParts.base.push(meshClone);
    });

    let curShell = 'v1';
    function setShellVariant(v) {
      curShell = v;
      variantParts.v1.forEach(m => { m.visible = (v === 'v1'); });
      variantParts.v2.forEach(m => { m.visible = (v === 'v2'); });
      variantParts.coil.forEach(m => {
        const isV2 = m.material?.name?.includes('v2');
        m.visible = (v === 'v2' ? isV2 : !isV2);
      });
    }
    setShellVariant('v1');

    // 4. Glowing 3D target beacon & path ribbon inside mjWorld
    const beaconGroup = new THREE.Group();
    const ringGeo = new THREE.RingGeometry(0.16, 0.23, 36);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    const poleMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.50, 12),
      new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.65 })
    );
    poleMesh.rotation.x = Math.PI / 2;
    poleMesh.position.z = 0.25;
    const orbMesh = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    orbMesh.position.z = 0.56;
    beaconGroup.add(ringMesh, poleMesh, orbMesh);
    mjWorld.add(beaconGroup);

    const pathMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 });
    let pathLine = null;
    function updatePathLine(trail) {
      if (pathLine) { mjWorld.remove(pathLine); pathLine.geometry.dispose(); pathLine = null; }
      if (!trail || !trail.p || trail.p.length < 2) return;
      const pts = trail.p.map(p => new THREE.Vector3(p[0], p[1], heightAtWorld(p[0], p[1]) + 0.025));
      pathLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), pathMat);
      mjWorld.add(pathLine);
    }

    function heightAtWorld(wx, wy) {
      const [x0, x1, y0, y1] = hmData.bounds_m, n = hmData.grid_n;
      const ix = Math.max(0, Math.min(n - 1, Math.round((wx - x0) / (x1 - x0) * (n - 1))));
      const iy = Math.max(0, Math.min(n - 1, Math.round((wy - y0) / (y1 - y0) * (n - 1))));
      return (hmData.z_cm[iy][ix] || 0) / 100.0;
    }

    // 5. Playback & Idle Blend State
    const trailCache = {};
    async function loadTrail(url) {
      if (!trailCache[url]) trailCache[url] = await fetchJSON(url);
      return trailCache[url];
    }
    const idleTrail = await loadTrail(indexData.idle);

    let curSpeed = 'run';
    let curPoint = indexData.points[0];
    let curTrail = null;
    let mode = 'trail'; // 'trail' | 'idle'
    let playing = true;
    let followCam = true;
    let frameFloat = 0;
    let lastTime = performance.now();
    let idleAnchor = { x: 0, y: 0, zGround: 0, yaw: 0 };
    let blendState = null; // { fromP, fromJ, t, dur }
    const lastPelvisWorld = new THREE.Vector3();
    let hasPrevPelvis = false;

    const slider = q('#scrubber3d');
    const timeLab = q('#time3dLab');
    const playBtn = q('#btnPlay3d');
    const tmpQ = new THREE.Quaternion(), rotAxisQ = new THREE.Quaternion(), qYaw = new THREE.Quaternion();
    const eulerZ = new THREE.Euler(0, 0, 0, 'XYZ');

    function getCurrentPose(tr, fIdx, anchorOverride = null) {
      const i0 = Math.max(0, Math.min(tr.n - 1, Math.floor(fIdx)));
      const i1 = Math.min(tr.n - 1, i0 + 1);
      const a = Math.max(0, Math.min(1, fIdx - i0));
      const p0 = tr.p[i0], p1 = tr.p[i1];
      const pos = new THREE.Vector3(
        p0[0] + (p1[0] - p0[0]) * a,
        p0[1] + (p1[1] - p0[1]) * a,
        p0[2] + (p1[2] - p0[2]) * a
      );
      const q0 = new THREE.Quaternion(p0[4], p0[5], p0[6], p0[3]);
      const q1 = new THREE.Quaternion(p1[4], p1[5], p1[6], p1[3]);
      q0.slerp(q1, a);
      if (anchorOverride) {
        qYaw.setFromEuler(eulerZ.set(0, 0, anchorOverride.yaw));
        pos.applyQuaternion(qYaw);
        pos.x += anchorOverride.x;
        pos.y += anchorOverride.y;
        pos.z += anchorOverride.zGround;
        q0.premultiply(qYaw);
      }
      const j0 = tr.j[i0], j1 = tr.j[i1];
      const j = j0.map((v, idx) => v + (j1[idx] - v) * a);
      return { pos, quat: q0, j };
    }

    function applyPose(pose) {
      const prevWorld = new THREE.Vector3();
      pelvisNode.getWorldPosition(prevWorld);

      pelvisNode.position.copy(pose.pos);
      pelvisNode.quaternion.copy(pose.quat);
      rigData.joints.forEach((jn, idx) => {
        const node = jointNodes[jn];
        if (!node) return;
        rotAxisQ.setFromAxisAngle(node.userData.axis, pose.j[idx]);
        node.quaternion.copy(node.userData.baseQuat).multiply(rotAxisQ);
      });
      pelvisNode.updateMatrixWorld(true);

      const newWorld = new THREE.Vector3();
      pelvisNode.getWorldPosition(newWorld);
      if (followCam && hasPrevPelvis) {
        const delta = newWorld.clone().sub(lastPelvisWorld);
        controls.target.add(delta);
        camera.position.add(delta);
      }
      lastPelvisWorld.copy(newWorld);
      hasPrevPelvis = true;
    }

    function updateTelemetryUI(k) {
      const tr = mode === 'idle' ? idleTrail : curTrail;
      if (!tr) return;
      drawFeet(tr, k);
      const cl = q('#grfCursor3d');
      if (cl) {
        const x = 36 + k / Math.max(1, tr.n - 1) * 584;
        cl.setAttribute('x1', x);
        cl.setAttribute('x2', x);
      }
      if (slider) { slider.max = Math.max(1, tr.n - 1); slider.value = k; }
      if (timeLab) timeLab.textContent = `${(k * tr.dt).toFixed(1)} / ${((tr.n - 1) * tr.dt).toFixed(1)} s`;
      const stat = mode === 'idle'
        ? T('Standing in place (Right-click halt)', '原地站立平衡（右键已取消目标）')
        : `${T('Target', '目标点')} #${curPoint.id.slice(1)} (${curPoint.xy[0]}, ${curPoint.xy[1]} m) · ${curSpeed === 'run' ? T('Run 1.45 m/s', '快跑 1.45 m/s') : T('Walk 0.70 m/s', '慢走 0.70 m/s')} · ${T('Speed', '当前')} ${(tr.v[k] || 0).toFixed(2)} m/s`;
      q('#status3d').textContent = stat;
      drawMinimap();
    }

    async function selectPoint(pt, resetFrame = true) {
      curPoint = pt;
      mode = 'trail';
      blendState = null;
      beaconGroup.visible = true;
      beaconGroup.position.set(pt.xy[0], pt.xy[1], pt.z_m + 0.02);
      const meta = pt.speeds[curSpeed];
      curTrail = await loadTrail(meta.file);
      updatePathLine(curTrail);
      drawGrfChart(curTrail, i => { playing = false; playBtn.textContent = '▶'; frameFloat = i; applyPose(getCurrentPose(curTrail, i)); updateTelemetryUI(i); });
      if (resetFrame) frameFloat = 0;
      playing = true;
      if (playBtn) playBtn.textContent = '❚❚';
      const pose = getCurrentPose(curTrail, Math.floor(frameFloat));
      if (followCam) {
        hasPrevPelvis = false;
        applyPose(pose);
        controls.target.set(pose.pos.x, pose.pos.z, -pose.pos.y);
      } else {
        applyPose(pose);
      }
      updateTelemetryUI(Math.floor(frameFloat));
    }

    function cancelToIdle() {
      if (mode === 'idle') return;
      const snapshot = getCurrentPose(curTrail || idleTrail, frameFloat);
      // Extract yaw around world Z from snapshot pelvis quat
      const fwd = new THREE.Vector3(1, 0, 0).applyQuaternion(snapshot.quat);
      const yaw = Math.atan2(fwd.y, fwd.x);
      idleAnchor = { x: snapshot.pos.x, y: snapshot.pos.y, zGround: heightAtWorld(snapshot.pos.x, snapshot.pos.y), yaw };
      blendState = { from: snapshot, elapsed: 0, dur: 0.28 };
      mode = 'idle';
      beaconGroup.visible = false;
      if (pathLine) pathLine.visible = false;
      frameFloat = 0;
      playing = true;
      if (playBtn) playBtn.textContent = '❚❚';
      drawGrfChart(idleTrail, i => { frameFloat = i; });
      updateTelemetryUI(0);
    }

    // 6. Minimap Setup (top-right radar aligned with ±6.5m)
    const mmCv = q('#minimapCanvas');
    const mmCtx = mmCv ? mmCv.getContext('2d') : null;
    const mmImg = new Image();
    mmImg.src = 'data/explorer3d/hill_topdown.png';
    mmImg.decode().then(() => drawMinimap()).catch(() => {});

    const W2MM = (x, y) => {
      const [x0, x1, y0, y1] = indexData.bounds_m;
      return [(x - x0) / (x1 - x0) * mmCv.width, (y1 - y) / (y1 - y0) * mmCv.height];
    };
    const MM2W = (u, v) => {
      const [x0, x1, y0, y1] = indexData.bounds_m;
      return [x0 + u / mmCv.width * (x1 - x0), y1 - v / mmCv.height * (y1 - y0)];
    };

    function drawMinimap() {
      if (!mmCtx || !mmCv) return;
      mmCtx.clearRect(0, 0, mmCv.width, mmCv.height);
      if (mmImg.complete && mmImg.naturalWidth) mmCtx.drawImage(mmImg, 0, 0, mmCv.width, mmCv.height);
      if (curTrail && mode === 'trail') {
        mmCtx.strokeStyle = '#38bdf8';
        mmCtx.lineWidth = 2;
        mmCtx.beginPath();
        curTrail.p.forEach((p, idx) => { const [u, v] = W2MM(p[0], p[1]); idx ? mmCtx.lineTo(u, v) : mmCtx.moveTo(u, v); });
        mmCtx.stroke();
      }
      for (const p of indexData.points) {
        const [u, v] = W2MM(p.xy[0], p.xy[1]);
        const on = (mode === 'trail' && curPoint && p.id === curPoint.id);
        mmCtx.beginPath();
        mmCtx.arc(u, v, on ? 5.5 : 3.0, 0, Math.PI * 2);
        mmCtx.fillStyle = on ? '#22c55e' : 'rgba(255,255,255,0.85)';
        mmCtx.fill();
        mmCtx.lineWidth = on ? 2 : 1;
        mmCtx.strokeStyle = '#0f172a';
        mmCtx.stroke();
      }
      // Robot current position dot
      const tr = mode === 'idle' ? idleTrail : curTrail;
      if (tr) {
        const k = Math.max(0, Math.min(tr.n - 1, Math.floor(frameFloat)));
        const px = mode === 'idle' ? idleAnchor.x : tr.p[k][0];
        const py = mode === 'idle' ? idleAnchor.y : tr.p[k][1];
        const [ru, rv] = W2MM(px, py);
        mmCtx.beginPath();
        mmCtx.arc(ru, rv, 5, 0, Math.PI * 2);
        mmCtx.fillStyle = '#ef4444';
        mmCtx.fill();
        mmCtx.strokeStyle = '#fff';
        mmCtx.lineWidth = 1.5;
        mmCtx.stroke();
      }
    }

    function nearestPoint(wx, wy) {
      let best = indexData.points[0], bd = 1e9;
      for (const p of indexData.points) {
        const d = Math.hypot(p.xy[0] - wx, p.xy[1] - wy);
        if (d < bd) { bd = d; best = p; }
      }
      return best;
    }

    if (mmCv) {
      mmCv.addEventListener('click', e => {
        const r = mmCv.getBoundingClientRect();
        const [wx, wy] = MM2W((e.clientX - r.left) / r.width * mmCv.width, (e.clientY - r.top) / r.height * mmCv.height);
        selectPoint(nearestPoint(wx, wy), true);
      });
    }

    // 7. 3D Canvas Left-Click Navigation + Right-Click Cancel
    const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2();
    let downX = 0, downY = 0;
    renderer.domElement.addEventListener('pointerdown', e => { downX = e.clientX; downY = e.clientY; });
    renderer.domElement.addEventListener('pointerup', e => {
      if (e.button === 2) return;
      if (e.button === 0 && Math.hypot(e.clientX - downX, e.clientY - downY) < 6) {
        const r = renderer.domElement.getBoundingClientRect();
        ndc.x = ((e.clientX - r.left) / r.width) * 2 - 1;
        ndc.y = -((e.clientY - r.top) / r.height) * 2 + 1;
        raycaster.setFromCamera(ndc, camera);
        const hits = raycaster.intersectObjects(rayTargets, false);
        if (hits.length) {
          const localHit = mjWorld.worldToLocal(hits[0].point.clone());
          selectPoint(nearestPoint(localHit.x, localHit.y), true);
        }
      }
    });
    renderer.domElement.addEventListener('contextmenu', e => { e.preventDefault(); cancelToIdle(); });

    // HUD buttons
    wrap.querySelectorAll('[data-shell]').forEach(b => b.addEventListener('click', () => {
      wrap.querySelectorAll('[data-shell]').forEach(x => x.classList.toggle('on', x === b));
      setShellVariant(b.dataset.shell);
    }));
    wrap.querySelectorAll('[data-spd]').forEach(b => b.addEventListener('click', () => {
      wrap.querySelectorAll('[data-spd]').forEach(x => x.classList.toggle('on', x === b));
      curSpeed = b.dataset.spd;
      if (curPoint) selectPoint(curPoint, true);
    }));
    q('#btnFollow3d').addEventListener('click', e => { followCam = !followCam; e.target.classList.toggle('on', followCam); });
    q('#btnStop3d').addEventListener('click', () => cancelToIdle());
    playBtn.addEventListener('click', () => {
      if (mode === 'trail' && curTrail && frameFloat >= curTrail.n - 1) frameFloat = 0;
      playing = !playing;
      playBtn.textContent = playing ? '❚❚' : '▶';
    });
    slider.addEventListener('input', () => {
      playing = false;
      playBtn.textContent = '▶';
      frameFloat = +slider.value;
      const tr = mode === 'idle' ? idleTrail : curTrail;
      applyPose(getCurrentPose(tr, frameFloat, mode === 'idle' ? idleAnchor : null));
      updateTelemetryUI(Math.floor(frameFloat));
    });

    // Resize handling
    new ResizeObserver(() => {
      if (!wrap.clientWidth || !wrap.clientHeight) return;
      camera.aspect = wrap.clientWidth / wrap.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(wrap.clientWidth, wrap.clientHeight);
    }).observe(wrap);

    // Start at p16 (3.5m mid ring) so user immediately sees vibrant cobble navigation
    await selectPoint(indexData.points[14] || indexData.points[0], true);
    if (loaderMask) loaderMask.classList.add('done');

    // Animation loop
    let prevUiFrame = -1;
    function animate(now) {
      requestAnimationFrame(animate);
      const dt = Math.min(0.08, (now - lastTime) / 1000);
      lastTime = now;

      // Beacon pulse animation
      if (beaconGroup.visible) {
        const s = 1.0 + 0.14 * Math.sin(now * 0.005);
        ringMesh.scale.set(s, s, 1);
        orbMesh.position.z = 0.56 + 0.05 * Math.sin(now * 0.006);
      }

      const tr = mode === 'idle' ? idleTrail : curTrail;
      if (tr) {
        if (playing) {
          frameFloat += dt * FPS;
          if (frameFloat >= tr.n - 1) {
            if (mode === 'idle') frameFloat = frameFloat % Math.max(1, tr.n - 1);
            else frameFloat = tr.n - 1; // Pause gently on target once reached! (Replay/loop when clicked again or user hits play)
          }
          if (mode === 'trail' && frameFloat >= tr.n - 1) {
            // Seamlessly restart loop after short target hold? Better hold briefly or loop after 1.5s, or stay at goal!
            // Keep looping gently after arrival? Wait: holding or looping cleanly; let's loop seamlessly if playing from start when Play pressed, or hold at arrival until user clicks new point/Play!
            playing = false;
            playBtn.textContent = '▶';
          }
        }
        let targetPose = getCurrentPose(tr, frameFloat, mode === 'idle' ? idleAnchor : null);
        if (blendState) {
          blendState.elapsed += dt;
          const b = Math.min(1, blendState.elapsed / blendState.dur);
          targetPose = {
            pos: blendState.from.pos.clone().lerp(targetPose.pos, b),
            quat: blendState.from.quat.clone().slerp(targetPose.quat, b),
            j: blendState.from.j.map((v, idx) => v + (targetPose.j[idx] - v) * b),
          };
          if (b >= 1) blendState = null;
        }
        applyPose(targetPose);
        const k = Math.floor(frameFloat);
        if (k !== prevUiFrame) {
          prevUiFrame = k;
          updateTelemetryUI(k);
        }
      }

      controls.update();
      renderer.render(scene, camera);
    }
    requestAnimationFrame(animate);
  } catch (err) {
    console.error('Explorer3D init error:', err);
    if (loaderMask) loaderMask.textContent = T('3D scene failed to load: ', '3D 场景加载失败：') + err.message;
  }
}

initExplorer3D();
