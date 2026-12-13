// ========== ЗВУКИ (создаются кодом, без аудиофайлов) ==========
let audio = null;
let muted = false;

let master = null;
let reverb = null;

function ac() {
  if (!audio) {
    audio = new (window.AudioContext || window.webkitAudioContext)();
    // общий выход: компрессор, чтобы звуки были ровными и не хрипели
    const comp = audio.createDynamicsCompressor();
    comp.connect(audio.destination);
    master = audio.createGain();
    master.gain.value = 0.9;
    master.connect(comp);
    // эхо зала (реверберация) — делает звуки объёмными и «волшебными»
    reverb = audio.createConvolver();
    const len = audio.sampleRate * 2.2;
    const ir = audio.createBuffer(2, len, audio.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    reverb.buffer = ir;
    const wet = audio.createGain();
    wet.gain.value = 0.35;
    reverb.connect(wet).connect(comp);
  }
  if (audio.state === "suspended") audio.resume();
  return audio;
}

// куда отправлять звук: сухой выход + немного в эхо
function out(node, echo = 0.5) {
  node.connect(master);
  if (echo > 0) {
    const g = audio.createGain();
    g.gain.value = echo;
    node.connect(g).connect(reverb);
  }
}

// простой тон с плавным началом и концом
function tone(freq, start, dur, type = "sine", vol = 0.2, slideTo = null, echo = 0.4) {
  if (muted) return;
  const a = ac();
  const t = a.currentTime + start;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain);
  out(gain, echo);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

// колокольчик: основной тон + обертоны, долго звенит
function bell(freq, start, vol = 0.15, dur = 1.6) {
  tone(freq, start, dur, "sine", vol, null, 0.7);
  tone(freq * 2.01, start, dur * 0.6, "sine", vol * 0.4, null, 0.7);
  tone(freq * 3.02, start, dur * 0.35, "sine", vol * 0.2, null, 0.7);
}

// шум: attack — сколько секунд нарастает, filterTo — куда «едет» фильтр
function noise(start, dur, vol = 0.3, filterFreq = 1000, filterType = "lowpass",
               attack = 0.005, filterTo = null, q = 1, echo = 0.3) {
  if (muted) return;
  const a = ac();
  const t = a.currentTime + start;
  const buf = a.createBuffer(1, Math.ceil(a.sampleRate * (dur + 0.1)), a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buf;
  const filter = a.createBiquadFilter();
  filter.type = filterType;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(filterFreq, t);
  if (filterTo) filter.frequency.exponentialRampToValueAtTime(filterTo, t + dur);
  const gain = a.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(gain);
  out(gain, echo);
  src.start(t);
  src.stop(t + dur + 0.1);
}

const sfx = {
  // подарок трясётся: глухой стук коробки и звон внутри
  rattle() {
    for (let i = 0; i < 6; i++) {
      tone(140 + Math.random() * 40, i * 0.13, 0.12, "sine", 0.25, 70, 0.1);
      noise(i * 0.13, 0.08, 0.12, 1800, "bandpass", 0.003, null, 3, 0.1);
      if (i % 2) tone(2400 + Math.random() * 800, i * 0.13 + 0.03, 0.15, "sine", 0.04, null, 0.3);
    }
  },
  // подарок открылся: «пуф» конфетти + сверкающая волшебная лесенка
  giftOpen() {
    noise(0, 0.35, 0.45, 2500, "lowpass", 0.004, 400, 1, 0.4);
    tone(180, 0, 0.3, "sine", 0.35, 60, 0.2);
    [784, 988, 1175, 1568, 1976, 2349, 3136].forEach((f, i) => bell(f, 0.12 + i * 0.06, 0.09, 1.2));
    noise(0.15, 1.2, 0.05, 6000, "highpass", 0.2, null, 1, 0.8);
  },
  // шарик лопнул: резкий «бах» с хвостиком
  pop() {
    noise(0, 0.09, 0.7, 5000, "lowpass", 0.001, 800, 1, 0.3);
    tone(900, 0, 0.12, "triangle", 0.15, 150, 0.2);
    tone(1500 + Math.random() * 600, 0.05, 0.25, "sine", 0.05, 2500, 0.5);
  },
  // задули свечку: мягкий выдох «ффуух» + тихий «пшш» огонька
  blow() {
    noise(0, 0.7, 0.22, 600, "bandpass", 0.18, 1800, 0.8, 0.2);
    noise(0.05, 0.6, 0.08, 3000, "highpass", 0.15, null, 1, 0.2);
    tone(1800, 0.45, 0.4, "sine", 0.03, 900, 0.6);
  },
  // все свечи задуты: волшебный перезвон
  wish() {
    [1047, 1319, 1568, 2093, 1568, 2093, 2637].forEach((f, i) => bell(f, i * 0.09, 0.1, 1.8));
    noise(0, 1.5, 0.04, 7000, "highpass", 0.3, null, 1, 0.9);
  },
  // карточка перевернулась: «вжух» + блеск
  flip() {
    noise(0, 0.25, 0.25, 500, "bandpass", 0.05, 4000, 1.5, 0.2);
    bell(1319, 0.15, 0.08, 0.8);
    bell(1976, 0.22, 0.06, 0.8);
  },
  // буква в письме: тихий клик печатной машинки
  type() {
    noise(0, 0.03, 0.1, 3500 + Math.random() * 1500, "bandpass", 0.001, null, 4, 0.05);
  },
  // кнопка «Дальше»: весёлое «плинь-плинь»
  click() {
    bell(1047, 0, 0.1, 0.5);
    bell(1568, 0.07, 0.1, 0.6);
  },
  // салют: свист ракеты, мощный бум и долгий треск искр
  firework() {
    const pitch = 0.8 + Math.random() * 0.4;
    tone(400 * pitch, 0, 0.65, "sine", 0.06, 2200 * pitch, 0.3);
    noise(0, 0.65, 0.05, 3000, "bandpass", 0.3, 6000, 5, 0.2);
    // бум
    tone(110, 0.65, 0.9, "sine", 0.6, 35, 0.6);
    noise(0.65, 1.3, 0.6, 1200, "lowpass", 0.004, 150, 1, 0.8);
    // треск искр
    for (let i = 0; i < 30; i++) {
      noise(0.9 + Math.random() * 1.3, 0.02 + Math.random() * 0.03, 0.15 + Math.random() * 0.15,
            3000 + Math.random() * 5000, "highpass", 0.001, null, 1, 0.5);
    }
  }
};

// кнопка включения/выключения звука
const soundBtn = document.getElementById("sound");
soundBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  muted = !muted;
  soundBtn.textContent = muted ? "🔇" : "🔊";
  ac();
});


// ========== Пожелания в шариках ==========
const WISHES = [
  ["🎁", "Пусть в новом году сбудутся все твои мечты!"],
  ["💰", "Желаю много денег и мало забот!"],
  ["❤️", "Пусть рядом всегда будут близкие люди!"],
  ["🍀", "Удачи во всём, за что возьмёшься!"],
  ["😄", "Побольше смеха и поводов для радости!"],
  ["🏔️", "Покоряй новые вершины, как горы Кыргызстана!"],
  ["💪", "Крепкого здоровья тебе и твоей семье!"]
];

// ========== Имя из ссылки (?to=Имя) ==========
const params = new URLSearchParams(location.search);
const friend = (params.get("to") || "").trim().slice(0, 30);
if (friend) {
  document.getElementById("to").textContent = friend + ", это для тебя! 🎄";
  document.title = friend + ", с Новым годом!";
}

// ========== Звёзды и снег ==========
const starsBox = document.getElementById("stars");
for (let i = 0; i < 90; i++) {
  const s = document.createElement("div");
  s.className = "twinkle";
  s.style.left = Math.random() * 100 + "vw";
  s.style.top = Math.random() * 70 + "vh";
  s.style.animationDuration = 1.5 + Math.random() * 3 + "s";
  s.style.animationDelay = -Math.random() * 3 + "s";
  starsBox.appendChild(s);
}
const snowBox = document.getElementById("snow");
for (let i = 0; i < 50; i++) {
  const f = document.createElement("span");
  f.className = "flake";
  f.textContent = "❄";
  f.style.left = Math.random() * 100 + "vw";
  f.style.fontSize = 8 + Math.random() * 16 + "px";
  f.style.animationDuration = 7 + Math.random() * 9 + "s";
  f.style.animationDelay = -Math.random() * 16 + "s";
  snowBox.appendChild(f);
}

// ========== Счётчик до Нового года ==========
const now0 = new Date();
// после 1 января показываем уже наступивший год
const nextYear = now0.getMonth() === 0 && now0.getDate() <= 14 ? now0.getFullYear() : now0.getFullYear() + 1;
document.getElementById("year").textContent = nextYear;
const target = new Date(nextYear, 0, 1, 0, 0, 0);
let celebrated = false;
let fireworksOn = false;
let newYearShown = false;

function updateTimer() {
  const diff = target - new Date();
  if (diff <= 0) {
    if (!newYearShown) { newYearShown = true; celebrate(); }
    return;
  }
  const sec = Math.floor(diff / 1000);
  document.getElementById("d").textContent = Math.floor(sec / 86400);
  document.getElementById("h").textContent = Math.floor(sec / 3600) % 24;
  document.getElementById("m").textContent = Math.floor(sec / 60) % 60;
  document.getElementById("s").textContent = sec % 60;
  // последние 10 секунд — тиканье
  if (sec <= 10 && treeLit) tone(sec === 0 ? 1760 : 1320, 0, 0.15, "sine", 0.12);
}
updateTimer();
setInterval(updateTimer, 1000);

// ========== Реалистичная 3D-ёлка (Three.js) ==========
let treeLit = false;
const ornaments = [];
const BALL_COUNT = 7;
let lightUp = () => {};

if (typeof THREE === "undefined") {
  document.getElementById("hint").textContent = "Ёлка не загрузилась — обнови страницу 🔄";
} else {
  const box = document.getElementById("tree3d");
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  box.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 3.4, 14);
  camera.lookAt(0, 2.85, 0);

  // отражения для блестящих шариков: маленькая «комната» со светом
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20),
    new THREE.MeshBasicMaterial({ color: 0x1a2350, side: THREE.BackSide }));
  envScene.add(room);
  [[0xfff1d6, 6, 8, 4], [0x9fb8ff, -8, 5, -3], [0xffc070, 3, -2, 8], [0xffffff, 0, 9, 0]].forEach(([c, x, y, z]) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
    p.position.set(x, y, z); p.lookAt(0, 0, 0); envScene.add(p);
  });
  scene.environment = pmrem.fromScene(envScene, 0.03).texture;

  // --- свет: холодная луна + небо + тёплое сияние гирлянды ---
  scene.add(new THREE.HemisphereLight(0x8fa8ff, 0x2a2030, 0.55));
  const moon = new THREE.DirectionalLight(0xc8d6ff, 1.1);
  moon.position.set(-5, 10, 6);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  Object.assign(moon.shadow.camera, { left: -5, right: 5, top: 8, bottom: -1, near: 1, far: 30 });
  moon.shadow.bias = -0.0015;
  scene.add(moon);
  const warm = new THREE.PointLight(0xffb060, 0, 9, 2);
  warm.position.set(0, 3, 1.5);
  scene.add(warm);

  const tree = new THREE.Group();
  scene.add(tree);

  const rnd = (a, b) => a + Math.random() * (b - a);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  // --- ствол ---
  const bark = new THREE.MeshStandardMaterial({ color: 0x4a2c17, roughness: 0.95 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.26, 6.2, 12), bark);
  trunk.position.y = 3.1;
  trunk.castShadow = true;
  tree.add(trunk);

  // тёмная «глубина» внутри кроны, чтобы ёлка не просвечивала
  const fillProfile = [];
  for (let i = 0; i <= 24; i++) {
    const y = 0.7 + (i / 24) * 5.6;
    const k = 1 - (y - 0.6) / 5.8;
    fillProfile.push(new THREE.Vector2(Math.max(0.02, 2.05 * Math.pow(k, 0.95) * (0.82 + 0.18 * (1 - ((i / 24) * 8) % 1))), y));
  }
  const fill = new THREE.Mesh(new THREE.LatheGeometry(fillProfile, 28),
    new THREE.MeshStandardMaterial({ color: 0x06200f, roughness: 1, envMapIntensity: 0.15, side: THREE.DoubleSide }));
  fill.receiveShadow = true;
  tree.add(fill);

  // --- ветки: ярусы, свисающие вниз, как у настоящей ели ---
  const TOP = 6.3;
  const branches = [];
  const LEVELS = 32;
  for (let i = 0; i < LEVELS; i++) {
    const y = 0.8 + (i / (LEVELS - 1)) * 5.1 + rnd(-0.06, 0.06);
    const k = 1 - (y - 0.6) / (TOP - 0.6);
    const len = 2.7 * Math.pow(k, 0.95) + 0.22;
    const count = Math.max(5, Math.round(11 - i * 0.2));
    const off = rnd(0, Math.PI * 2);
    for (let j = 0; j < count; j++) {
      const a = off + (j / count) * Math.PI * 2 + rnd(-0.15, 0.15);
      const l = len * rnd(0.85, 1.08);
      const droop = (0.25 + 0.45 * k) * l * 0.45;
      const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const p0 = new THREE.Vector3(0, y, 0);
      const p2 = dir.clone().multiplyScalar(l).add(new THREE.Vector3(0, y - droop + 0.12 * l, 0));
      const p1 = dir.clone().multiplyScalar(l * 0.55).add(new THREE.Vector3(0, y - droop * 0.75, 0));
      branches.push({ curve: new THREE.QuadraticBezierCurve3(p0, p1, p2), len: l, dir, k });
    }
  }

  // ветка-древесина (тонкие трубки)
  const woodGeo = [];
  branches.forEach((b) => {
    const g = new THREE.TubeGeometry(b.curve, 6, 0.018 + 0.02 * b.k, 4, false);
    const m = new THREE.Mesh(g, bark);
    tree.add(m);
  });

  // --- хвоя: десятки тысяч иголок (instanced) ---
  const needleGeo = new THREE.ConeGeometry(0.02, 0.21, 3, 1, true);
  const needleMat = new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0, side: THREE.DoubleSide });
  const PER = window.innerWidth < 700 ? 150 : 210;
  let total = 0;
  branches.forEach((b) => (total += Math.round(b.len * PER)));
  total += 900; // макушка
  const needles = new THREE.InstancedMesh(needleGeo, needleMat, total);
  needles.castShadow = true;
  needles.receiveShadow = true;

  const up = new THREE.Vector3(0, 1, 0);
  let n = 0;
  const aim = new THREE.Vector3();
  branches.forEach((b) => {
    const side = new THREE.Vector3().crossVectors(b.dir, up).normalize();
    const cnt = Math.round(b.len * PER);
    for (let q = 0; q < cnt; q++) {
      const t = Math.pow(Math.random(), 0.8) * 0.97 + 0.03;
      const p = b.curve.getPoint(t);
      const tan = b.curve.getTangent(t);
      // ветка плоская и широкая в середине, узкая на кончике
      const width = (0.16 + 0.42 * Math.sin(Math.PI * Math.min(t * 1.1, 1))) * Math.min(1, b.len / 1.2 + 0.3);
      const s = rnd(-1, 1);
      p.addScaledVector(side, s * width);
      p.y += rnd(-0.03, 0.07) - Math.abs(s) * width * 0.18;
      dummy.position.copy(p);
      // иголка смотрит вперёд-вбок по ходу ветки
      aim.copy(p).addScaledVector(tan, 0.6).addScaledVector(side, s * 0.5).add(new THREE.Vector3(rnd(-0.2, 0.2), rnd(-0.05, 0.3), rnd(-0.2, 0.2)));
      dummy.lookAt(aim);
      dummy.rotateX(Math.PI / 2);
      const sc = rnd(0.7, 1.15);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      needles.setMatrixAt(n, dummy.matrix);
      // цвет: тёмная хвоя, светлые молодые кончики, немного снега сверху
      const tip = t > 0.82 ? (t - 0.82) * 2.2 : 0;
      col.setHSL(rnd(0.30, 0.37), rnd(0.45, 0.65), rnd(0.07, 0.16) + tip * 0.14);
      if (Math.random() < 0.035 && p.y > 1) col.setRGB(0.85, 0.9, 1.0);
      needles.setColorAt(n, col);
      n++;
    }
  });
  // макушка ёлки
  for (let q = 0; q < 900; q++) {
    const y = rnd(5.4, TOP + 0.15);
    const r = (TOP + 0.2 - y) * 0.28 * Math.random();
    const a = rnd(0, Math.PI * 2);
    dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    dummy.lookAt(Math.cos(a) * (r + 1), y + rnd(0.3, 1.2), Math.sin(a) * (r + 1));
    dummy.rotateX(Math.PI / 2);
    dummy.scale.setScalar(rnd(0.6, 1));
    dummy.updateMatrix();
    needles.setMatrixAt(n, dummy.matrix);
    col.setHSL(rnd(0.30, 0.36), 0.55, rnd(0.1, 0.2));
    needles.setColorAt(n, col);
    n++;
  }
  needles.count = n;
  tree.add(needles);

  // --- текстура мягкого свечения ---
  function glowTexture() {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, "rgba(255,255,255,1)");
    grd.addColorStop(0.2, "rgba(255,255,255,0.6)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }
  const GLOW = glowTexture();

  // --- гирлянда: лампочки на ветках + ореол свечения ---
  const lightPts = [];
  branches.forEach((b, i) => {
    [0.55, 0.95].forEach((t) => {
      if (Math.random() < 0.85) {
        const p = b.curve.getPoint(t);
        p.y += 0.06;
        p.addScaledVector(b.dir, 0.05);
        lightPts.push(p);
      }
    });
  });
  lightPts.sort((a, b) => a.y - b.y);
  const LIGHTS = lightPts.length;
  const PALETTE = [0xffb347, 0xff4d6d, 0x4cc9f0, 0x7ee8a2, 0xffe08a, 0xc77dff].map((c) => new THREE.Color(c));
  const bulbBase = lightPts.map((_, i) => PALETTE[Math.floor(Math.random() * PALETTE.length)]);
  const lOn = new Array(LIGHTS).fill(false);

  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 8, 8),
    new THREE.MeshBasicMaterial({ toneMapped: false }), LIGHTS);
  lightPts.forEach((p, i) => {
    dummy.position.copy(p); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix();
    bulbs.setMatrixAt(i, dummy.matrix);
    bulbs.setColorAt(i, col.setRGB(0.15, 0.15, 0.15));
  });
  tree.add(bulbs);

  const hPos = new Float32Array(LIGHTS * 3);
  const hCol = new Float32Array(LIGHTS * 3);
  lightPts.forEach((p, i) => { hPos[i * 3] = p.x; hPos[i * 3 + 1] = p.y; hPos[i * 3 + 2] = p.z; });
  const haloGeo = new THREE.BufferGeometry();
  haloGeo.setAttribute("position", new THREE.BufferAttribute(hPos, 3));
  haloGeo.setAttribute("color", new THREE.BufferAttribute(hCol, 3));
  tree.add(new THREE.Points(haloGeo, new THREE.PointsMaterial({
    size: 0.55, map: GLOW, vertexColors: true, transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false
  })));

  // --- стеклянные шарики на кончиках веток ---
  const BALL_COLORS = [0xb3001b, 0xd4a017, 0x1f6fd6, 0x7b2cbf, 0xc0c0c8, 0x0f8a5f, 0xd81b60];
  const capMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 1, roughness: 0.3 });
  const stringMat = new THREE.LineBasicMaterial({ color: 0xd4af37 });
  const used = new Set();
  for (let i = 0; i < BALL_COUNT; i++) {
    // выбираем ветку на нужной высоте
    const wantY = 1.3 + (i / (BALL_COUNT - 1)) * 3.6;
    let best = 0, bestD = 1e9;
    branches.forEach((b, bi) => {
      if (used.has(bi)) return;
      const tip = b.curve.getPoint(0.9);
      const ang = Math.atan2(tip.z, tip.x);
      const d = Math.abs(tip.y - wantY) + Math.abs(Math.sin((ang - i * 2.4) / 2)) * 1.2;
      if (d < bestD) { bestD = d; best = bi; }
    });
    used.add(best);
    const b = branches[best];
    const hang = b.curve.getPoint(0.9);
    const r = 0.27 - i * 0.008;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 40),
      new THREE.MeshStandardMaterial({ color: BALL_COLORS[i], metalness: 0.85, roughness: 0.12, envMapIntensity: 1.4 }));
    ball.position.set(hang.x, hang.y - 0.18 - r, hang.z);
    ball.castShadow = true;
    ball.userData.index = i;
    ball.userData.baseY = ball.position.y;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.07, 12), capMat);
    cap.position.set(0, r + 0.02, 0);
    ball.add(cap);
    tree.add(ball);
    ornaments.push(ball);
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([hang, new THREE.Vector3(hang.x, hang.y - 0.18, hang.z)]), stringMat);
    tree.add(line);
  }

  // --- звезда на макушке ---
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? 0.2 : 0.46;
    const ang = (i / 10) * Math.PI * 2 + Math.PI / 2;
    i ? shape.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr) : shape.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
  }
  const starMat = new THREE.MeshStandardMaterial({ color: 0x8a7a50, metalness: 1, roughness: 0.25, emissive: 0x000000 });
  const star = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, {
    depth: 0.1, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.05, bevelSegments: 3
  }), starMat);
  star.geometry.center();
  star.position.y = TOP + 0.45;
  star.castShadow = true;
  tree.add(star);
  const starGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: GLOW, color: 0xffd27a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
  }));
  starGlow.scale.set(2.6, 2.6, 1);
  starGlow.position.y = TOP + 0.45;
  tree.add(starGlow);

  // --- снег на земле (края плавно исчезают) ---
  const fade = document.createElement("canvas");
  fade.width = fade.height = 128;
  const fg = fade.getContext("2d");
  const fgr = fg.createRadialGradient(64, 64, 10, 64, 64, 64);
  fgr.addColorStop(0, "#fff"); fgr.addColorStop(0.35, "#ddd"); fgr.addColorStop(1, "#000");
  fg.fillStyle = fgr; fg.fillRect(0, 0, 128, 128);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(4.6, 64), new THREE.MeshStandardMaterial({
    color: 0xb9c6e4, roughness: 1, opacity: 0.85, alphaMap: new THREE.CanvasTexture(fade), transparent: true
  }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // --- подарки под ёлкой ---
  function gift(x, z, w, h, d, color, ribbon, rot) {
    const g = new THREE.Group();
    const boxM = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.55 }));
    boxM.castShadow = boxM.receiveShadow = true;
    g.add(boxM);
    const rm = new THREE.MeshStandardMaterial({ color: ribbon, metalness: 0.6, roughness: 0.3 });
    const r1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.01, h + 0.01, 0.07), rm);
    const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, h + 0.01, d + 0.01), rm);
    const bow = new THREE.Mesh(new THREE.TorusKnotGeometry(0.07, 0.025, 40, 6, 2, 3), rm);
    bow.position.y = h / 2 + 0.06;
    g.add(r1, r2, bow);
    g.position.set(x, h / 2, z);
    g.rotation.y = rot;
    scene.add(g);
  }
  gift(1.1, 1.3, 0.7, 0.55, 0.6, 0xb3001b, 0xd4af37, 0.4);
  gift(-1.2, 1.1, 0.55, 0.75, 0.55, 0x1f4fa0, 0xe8e8f0, -0.3);
  gift(0.1, 1.9, 0.45, 0.4, 0.45, 0x0f6b4a, 0xd4af37, 0.9);
  gift(-0.45, 1.7, 0.35, 0.3, 0.35, 0xd4a017, 0xb3001b, 0.2);

  // --- размер ---
  function resize3d() {
    const w = box.clientWidth, h = box.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = w / h < 0.8 ? 17 : 16;
    camera.updateProjectionMatrix();
  }
  resize3d();
  window.addEventListener("resize", resize3d);

  function toScreen(obj) {
    const v = new THREE.Vector3();
    obj.getWorldPosition(v);
    v.project(camera);
    const rect = box.getBoundingClientRect();
    return [rect.left + (v.x + 1) / 2 * rect.width, rect.top + (1 - v.y) / 2 * rect.height];
  }

  // --- вращение пальцем / мышкой ---
  let dragging = false, lastX = 0, moved = 0, spin = 0.004;
  box.addEventListener("pointerdown", (e) => { dragging = true; lastX = e.clientX; moved = 0; });
  window.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    moved += Math.abs(dx);
    tree.rotation.y += dx * 0.01;
    spin = dx * 0.0015;
  });
  window.addEventListener("pointerup", (e) => {
    if (!dragging) return;
    dragging = false;
    if (moved < 8) handleTap(e);
  });

  const ray = new THREE.Raycaster();
  function handleTap(e) {
    const rect = box.getBoundingClientRect();
    const p = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    if (!treeLit) { lightUp(); return; }
    ray.setFromCamera(p, camera);
    const hit = ray.intersectObjects(ornaments, false)[0];
    if (hit) {
      hit.object.userData.swing = 1;
      openWish(hit.object.userData.index, ...toScreen(hit.object));
    }
  }

  // --- зажечь ёлку ---
  lightUp = function () {
    if (treeLit) return;
    treeLit = true;
    ac();
    document.getElementById("hint").innerHTML = "Нажимай на шарики — в них пожелания 🎁<br><small>Крути ёлку пальцем 👆</small>";
    const step = Math.max(8, Math.floor(2600 / LIGHTS));
    for (let i = 0; i < LIGHTS; i++) {
      setTimeout(() => {
        lOn[i] = true;
        if (i % 8 === 0) bell(600 + ((i / 8) % 10) * 70, 0, 0.05, 0.5);
      }, i * step);
    }
    setTimeout(() => {
      starMat.color.set(0xffd27a);
      starMat.emissive.set(0xffb020);
      starMat.emissiveIntensity = 1.2;
      starGlow.material.opacity = 0.95;
      sfx.wish();
      burst(...toScreen(star), 90);
      document.getElementById("share").classList.remove("hidden");
      if (new Date() >= target) setTimeout(celebrate, 600);
    }, LIGHTS * step + 150);
  };

  // --- анимация ---
  const clock = new THREE.Clock();
  (function animate() {
    const t = clock.getElapsedTime();
    if (!dragging) {
      tree.rotation.y += spin;
      spin += (0.004 - spin) * 0.03;
    }
    let lit = 0;
    for (let i = 0; i < LIGHTS; i++) {
      if (lOn[i]) {
        lit++;
        const k = 0.65 + 0.35 * Math.sin(t * 2.2 + i * 2.3);
        const c = bulbBase[i];
        bulbs.setColorAt(i, col.setRGB(c.r * 2 * k, c.g * 2 * k, c.b * 2 * k));
        hCol[i * 3] = c.r * k * 0.9; hCol[i * 3 + 1] = c.g * k * 0.9; hCol[i * 3 + 2] = c.b * k * 0.9;
      }
    }
    if (treeLit) {
      bulbs.instanceColor.needsUpdate = true;
      haloGeo.attributes.color.needsUpdate = true;
      warm.intensity = 1.6 * (lit / LIGHTS) * (0.9 + 0.1 * Math.sin(t * 3));
      starGlow.scale.setScalar(2.4 + Math.sin(t * 2.5) * 0.3);
    }
    star.rotation.y = Math.sin(t * 0.8) * 0.5;
    ornaments.forEach((b) => {
      const s = b.userData.swing || 0;
      if (s > 0) b.userData.swing = s - 0.012;
      b.position.y = b.userData.baseY + Math.sin(t * 12) * 0.04 * Math.max(0, s);
      b.rotation.z = Math.sin(t * 6) * 0.25 * Math.max(0, s);
    });
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  })();
}

// ========== Окошко с пожеланием ==========
const openedSet = new Set();
function openWish(i, x, y) {
  sfx.flip();
  burst(x, y, 40);
  openedSet.add(i);
  document.getElementById("popup-emoji").textContent = WISHES[i][0];
  document.getElementById("popup-text").textContent = WISHES[i][1];
  document.getElementById("popup").classList.remove("hidden");
}
document.getElementById("popup-close").addEventListener("click", () => {
  sfx.click();
  document.getElementById("popup").classList.add("hidden");
  if (openedSet.size === BALL_COUNT && !celebrated) celebrate();
});

// ========== Праздник: надпись, мелодия, салют ==========
function celebrate() {
  celebrated = true;
  const title = document.getElementById("title");
  const isNewYear = new Date() >= target;
  if (isNewYear) {
    // наступил Новый год: убираем счётчик
    newYearShown = true;
    title.innerHTML = "С Новым " + nextYear + " годом!";
    document.getElementById("countdown").classList.add("hidden");
  } else {
    // ещё декабрь: «с наступающим», счётчик остаётся
    title.innerHTML = "С наступающим " + nextYear + " годом!";
  }
  title.classList.remove("hidden");
  if (!muted && audio) playJingle();
  if (fireworksOn) return;
  fireworksOn = true;
  function launch() {
    const x = canvas.width * (0.15 + Math.random() * 0.7);
    const y = canvas.height * (0.1 + Math.random() * 0.35);
    sfx.firework();
    setTimeout(() => firework(x, y), 650);
  }
  // запуск чуть позже, когда страница полностью загрузилась
  setTimeout(() => { launch(); setInterval(launch, 1300); }, 300);
}

// «Jingle Bells» (народная мелодия, общественное достояние)
function playJingle() {
  const E = 659, G = 784, C = 523, D = 587, F = 698;
  const notes = [
    [E, 1], [E, 1], [E, 2], [E, 1], [E, 1], [E, 2],
    [E, 1], [G, 1], [C, 1.5], [D, .5], [E, 4],
    [F, 1], [F, 1], [F, 1.5], [F, .5], [F, 1], [E, 1], [E, 1], [E, .5], [E, .5],
    [E, 1], [D, 1], [D, 1], [E, 1], [D, 2], [G, 2]
  ];
  const beat = 0.22;
  let t = 0.4;
  notes.forEach(([f, d]) => {
    bell(f, t, 0.11, d * beat * 2.5);
    t += d * beat;
  });
  // бубенчики на каждую долю
  for (let i = 0; i < 32; i++) noise(0.4 + i * beat * 2, 0.08, 0.06, 7000, "highpass", 0.002, null, 1, 0.3);
}

// ========== Поделиться ==========
document.getElementById("make").addEventListener("click", async () => {
  sfx.click();
  const name = document.getElementById("friend").value.trim();
  const url = location.origin + location.pathname + (name ? "?to=" + encodeURIComponent(name) : "");
  try {
    if (navigator.share) {
      await navigator.share({ title: "С Новым годом! 🎄", url });
      return;
    }
    await navigator.clipboard.writeText(url);
  } catch (e) {
    prompt("Скопируй ссылку:", url);
    return;
  }
  document.getElementById("copied").classList.remove("hidden");
});

// ========== Частицы: конфетти и салют ==========
const canvas = document.getElementById("fx");
const ctx = canvas.getContext("2d");
let parts = [];
function resizeFx() { canvas.width = innerWidth; canvas.height = innerHeight; }
resizeFx();
addEventListener("resize", resizeFx);
const FX_COLORS = ["#ffd166", "#ff4d6d", "#4cc9f0", "#7ee8a2", "#c77dff", "#ffffff"];
const rc = () => FX_COLORS[Math.floor(Math.random() * FX_COLORS.length)];

function burst(x, y, n = 60) {
  for (let i = 0; i < n; i++) {
    parts.push({ x, y, vx: (Math.random() - 0.5) * 10, vy: -Math.random() * 9 - 2, g: 0.25,
      size: 4 + Math.random() * 5, color: rc(), life: 70 + Math.random() * 50, trail: false });
  }
}
function firework(x, y) {
  const color = rc(), color2 = rc();
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2, sp = 2 + Math.random() * 4;
    parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 0.04,
      size: 2.5, color: i % 3 ? color : color2, life: 70 + Math.random() * 40, trail: true });
  }
}
(function loop() {
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = "lighter";
  parts = parts.filter((p) => p.life > 0);
  for (const p of parts) {
    p.vy += p.g; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.life--;
    ctx.globalAlpha = Math.min(1, p.life / 30);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.trail ? p.size : p.size / 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  requestAnimationFrame(loop);
})();
