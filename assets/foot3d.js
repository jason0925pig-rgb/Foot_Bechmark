/* Interactive Articulated SoftFoot 3x4 Viewer with Real-Time MuJoCo Pushrod DOF Control */
import * as THREE from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';

const ZH = (document.documentElement.lang || '').startsWith('zh');
const T = (en, zh) => ZH ? zh : en;
const q = s => document.querySelector(s);

function buildHelixTube(p0, p1, turns, rad = 0.00086, meanR = 0.0049, segsPerTurn = 14) {
  const ax = p1.clone().sub(p0);
  const L = Math.max(ax.length(), 1e-5);
  ax.normalize();
  const ref = Math.abs(ax.x) < 0.8 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const rt = ref.clone().addScaledVector(ax, -ref.dot(ax)).normalize();
  const fr = new THREE.Vector3().crossVectors(ax, rt).normalize();

  const total = Math.max(16, Math.round(turns * segsPerTurn));
  const pts = [];
  const ef = 0.5 / turns;
  for (let i = 0; i <= total; i++) {
    const tu = i / total;
    const ph = tu * Math.PI * 2 * turns;
    const lp = Math.max(0, Math.min(ef, tu)) + Math.max(0, Math.min(ef, tu - 1 + ef));
    const tax = (tu - 0.65 * lp) / Math.max(0.1, 1 - 1.3 * ef);
    const pt = p0.clone()
      .addScaledVector(ax, rad + Math.max(L - 2 * rad, 0) * tax)
      .addScaledVector(rt, meanR * Math.cos(ph))
      .addScaledVector(fr, meanR * Math.sin(ph));
    pts.push(pt);
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, total, rad, 6, false);
}

function makeCableGroup(color, radius, maxSegs = 20) {
  const geom = new THREE.CylinderGeometry(radius, radius, 1.0, 8, 1);
  const mat = new THREE.MeshStandardMaterial({ color, metalness: 0.45, roughness: 0.35 });
  const im = new THREE.InstancedMesh(geom, mat, maxSegs);
  im.count = 0;
  im.frustumCulled = false;
  return im;
}

const _upAxis = new THREE.Vector3(0, 1, 0);
const _tmpDir = new THREE.Vector3();
const _tmpMid = new THREE.Vector3();
const _tmpQ = new THREE.Quaternion();
const _tmpS = new THREE.Vector3();
const _tmpM = new THREE.Matrix4();
const _pI0 = new THREE.Vector3();
const _pI1 = new THREE.Vector3();

function updateCableMesh(im, a0, a1, alpha) {
  const nPts = Math.floor(a0.length / 3);
  const segs = Math.max(0, Math.min(im.instanceMatrix.count, nPts - 1));
  im.count = segs;
  for (let s = 0; s < segs; s++) {
    const i = s * 3;
    const j = (s + 1) * 3;
    _pI0.set(a0[i] + (a1[i] - a0[i]) * alpha, a0[i + 1] + (a1[i + 1] - a0[i + 1]) * alpha, a0[i + 2] + (a1[i + 2] - a0[i + 2]) * alpha);
    _pI1.set(a0[j] + (a1[j] - a0[j]) * alpha, a0[j + 1] + (a1[j + 1] - a0[j + 1]) * alpha, a0[j + 2] + (a1[j + 2] - a0[j + 2]) * alpha);
    _tmpDir.subVectors(_pI1, _pI0);
    const len = _tmpDir.length();
    if (len < 1e-6) {
      _tmpS.set(0, 0, 0);
      _tmpM.compose(_pI0, _tmpQ, _tmpS);
    } else {
      _tmpDir.divideScalar(len);
      _tmpMid.addVectors(_pI0, _pI1).multiplyScalar(0.5);
      _tmpQ.setFromUnitVectors(_upAxis, _tmpDir);
      _tmpS.set(1, len, 1);
      _tmpM.compose(_tmpMid, _tmpQ, _tmpS);
    }
    im.setMatrixAt(s, _tmpM);
  }
  im.instanceMatrix.needsUpdate = true;
}

async function initFootInspector() {
  const box = q('#mvBox');
  if (!box) return;

  box.innerHTML = `<div class="loadmask" id="mvLoadMask">${T('Loading articulated 3D foot…', '正在加载 3×4 可动机械足模型…')}</div>`;
  const mask = q('#mvLoadMask');

  try {
    const [sweepRes, gltf] = await Promise.all([
      fetch('data/foot_dof_sweep.json').then(r => { if (!r.ok) throw new Error(`sweep (${r.status})`); return r.json(); }),
      new Promise((res, rej) => new GLTFLoader().load('media/3d/softfoot_3x4_rigged.glb', res, undefined, rej)),
    ]);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(box.clientWidth || 540, box.clientHeight || 390);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.domElement.className = 'gl';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    box.prepend(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, (box.clientWidth || 540) / (box.clientHeight || 390), 0.02, 10);
    camera.position.set(0.24, 0.14, 0.28);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 0.16;
    controls.maxDistance = 0.72;
    controls.autoRotate = false;
    controls.autoRotateSpeed = 1.3;
    controls.target.set(0.03, -0.045, 0.0);

    // Studio lighting for crisp metallic & rubber separation
    scene.add(new THREE.AmbientLight(0xffffff, 0.65));
    scene.add(new THREE.HemisphereLight(0xf0f9ff, 0x334155, 1.0));
    const key = new THREE.DirectionalLight(0xfffcf5, 2.2);
    key.position.set(0.6, 1.2, 0.7);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 0.1;
    key.shadow.camera.far = 3.0;
    key.shadow.camera.left = -0.35; key.shadow.camera.right = 0.35;
    key.shadow.camera.top = 0.35; key.shadow.camera.bottom = -0.35;
    key.shadow.bias = -0.0005;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x7dd3fc, 0.95);
    rim.position.set(-0.6, 0.4, -0.6);
    scene.add(rim);
    const under = new THREE.DirectionalLight(0xe2e8f0, 0.55);
    under.position.set(0.1, -0.8, 0.3);
    scene.add(under);

    // Subtle bench shadow disc + micro grid under the foot
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(0.22, 48),
      new THREE.ShadowMaterial({ opacity: 0.24 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0.025, -0.095, 0);
    floor.receiveShadow = true;
    scene.add(floor);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.148, 0.151, 64),
      new THREE.MeshBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.22, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0.025, -0.095, 0);
    scene.add(ring);

    const mjFoot = new THREE.Group();
    mjFoot.rotation.x = -Math.PI / 2;
    scene.add(mjFoot);

    // Create 1 Group per body
    const bodyGroups = {};
    for (const bname of sweepRes.bodies) {
      const grp = new THREE.Group();
      grp.name = bname;
      mjFoot.add(grp);
      bodyGroups[bname] = grp;
    }

    const partsByVar = { v1: [], v2: [], v1Ghost: [] };
    gltf.scene.traverse(obj => {
      if (!obj.isMesh) return;
      const pname = obj.name.startsWith('foot__') ? obj.name : (obj.parent?.name?.startsWith('foot__') ? obj.parent.name : '');
      if (!pname) return;
      const [, bname, variant, mkey] = pname.split('__');
      const parentGrp = bodyGroups[bname];
      if (!parentGrp) return;

      const mat = obj.material.clone();
      const mesh = new THREE.Mesh(obj.geometry, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parentGrp.add(mesh);

      if (variant === 'v1') {
        partsByVar.v1.push(mesh);
        // Translucent ghost copy of V1 outer shell for X-Ray internal inspection
        const gm = mat.clone();
        gm.transparent = true;
        gm.opacity = mkey.includes('visor') ? 0.14 : 0.18;
        gm.depthWrite = false;
        const gmesh = new THREE.Mesh(obj.geometry, gm);
        parentGrp.add(gmesh);
        partsByVar.v1Ghost.push(gmesh);
      } else if (variant === 'v2') {
        partsByVar.v2.push(mesh);
      }
    });

    // Dynamic helical coils (A1, A3: 6.5 turns; C2: 4.5 turns)
    const springDefs = {
      support_A1: { turns: 6.5, colorV1: 0x38bdf8, colorV2: 0xf59e0b },
      support_A3: { turns: 6.5, colorV1: 0x38bdf8, colorV2: 0xf59e0b },
      support_C2: { turns: 4.5, colorV1: 0x0ea5e9, colorV2: 0xd97706 },
    };
    const springMeshes = {};
    for (const [sn, sd] of Object.entries(springDefs)) {
      const mat = new THREE.MeshStandardMaterial({ color: sd.colorV1, metalness: 0.78, roughness: 0.22 });
      const sm = new THREE.Mesh(new THREE.BufferGeometry(), mat);
      sm.castShadow = true;
      mjFoot.add(sm);
      springMeshes[sn] = sm;
    }

    // Dynamic 3D tendon & drive cables rendered directly from MuJoCo wrap_xpos paths
    const tendonLines = {};
    const tendonSpecs = {
      tendon_1: [0xf59e0b, 0.00105, 18],
      tendon_2: [0xf59e0b, 0.00105, 18],
      tendon_3: [0xf59e0b, 0.00105, 18],
      ok03_drive_cable: [0x38bdf8, 0.00125, 8],
      ok03_return: [0x94a3b8, 0.00085, 4],
      wire_1_L: [0x64748b, 0.0006, 12], wire_1_R: [0x64748b, 0.0006, 12],
      wire_2_L: [0x64748b, 0.0006, 12], wire_2_R: [0x64748b, 0.0006, 12],
      wire_3_L: [0x64748b, 0.0006, 12], wire_3_R: [0x64748b, 0.0006, 12],
      rubber_band_1: [0x1e293b, 0.00125, 8],
      rubber_band_2: [0x1e293b, 0.00125, 8],
      rubber_band_3: [0x1e293b, 0.00125, 8],
    };
    const cableGroup = new THREE.Group();
    mjFoot.add(cableGroup);
    for (const [tn, [col, rad, maxS]] of Object.entries(tendonSpecs)) {
      const im = makeCableGroup(col, rad, maxS);
      cableGroup.add(im);
      tendonLines[tn] = im;
    }

    // Quick view mode switcher
    let curMode = 'v1'; // 'v1' | 'v2' | 'xray'
    function setMode(m) {
      curMode = m;
      partsByVar.v1.forEach(x => { x.visible = (m === 'v1'); });
      partsByVar.v2.forEach(x => { x.visible = (m === 'v2'); });
      partsByVar.v1Ghost.forEach(x => { x.visible = (m === 'xray'); });
      for (const [sn, sm] of Object.entries(springMeshes)) {
        sm.material.color.setHex(m === 'v2' ? springDefs[sn].colorV2 : springDefs[sn].colorV1);
      }
      document.querySelectorAll('#mvSeg button[data-edition]').forEach(b => {
        b.classList.toggle('on', b.dataset.edition === m);
      });
    }

    // Wireframe HUD overlay button inside #mvBox (orbit reset & xray quick toggle + angle hint)
    const hud = document.createElement('div');
    hud.className = 'mv-hud';
    hud.innerHTML = `<button type="button" id="mvAutoRot">${T('Auto Spin', '旋转')}</button><button type="button" id="mvSideCam">${T('Side Profile', '侧视剖面')}</button><button type="button" id="mvIsoCam">${T('3/4 View', '默认视角')}</button>`;
    box.appendChild(hud);
    q('#mvAutoRot').addEventListener('click', e => {
      controls.autoRotate = !controls.autoRotate;
      e.target.classList.toggle('on', controls.autoRotate);
    });
    q('#mvSideCam').addEventListener('click', () => {
      controls.autoRotate = false;
      q('#mvAutoRot').classList.remove('on');
      camera.position.set(0.03, 0.02, 0.34);
      controls.target.set(0.03, -0.045, 0);
      controls.update();
    });
    q('#mvIsoCam').addEventListener('click', () => {
      camera.position.set(0.24, 0.14, 0.28);
      controls.target.set(0.03, -0.045, 0);
      controls.update();
    });

    // Apply interpolated keyframe t (0 .. frames.length-1)
    const frames = sweepRes.frames;
    const pA = new THREE.Vector3(), pB = new THREE.Vector3();
    const qA = new THREE.Quaternion(), qB = new THREE.Quaternion();
    const spA = new THREE.Vector3(), spB = new THREE.Vector3();

    const slider = q('#dofSlider');
    const valLab = q('#dofVal');
    const roEl = q('#dofTelemetry');
    const zoneTag = q('#dofZone');
    const playBtn = q('#dofAutoBtn');

    function applyCmdMm(cmdMm) {
      const clamped = Math.max(0, Math.min(10, cmdMm));
      const fFloat = (clamped / 10.0) * (frames.length - 1);
      const i0 = Math.max(0, Math.min(frames.length - 1, Math.floor(fFloat)));
      const i1 = Math.min(frames.length - 1, i0 + 1);
      const alpha = fFloat - i0;
      const f0 = frames[i0], f1 = frames[i1];

      // 1. Interpolate 26 foot body poses
      const nb = sweepRes.bodies.length;
      for (let b = 0; b < nb; b++) {
        const grp = bodyGroups[sweepRes.bodies[b]];
        const off = b * 7;
        pA.set(f0.poses[off], f0.poses[off + 1], f0.poses[off + 2]);
        pB.set(f1.poses[off], f1.poses[off + 1], f1.poses[off + 2]);
        qA.set(f0.poses[off + 3], f0.poses[off + 4], f0.poses[off + 5], f0.poses[off + 6]);
        qB.set(f1.poses[off + 3], f1.poses[off + 4], f1.poses[off + 5], f1.poses[off + 6]);
        grp.position.copy(pA).lerp(pB, alpha);
        grp.quaternion.copy(qA).slerp(qB, alpha);
      }

      // 2. Update 3 dynamic compression coil meshes
      for (const [sn, sm] of Object.entries(springMeshes)) {
        const s0 = f0.springs[sn], s1 = f1.springs[sn];
        spA.set(s0[0][0], s0[0][1], s0[0][2]).lerp(new THREE.Vector3(s1[0][0], s1[0][1], s1[0][2]), alpha);
        spB.set(s0[1][0], s0[1][1], s0[1][2]).lerp(new THREE.Vector3(s1[1][0], s1[1][1], s1[1][2]), alpha);
        const oldG = sm.geometry;
        sm.geometry = buildHelixTube(spA, spB, springDefs[sn].turns);
        oldG.dispose();
      }

      // 3. Interpolate 3D tendon & rubber cylinder chains
      for (const [tn, im] of Object.entries(tendonLines)) {
        const a0 = f0.tendons[tn], a1 = f1.tendons[tn];
        if (!a0 || !a1 || a0.length !== a1.length) continue;
        updateCableMesh(im, a0, a1, alpha);
      }

      // 4. Live UI telemetry
      const rodMm = f0.rod_mm + (f1.rod_mm - f0.rod_mm) * alpha;
      const forceN = f0.force_n + (f1.force_n - f0.force_n) * alpha;
      const curlDeg = f0.curl_deg + (f1.curl_deg - f0.curl_deg) * alpha;
      if (valLab) valLab.textContent = `${clamped.toFixed(2)} mm`;
      if (roEl) {
        roEl.innerHTML = `${T('Pushrod Travel', '推杆位移')} <b>${rodMm.toFixed(2)} mm</b> · ${T('Cable Pull Force', '拉线推力')} <b>${forceN.toFixed(1)} N</b> · ${T('Chain Arch Curl', '趾链收紧弯角')} <b>${curlDeg.toFixed(1)}°</b>`;
      }
      if (zoneTag) {
        if (clamped < 5.5) {
          zoneTag.className = 'tag pend';
          zoneTag.textContent = T('Slack Take-up · Chains Relaxed', '0–5.5 mm 消隙预紧 · 链条最松顺应态');
        } else if (clamped <= 7.5) {
          zoneTag.className = 'tag good';
          zoneTag.textContent = T('Nominal Gait Stiffness (7 mm)', '5.5–7.5 mm 主力步态区（默认 7 mm）');
        } else {
          zoneTag.className = 'tag soft';
          zoneTag.textContent = T('High Tension · Stiffened Arch (60 N Peak)', '7.5–10.0 mm 高刚度锁定（60 N 极限）');
        }
      }
      document.querySelectorAll('.dof-presets button').forEach(b => {
        b.classList.toggle('on', Math.abs(parseFloat(b.dataset.cmd) - clamped) < 0.16);
      });
    }

    // Bind edition pills
    document.querySelectorAll('#mvSeg button[data-edition]').forEach(b => {
      b.addEventListener('click', () => setMode(b.dataset.edition));
    });

    // Interactive slider + presets + optional smooth oscillation cycle
    let curCmd = 7.0;
    let cycling = false;
    let cyclePhase = 0;

    if (slider) {
      slider.value = String(curCmd);
      slider.addEventListener('input', () => {
        cycling = false;
        if (playBtn) { playBtn.classList.remove('on'); playBtn.textContent = T('▶ Auto Cycle', '▶ 自动演示松紧'); }
        curCmd = parseFloat(slider.value);
        applyCmdMm(curCmd);
      });
    }
    document.querySelectorAll('.dof-presets button').forEach(b => {
      b.addEventListener('click', () => {
        cycling = false;
        if (playBtn) { playBtn.classList.remove('on'); playBtn.textContent = T('▶ Auto Cycle', '▶ 自动演示松紧'); }
        curCmd = parseFloat(b.dataset.cmd);
        if (slider) slider.value = String(curCmd);
        applyCmdMm(curCmd);
      });
    });
    if (playBtn) {
      playBtn.addEventListener('click', () => {
        cycling = !cycling;
        playBtn.classList.toggle('on', cycling);
        playBtn.textContent = cycling ? T('❚❚ Pause Cycle', '❚❚ 暂停演示') : T('▶ Auto Cycle', '▶ 自动演示松紧');
        if (cycling) {
          // Align cosine phase smoothly with current slider value
          cyclePhase = Math.acos(Math.max(-1, Math.min(1, 1 - 2 * (curCmd / 10.0))));
        }
      });
    }

    setMode('v1');
    applyCmdMm(curCmd);
    if (mask) mask.classList.add('done');

    let roRaf = 0;
    new ResizeObserver(() => {
      cancelAnimationFrame(roRaf);
      roRaf = requestAnimationFrame(() => {
        if (!box.clientWidth || !box.clientHeight) return;
        camera.aspect = box.clientWidth / box.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(box.clientWidth, box.clientHeight);
      });
    }).observe(box);

    let lastT = performance.now();
    function tick(now) {
      requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      if (cycling) {
        cyclePhase += dt * 1.45;
        curCmd = 5.0 * (1.0 - Math.cos(cyclePhase)); // sweeps smoothly 0 <-> 10 mm
        if (slider) slider.value = curCmd.toFixed(2);
        applyCmdMm(curCmd);
      }
      controls.update();
      renderer.render(scene, camera);
    }
    requestAnimationFrame(tick);
  } catch (err) {
    console.error('Foot3D init error:', err);
    if (mask) mask.textContent = T('3D assembly failed to load: ', '3D 装配加载失败：') + err.message;
  }
}

initFootInspector();
