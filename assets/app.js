/* SoftFoot Showcase & Standardized Benchmark Controller (100% offline, zero CDN calls). */
const ZH = (document.documentElement.lang || '').startsWith('zh');
const T = (en, zh) => ZH ? zh : en;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const fmt = (x, k = 2) => (x === null || x === undefined || Number.isNaN(x)) ? '–' : Number(x).toFixed(k);
const pct = (x, k = 1) => (x === null || x === undefined) ? '–' : (100 * x).toFixed(k) + '%';

async function getJSON(u) {
  const r = await fetch(u);
  if (!r.ok) throw new Error(`${u} (${r.status})`);
  return r.json();
}
function segHTML(name, opts, on) {
  return `<span class="seg" data-name="${name}">` + opts.map(([v, t]) => `<button data-v="${v}" class="${String(v) === String(on) ? 'on' : ''}">${t}</button>`).join('') + '</span>';
}
function ciBar(lo, hi, p) {
  if (lo === null || lo === undefined) return '';
  return `<span class="ci" title="${T('95% Wilson interval', '95% Wilson 置信区间')}: ${pct(lo)}–${pct(hi)}"><i style="left:${lo * 100}%;width:${Math.max(2, (hi - lo) * 100)}%"></i><b style="left:calc(${p * 100}% - 1px)"></b></span>`;
}

/* ---------- Theme & Modal ---------- */
$('#themeBtn').addEventListener('click', () => {
  const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = t;
  localStorage.setItem('sf-theme', t);
});
const dlg = $('#dlg');
function openMedia(src, isVideo) {
  dlg.innerHTML = isVideo ? `<video src="${src}" controls autoplay playsinline></video>` : `<img src="${src}" alt="">`;
  dlg.showModal();
}
dlg.addEventListener('click', () => { dlg.close(); dlg.innerHTML = ''; });

/* ---------- Local Offline <model-viewer> & Hardware Specs ---------- */
const mvEl = $('#mvEl');
if (mvEl) {
  $$('#mvSeg button').forEach(b => b.addEventListener('click', () => {
    $$('#mvSeg button').forEach(x => x.classList.toggle('on', x === b));
    mvEl.setAttribute('src', b.dataset.src);
  }));
}

const HW_IMAGES = [
  ['shell_r1_comparison.png', T('Left to right: R1 rigid foot, core SoftFoot, AeroWhite V1 and CarbonGold V2 shells.', '从左到右：R1 原装硬脚、基础自适应结构、V1 航空白外壳与 V2 碳纤金外壳。')],
  ['shell_obstacle_conform.png', T('Obstruction test: toe chains conform over a bar while outer shells maintain positive clearance.', '横杆贴合验证：多链鞋底随障碍形变，前后外壳之间无干涉碰撞。')],
  ['slotted_rubber_halfbar_conform.png', T('Independent transverse compliance: segmented outsole deflects locally on half-bar loading.', '横向独立顺应性：半横杆加载下，各胶条通道独立贴地包络。')],
  ['slotted_rubber_bottom_closeup.png', T('Bottom architecture of the slotted fiber-reinforced PU outsole with end clamp bars.', '开槽夹布增强 PU 橡胶底背面构造与前后压条锚固结构。')],
  ['macro_v1.png', T('AeroWhite V1 ankle housing and external helical support spring routing.', 'V1 航空白外壳与内部螺旋支撑弹簧近景装配细节。')],
  ['macro_v2.png', T('CarbonGold V2 exoskeleton ribs and exposed anodized aluminum calipers.', 'V2 碳纤金外骨骼加强筋与铝金属装饰卡扣近景细节。')],
];
if ($('#hwGallery')) {
  $('#hwGallery').innerHTML = HW_IMAGES.map(([f, cap]) => `<figure data-src="media/hw/${f}"><img src="media/hw/${f}" alt="${cap}" loading="lazy"><figcaption>${cap}</figcaption></figure>`).join('');
  $$('#hwGallery figure').forEach(fg => fg.addEventListener('click', () => openMedia(fg.dataset.src, false)));
}

/* ---------- Comparison Video Gallery ---------- */
const VIDEOS = [
  ['bars_soft_vs_rigid_15.mp4', 'bars', T('Irregular bars (1.5 m/s cmd): SoftFoot adaptive rubber sole (left) vs R1 rigid foot (right). Lower landing shock peak and distributed footpad load.', '随机树枝与横杆地形（指令 1.5 m/s）：自适应软足（左）与 R1 原装硬脚（右）同屏对比。')],
  ['hill_soft_vs_rigid_15.mp4', 'hill', T('Cobble slope (1.5 m/s cmd): Adaptive SoftFoot tracks rough undulating stones smoothly with reduced vertical force spikes.', '梯度鹅卵石坡地（指令 1.5 m/s）：自适应软足与硬脚同框通行对比，峰值地面冲击更平稳。')],
  ['bars_sole_ablation_15.mp4', 'ablation', T('Outsole material ablation (bars): Adding the 2% pre-strained slotted PU sole increases bar grip and traversal stability over bare-toe links.', '鞋底材料消融对比（横杆地形）：增加 2% 预拉伸开槽 PU 胶底（左）较无胶底结构（右）显著提升抓地与稳定通行能力。')],
  ['hill_sole_ablation_15.mp4', 'ablation', T('Outsole material ablation (hill): Slotted rubber outsole mitigates cobble slip and stabilizes recovery on steep gravel ridges.', '鞋底材料消融对比（鹅卵石坡）：加装开槽胶底（左）明显改善斜坡鹅卵石上的微打滑与平衡恢复。')],
];
function renderVideos(filter) {
  if (!$('#vidGallery')) return;
  const VTAG = { bars: [T('Bars Terrain', '横杆地形'), 'soft'], hill: [T('Cobble Slope', '鹅卵石坡地'), 'soft'], ablation: [T('Sole Ablation', '胶底消融'), 'warn'] };
  $('#vidGallery').innerHTML = VIDEOS.filter(v => filter === 'all' || v[1] === filter).map(([f, cat, cap]) => `
    <figure data-src="media/video/${f}">
      <video src="media/video/${f}#t=0.5" muted playsinline preload="metadata"></video>
      <figcaption><span class="tag ${VTAG[cat][1]}">${VTAG[cat][0]}</span> ${cap}</figcaption>
    </figure>`).join('');
  $$('#vidGallery figure').forEach(fg => {
    const v = $('video', fg);
    fg.addEventListener('mouseenter', () => v.play().catch(() => {}));
    fg.addEventListener('mouseleave', () => v.pause());
    fg.addEventListener('click', () => openMedia(fg.dataset.src, true));
  });
}
if ($('#vidFilters')) {
  $('#vidFilters').innerHTML = segHTML('vf', [['all', T('All clips', '全部演示')], ['hill', T('Cobble slope', '鹅卵石')], ['bars', T('Bars', '横杆')], ['ablation', T('Sole ablation', '胶底消融')]], 'all');
  $$('#vidFilters button').forEach(b => b.addEventListener('click', () => {
    $$('#vidFilters button').forEach(x => x.classList.toggle('on', x === b));
    renderVideos(b.dataset.v);
  }));
  renderVideos('all');
}

/* ---------- Evaluated Baseline Leaderboard & Verified Hardware Suite ---------- */
let M = null;
const mState = { map: 'hill', speed: '1.0' };
const MAPS = ZH ? [['hill', '梯度鹅卵石坡地'], ['gravel', '碎石坡'], ['bars', '随机横杆鼓包'], ['flat', '硬质平地']]
  : [['hill', 'Cobble Slope'], ['gravel', 'Gravel'], ['bars', 'Bars & Bumps'], ['flat', 'Flat Ground']];

function deltaTag(val, baseVal, lowerBetter = true) {
  if (val == null || baseVal == null || baseVal === 0) return '';
  const d = (val - baseVal) / Math.abs(baseVal) * 100;
  if (!Number.isFinite(d)) return '';
  const good = lowerBetter ? d < -2 : d > 2;
  const cls = good ? 'good' : (Math.abs(d) <= 2 ? '' : 'warn');
  const s = (d > 0 ? '+' : '') + d.toFixed(1) + '%';
  return ` <span class="tag ${cls}" style="font-size:10.5px;padding:1px 6px">${s}</span>`;
}

function renderMatrix() {
  if (!M) return;
  const root = $('#matrixBox');
  const evalFeet = M.feet.filter(f => f.status === 'evaluated');
  const stagedFeet = M.feet.filter(f => f.status !== 'evaluated');
  const rigFoot = evalFeet.find(f => f.id === 'unitree_r1_rigid');
  const rigCell = (rigFoot && rigFoot.data && rigFoot.data[mState.map]) ? rigFoot.data[mState.map][mState.speed] : null;

  let html = `<h3>${T('Part I · Dual-Seed Formal RL Leaderboard (1 kHz Contact Metrics)', '一、同条件双种子正式评测对比榜单（1 kHz 高频采样）')}</h3>`;
  html += `<div class="controls">`;
  html += `<label>${T('Terrain', '测试地形')}</label>${segHTML('mp', MAPS, mState.map)}`;
  html += `<label style="margin-left:10px">${T('Command speed', '指令速度')}</label>${segHTML('sp', M.speeds.map(v => [v.toFixed(1), `${v.toFixed(1)} m/s`]), mState.speed)}`;
  html += `</div>`;

  html += `<div class="tablewrap"><table><thead><tr>
    <th>${T('Evaluated Foot Model', '已测足底构型')}</th>
    <th>${T('Chains · Scale', '链数 · 尺寸')}</th>
    <th>${T('Status', '状态')}</th>
    <th class="num">${T('Completion (95% CI)', '走完率（95% 区间）')}</th>
    <th class="num">${T('Actual Speed', '实际速度')}</th>
    <th class="num">${T('Impact Peak', '冲击峰值')}</th>
    <th class="num">${T('Loading Rate', '加载率（对比基准）')}</th>
    <th class="num">${T('Vibration', '高频震动')}</th>
    <th class="num">${T('CoT', '能耗 CoT')}</th>
  </tr></thead><tbody>`;

  for (const ft of evalFeet) {
    const roleTag = ft.id === 'unitree_r1_rigid' ? 'rigid' : 'soft';
    const cell = (ft.data && ft.data[mState.map]) ? ft.data[mState.map][mState.speed] : null;
    const roleTxt = ZH ? ft.role_zh : ft.role_en;
    const nameTxt = ZH ? ft.name_zh : ft.name_en;
    const specTxt = ZH ? ft.spec_zh : ft.spec_en;
    const isCmp = ft.id !== 'unitree_r1_rigid' && cell && rigCell;
    const lrTag = isCmp ? deltaTag(cell.loadrate_bws, rigCell.loadrate_bws, true) : '';
    const cotTag = isCmp ? deltaTag(cell.cot, rigCell.cot, true) : '';

    html += `<tr>
      <td><span class="tag ${roleTag}">${roleTxt}</span> <b>${nameTxt}</b><br><span class="note">${specTxt}</span></td>
      <td><code>${ft.chains}</code> · ${ft.scale}</td>
      <td><span class="tag good">${T('Evaluated', '已实测')}</span></td>
      <td class="num">${cell ? `${pct(cell.success)} ${ciBar(cell.ci_lo, cell.ci_hi, cell.success)}<br><span class="note">n=${cell.n.toLocaleString('en-US')}</span>` : '–'}</td>
      <td class="num">${cell ? `${fmt(cell.v_actual, 2)} m/s` : '–'}</td>
      <td class="num">${cell ? `${fmt(cell.impact_bw, 2)} ×BW` : '–'}</td>
      <td class="num">${cell ? `${fmt(cell.loadrate_bws, 0)} BW/s${lrTag}` : '–'}</td>
      <td class="num">${cell ? `${fmt(cell.acc_hi, 2)} m/s²` : '–'}</td>
      <td class="num">${cell ? `${fmt(cell.cot, 2)}${cotTag}` : '–'}</td>
    </tr>`;
  }
  html += `</tbody></table></div>`;
  html += `<p class="note">${T(
    'Evaluated rows aggregate paired training & evaluation seeds under identical reward, terrain curriculum, and 8 s push-perturbation protocol (percentage tags show relative change vs. Unitree R1 Rigid).',
    '以上两行均为完全相同奖励函数、地形课程与随机外推扰动（8 s/局）下的双训练种子 × 双评测种子实测汇总；绿色百分比标签表示相对 Unitree R1 原装刚性脚的变化幅度。'
  )}</p>`;

  if (stagedFeet.length) {
    html += `<h3 style="margin-top:30px">${T('Part II · Production 3×4 & Factorial Control Suite (MuJoCo Models Verified)', '二、3×4 定版及 5 组控制变量物理模型库（MuJoCo 装配与静力校验通过）')}</h3>`;
    html += `<div class="tablewrap"><table><thead><tr>
      <th>${T('Factorial Configuration', '控制变量构型')}</th>
      <th>${T('Chains · Scale', '链数 · 尺寸')}</th>
      <th>${T('Outsole &amp; Springs', '胶底与压簧规格')}</th>
      <th class="num">${T('Robot Mass', '整机质量')}</th>
      <th class="num">${T('Standing Pelvis Z', '站立高度')}</th>
      <th class="num">${T('Foot Col. Geoms', '足部碰撞体')}</th>
      <th class="num">${T('7 mm Pushrod', '7 mm 推杆到位')}</th>
      <th>${T('RL Eval Queue', '仿真验证状态')}</th>
    </tr></thead><tbody>`;

    for (const ft of stagedFeet) {
      const roleTag = ft.id === 'softfoot_3x4_115' ? 'soft' : '';
      const roleTxt = ZH ? ft.role_zh : ft.role_en;
      const nameTxt = ZH ? ft.name_zh : ft.name_en;
      const specTxt = ZH ? ft.spec_zh : ft.spec_en;
      const soleTxt = ZH ? ft.sole_zh : ft.sole_en;
      const sprTxt = ZH ? ft.springs_zh : ft.springs_en;
      const ph = ft.physics_check || {};
      const rods = Array.isArray(ph.rod_mm_at_7mm_cmd) ? `${Number(ph.rod_mm_at_7mm_cmd[0]).toFixed(2)} mm` : '–';
      const stTxt = ph.finite ? T('Model Verified · Eval Paused', '物理已校验 · 暂未跑批') : T('Pending', '待接入');

      html += `<tr>
        <td><span class="tag ${roleTag}">${roleTxt}</span> <b>${nameTxt}</b><br><span class="note">${specTxt}</span></td>
        <td><code>${ft.chains}</code> · ${ft.scale}</td>
        <td>${soleTxt}<br><span class="note">${sprTxt}</span></td>
        <td class="num">${ph.total_mass_kg != null ? `${Number(ph.total_mass_kg).toFixed(2)} kg` : '–'}</td>
        <td class="num">${ph.pelvis_z_m != null ? `${Number(ph.pelvis_z_m).toFixed(4)} m` : '–'}</td>
        <td class="num">${ph.sf_col_geoms ?? '–'}</td>
        <td class="num">${rods}</td>
        <td><span class="tag pend">${stTxt}</span></td>
      </tr>`;
    }
    html += `</tbody></table></div>`;
    html += `<p class="note">${T(
      'All five hardware variants (3×4 115% flagship, 3×4 100% scale control, 4×5 115%, 5-chain 115%, and 3×4 no-rubber ablation) are built as self-contained MJCF packages and verified under 0.5 ms MuJoCo settling (mass & pelvis height matched across 115% controls; 3×4 no-rubber is exactly −2.5 mm lower and −116 g lighter). Multi-GPU RL sweeps are currently paused pending cluster GPU allocation.',
      '上述 5 组构型均已独立打包为完整可运行 MuJoCo 模型并通过 0.5 ms 步长站立静力与推杆行程验证（三组 115% 对照整机质量与站高严格齐平，无橡胶垫消融版精确减去 2.5 mm 鞋底厚度与双脚 116 g 胶底/压条质量）。目前集群暂未安排大规模 RL 跑批，故未列示伪造或不同奖励的混合成绩。'
    )}</p>`;
  }

  root.innerHTML = html;

  $$('.seg', root).forEach(s => $$('button', s).forEach(b => b.addEventListener('click', () => {
    if (s.dataset.name === 'mp') mState.map = b.dataset.v;
    else mState.speed = b.dataset.v;
    renderMatrix();
  })));
}

function renderSpecsAndHighlights(specs, matrix) {
  if ($('#specsTable') && specs?.flagship) {
    const f = specs.flagship;
    const rows = [
      [T('Articulated Phalanges', '仿生关节趾节'), T(`${f.chains} chains × ${f.segments_per_chain} segments = ${f.total_phalanx_per_foot} per foot (Y: ${f.chain_pitch_y_mm.join(' / ')} mm)`, `每只脚 ${f.chains} 条链 × ${f.segments_per_chain} 节 = ${f.total_phalanx_per_foot} 个趾节（链间距 ±24.725 mm）`)],
      [T('Slotted Outsole', '开槽橡胶大底'), T(`${f.sole.material_en}; friction coef. ${f.sole.sim_friction}`, `${f.sole.material_zh}；仿真等效摩擦系数 ${f.sole.sim_friction}`)],
      [T('Elastomer Bands', '胶条弹性参数'), T(`${f.sole.band_count} × ${f.sole.stiffness_n_per_m.toLocaleString()} N/m, damping ${f.sole.damping_ns_per_m} N·s/m, ${f.sole.pre_strain_pct}% pre-strain`, `${f.sole.band_count} 条独立通道 × ${f.sole.stiffness_n_per_m.toLocaleString()} N/m，阻尼 ${f.sole.damping_ns_per_m} N·s/m，预拉伸 ${f.sole.pre_strain_pct}%`)],
      [T('Support Springs (SWP-B)', '螺旋支撑压簧'), T(`A1, A3: ${f.springs.A1_A3_n_per_m.toLocaleString()} N/m (free ${f.springs.A1_A3_free_mm} mm) · C2: ${f.springs.C2_n_per_m.toLocaleString()} N/m (${f.springs.C2_free_mm} mm)`, `A1、A3：${f.springs.A1_A3_n_per_m.toLocaleString()} N/m（自由长度 ${f.springs.A1_A3_free_mm} mm）· C2：${f.springs.C2_n_per_m.toLocaleString()} N/m（${f.springs.C2_free_mm} mm）`)],
      [T('Pushrod Actuator', '线性调节推杆'), T(`${f.actuator.stroke_mm[0]}–${f.actuator.stroke_mm[1]} mm stroke, ${f.actuator.speed_mm_s} mm/s, max ${f.actuator.max_push_n} N`, `行程 ${f.actuator.stroke_mm[0]}–${f.actuator.stroke_mm[1]} mm，调节速度 ${f.actuator.speed_mm_s} mm/s，最大推力 ${f.actuator.max_push_n} N`)],
      [T('Turnbuckle Zeroing', '花篮螺丝消隙调零'), T(`${f.actuator.turnbuckle_zeroing_mm.toFixed(1)} mm mechanical slack take-up`, `${f.actuator.turnbuckle_zeroing_mm.toFixed(1)} mm（消除前段空行程）`)],
      [T('Robot & Foot Mass (Sim)', '仿真整机与单脚质量'), T(`Foot ${f.mass.foot_sim_kg.toFixed(3)} kg · Whole robot ${f.mass.r1_sim_kg.toFixed(2)} kg (PA12 shells +${f.mass.shell_v1_pa12_g} / +${f.mass.shell_v2_pa12_g} g)`, `单只脚本体 ${f.mass.foot_sim_kg.toFixed(3)} kg · 整机 ${f.mass.r1_sim_kg.toFixed(2)} kg（PA12 外壳另加约 ${f.mass.shell_v1_pa12_g} / ${f.mass.shell_v2_pa12_g} g）`)],
    ];
    $('#specsTable').innerHTML = rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('');
  }
  if ($('#shellTable') && specs?.flagship?.shells) {
    const s1 = specs.flagship.shells.v1, s2 = specs.flagship.shells.v2;
    const rows = [
      [T('Estimated Shell Weight (PA12, g)', 'PA12 外壳估算增重（g）'), s1.pa12_g.toFixed(2), s2.pa12_g.toFixed(2)],
      [T('Min Clearance to Leg at Max Flex (mm)', '极限屈踝（俯仰 −50°、侧倾 ±15°）腿部最小间隙（mm）'), s1.worst_leg_gap_mm.toFixed(2), s2.worst_leg_gap_mm.toFixed(2)],
      [T('Min Internal Mechanism Clearance (mm)', '内部连杆机构最小运动间隙（mm）'), s1.worst_mech_gap_mm.toFixed(2), s2.worst_mech_gap_mm.toFixed(2)],
      [T('Heel-to-Toe Shell Gap (mm)', '后跟壳与前掌壳结构安全间隙（mm）'), s1.heel_to_toe_gap_mm.toFixed(1), s2.heel_to_toe_gap_mm.toFixed(1)],
    ];
    $('#shellTable').innerHTML = rows.map(r => `<tr><td>${r[0]}</td><td class="num">${r[1]}</td><td class="num">${r[2]}</td></tr>`).join('');
  }
  if ($('#thrTable') && matrix?.thresholds) {
    const names = ZH
      ? [['success', '走完率'], ['success_dist', '走够距离'], ['impact_bw', '冲击峰值'], ['loadrate_bws', '加载率'], ['acc_hi', '高频震动'], ['angvel_rp', '躯干晃动'], ['cot', '运输成本（CoT）'], ['ankle_pitch_rng_deg', '踝俯仰补偿幅度']]
      : [['success', 'Completion rate'], ['success_dist', 'Distance reached'], ['impact_bw', 'Impact peak'], ['loadrate_bws', 'Loading rate'], ['acc_hi', 'Vibration'], ['angvel_rp', 'Trunk sway'], ['cot', 'Energy (CoT)'], ['ankle_pitch_rng_deg', 'Ankle pitch range']];
    $('#thrTable').innerHTML = names.map(([k, label]) => {
      const t = matrix.thresholds[k] || {};
      return `<tr><td>${label}</td><td class="num">${t.main ?? '–'}</td><td class="num">${t.other ?? '–'}</td><td>${t.unit === 'pp' ? T('percentage points', '百分点') : T('% of baseline', '占基准脚数值 %')}</td></tr>`;
    }).join('');
  }
}

/* ---------- Boot ---------- */
Promise.all([getJSON('data/benchmark_matrix.json'), getJSON('data/specs_3x4.json')]).then(([mat, sp]) => {
  M = mat;
  renderMatrix();
  renderSpecsAndHighlights(sp, mat);
}).catch(err => {
  console.error(err);
  if ($('#matrixBox')) $('#matrixBox').innerHTML = `<p class="notice">${err.message}</p>`;
});

/* ---------- Chrome: Hero video tabs, Progress Bar, Reveal, Smooth Scrollspy ---------- */
(() => {
  const bar = $('#topbar'), hero = $('#top'), band = $('#glance'), prog = $('#progress');
  $$('#langBtn, .langlink').forEach(a => a.addEventListener('click', e => { e.preventDefault(); location.href = a.getAttribute('href') + location.hash; }));

  const links = $$('#nav a');
  const sections = $$('main section.sec');
  const byId = Object.fromEntries(links.map(a => [a.getAttribute('href').slice(1), a]));

  const onScroll = () => {
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - innerHeight;
    if (hero && band) bar.classList.toggle('on-hero', y < hero.offsetHeight + band.offsetHeight - 60);
    prog.style.width = (max > 0 ? 100 * y / max : 0) + '%';
    $$('.reveal:not(.in)').forEach(el => { if (el.getBoundingClientRect().top < innerHeight * 0.96) el.classList.add('in'); });

    // Responsive active nav highlight based on section top relative to header
    let curId = null;
    for (const sec of sections) {
      if (sec.getBoundingClientRect().top <= 130) curId = sec.id;
    }
    links.forEach(a => a.classList.remove('active'));
    if (curId && byId[curId]) byId[curId].classList.add('active');
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduce) $$('[data-count]').forEach(el => {
    const to = +el.dataset.count, t0 = performance.now(), dur = 1100;
    const step = t => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = Math.round(to * e).toLocaleString('en-US');
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });

  const HERO = [
    ['media/video/bars_soft_vs_rigid_15.mp4#t=0.5', T('Irregular bars & bumps (1.5 m/s cmd): adaptive segmented sole (left) vs R1 stock rigid foot (right).', '随机横杆鼓包地形（指令 1.5 m/s）：自适应仿生脚（左）与 R1 原装硬脚（右）实时跨障对比。')],
    ['media/video/hill_soft_vs_rigid_15.mp4#t=0.5', T('Undulating cobble slope (1.5 m/s cmd): multi-chain compliance attenuates landing loading spikes.', '梯度鹅卵石坡地（指令 1.5 m/s）：多链柔顺结构分散落地尖峰冲击与局部应力。')],
    ['media/video/flat_reference_10.mp4#t=0.5', T('Flat ground reference gait (1.0 m/s): alternating bipedal cycle on standardized protocol.', '平地标准步态参照（1.0 m/s）：统一基准下的双足交替步态对比。')],
  ];
  const hv = $('#heroVideo');
  const heroShow = i => {
    if (!hv) return;
    $('#heroCap').textContent = HERO[i][1];
    if (hv.getAttribute('src') !== HERO[i][0]) hv.src = HERO[i][0];
    if (!reduce) hv.play().catch(() => {});
  };
  $$('#heroSeg button').forEach(b => b.addEventListener('click', () => {
    $$('#heroSeg button').forEach(x => x.classList.toggle('on', x === b));
    heroShow(+b.dataset.i);
  }));
  heroShow(0);
  if (reduce && hv) hv.pause();
})();
