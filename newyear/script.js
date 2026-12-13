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

function updateTimer() {
  const diff = target - new Date();
  if (diff <= 0) {
    if (!celebrated) celebrate();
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

// ========== 3D-ёлка (Three.js) ==========
let treeLit = false;
const ornaments = [];
const BALL_COUNT = 7;
let lightUp = () => {};

if (typeof THREE === "undefined") {
  document.getElementById("hint").textContent = "Ёлка не загрузилась — обнови страницу 🔄";
} else {
  const box = document.getElementById("tree3d");
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  box.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 3.4, 12.5);
  camera.lookAt(0, 3.1, 0);

  scene.add(new THREE.AmbientLight(0xffffff, 0.45));
  const keyLight = new THREE.PointLight(0xfff0d0, 1.3, 40);
  keyLight.position.set(5, 8, 7);
  scene.add(keyLight);
  const rimLight = new THREE.PointLight(0x6c8cff, 0.8, 40);
  rimLight.position.set(-6, 4, -5);
  scene.add(rimLight);

  const tree = new THREE.Group();
  scene.add(tree);

  // мягкая круглая «точка» для частиц
  function dotTexture() {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, "rgba(255,255,255,1)");
    grd.addColorStop(0.35, "rgba(255,255,255,0.8)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }
  const DOT = dotTexture();

  const H = 6, R = 2.5;
  // радиус ёлки на высоте y: конус с «ярусами» из веток
  function radiusAt(y) {
    const k = 1 - y / H;
    const tier = (y / H * 6) % 1;
    return R * k * (0.72 + 0.28 * (1 - tier));
  }

  // --- хвоя: тысячи зелёных точек ---
  const NEEDLES = 9000;
  const nPos = new Float32Array(NEEDLES * 3);
  const nCol = new Float32Array(NEEDLES * 3);
  const green = new THREE.Color();
  for (let i = 0; i < NEEDLES; i++) {
    const y = H * (1 - Math.sqrt(Math.random()));
    const r = radiusAt(y) * Math.sqrt(0.35 + 0.65 * Math.random());
    const a = Math.random() * Math.PI * 2;
    nPos[i * 3] = Math.cos(a) * r;
    nPos[i * 3 + 1] = y;
    nPos[i * 3 + 2] = Math.sin(a) * r;
    green.setHSL(0.36 + Math.random() * 0.06, 0.65, 0.18 + Math.random() * 0.22);
    if (Math.random() < 0.04) green.setHSL(0.55, 0.2, 0.9); // снежинки на ветках
    nCol[i * 3] = green.r; nCol[i * 3 + 1] = green.g; nCol[i * 3 + 2] = green.b;
  }
  const needleGeo = new THREE.BufferGeometry();
  needleGeo.setAttribute("position", new THREE.BufferAttribute(nPos, 3));
  needleGeo.setAttribute("color", new THREE.BufferAttribute(nCol, 3));
  tree.add(new THREE.Points(needleGeo, new THREE.PointsMaterial({
    size: 0.19, map: DOT, vertexColors: true, transparent: true, depthWrite: false
  })));

  // --- ствол ---
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.36, 1, 16),
    new THREE.MeshStandardMaterial({ color: 0x6b3f1f, roughness: 0.9 })
  );
  trunk.position.y = -0.4;
  tree.add(trunk);

  // --- гирлянда: спираль из огоньков ---
  const LIGHTS = 170;
  const lPos = new Float32Array(LIGHTS * 3);
  const lCol = new Float32Array(LIGHTS * 3);
  const lBase = [];
  const lOn = new Array(LIGHTS).fill(false);
  const PALETTE = [0xff4d6d, 0xffd166, 0x4cc9f0, 0x7ee8a2, 0xc77dff].map((c) => new THREE.Color(c));
  for (let i = 0; i < LIGHTS; i++) {
    const t = i / LIGHTS;
    const y = 0.25 + t * (H - 0.6);
    const a = t * Math.PI * 2 * 7;
    const r = radiusAt(y) * 0.98 + 0.05;
    lPos[i * 3] = Math.cos(a) * r;
    lPos[i * 3 + 1] = y;
    lPos[i * 3 + 2] = Math.sin(a) * r;
    lBase.push(PALETTE[i % PALETTE.length]);
    lCol[i * 3] = lCol[i * 3 + 1] = lCol[i * 3 + 2] = 0.12;
  }
  const lightGeo = new THREE.BufferGeometry();
  lightGeo.setAttribute("position", new THREE.BufferAttribute(lPos, 3));
  lightGeo.setAttribute("color", new THREE.BufferAttribute(lCol, 3));
  tree.add(new THREE.Points(lightGeo, new THREE.PointsMaterial({
    size: 0.42, map: DOT, vertexColors: true, transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending
  })));

  // --- шарики-сюрпризы ---
  const BALL_COLORS = [0xe63946, 0xffd166, 0x4cc9f0, 0xc77dff, 0xff8c42, 0x7ee8a2, 0xf72585];
  for (let i = 0; i < BALL_COUNT; i++) {
    const y = 0.7 + (i / (BALL_COUNT - 1)) * 3.9;
    const a = i * 2.4;
    const r = radiusAt(y) * 0.95 + 0.12;
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 32, 32),
      new THREE.MeshStandardMaterial({
        color: BALL_COLORS[i], metalness: 0.55, roughness: 0.22,
        emissive: BALL_COLORS[i], emissiveIntensity: 0.12
      })
    );
    ball.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    ball.userData.index = i;
    tree.add(ball);
    ornaments.push(ball);
  }

  // --- звезда на макушке ---
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? 0.22 : 0.5;
    const ang = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(ang) * rr, y = Math.sin(ang) * rr;
    i ? shape.lineTo(x, y) : shape.moveTo(x, y);
  }
  const starMat = new THREE.MeshStandardMaterial({
    color: 0x777777, metalness: 0.7, roughness: 0.3, emissive: 0x000000
  });
  const star = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 }),
    starMat
  );
  star.geometry.center();
  star.position.y = H + 0.35;
  tree.add(star);
  const starGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: DOT, color: 0xffd166, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false
  }));
  starGlow.scale.set(2.4, 2.4, 1);
  starGlow.position.y = H + 0.35;
  tree.add(starGlow);

  // --- размер ---
  function resize() {
    const w = box.clientWidth, h = box.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener("resize", resize);

  // экранные координаты точки в 3D (для конфетти)
  function toScreen(obj) {
    const v = new THREE.Vector3();
    obj.getWorldPosition(v);
    v.project(camera);
    const rect = box.getBoundingClientRect();
    return [rect.left + (v.x + 1) / 2 * rect.width, rect.top + (1 - v.y) / 2 * rect.height];
  }

  // --- вращение пальцем / мышкой ---
  let dragging = false, startX = 0, lastX = 0, moved = 0, spin = 0.006;
  box.addEventListener("pointerdown", (e) => {
    dragging = true; startX = lastX = e.clientX; moved = 0;
  });
  window.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    moved += Math.abs(dx);
    tree.rotation.y += dx * 0.012;
    spin = dx * 0.002;
  });
  window.addEventListener("pointerup", (e) => {
    if (!dragging) return;
    dragging = false;
    if (moved < 8) handleTap(e);
  });

  const ray = new THREE.Raycaster();
  function handleTap(e) {
    const rect = box.getBoundingClientRect();
    const p = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    ray.setFromCamera(p, camera);
    const hit = ray.intersectObjects(ornaments)[0];
    if (!treeLit) { lightUp(); return; }
    if (hit) {
      const b = hit.object;
      b.userData.bounce = 1;
      openWish(b.userData.index, ...toScreen(b));
    }
  }

  // --- зажечь ёлку ---
  lightUp = function () {
    if (treeLit) return;
    treeLit = true;
    ac();
    document.getElementById("hint").innerHTML = "Нажимай на шарики — в них пожелания 🎁<br><small>Крути ёлку пальцем 👆</small>";
    const step = 18;
    for (let i = 0; i < LIGHTS; i++) {
      setTimeout(() => {
        lOn[i] = true;
        if (i % 6 === 0) bell(600 + (i / 6 % 10) * 70, 0, 0.05, 0.5);
      }, i * step);
    }
    setTimeout(() => {
      starMat.color.set(0xffd166);
      starMat.emissive.set(0xffb300);
      starMat.emissiveIntensity = 0.9;
      starGlow.material.opacity = 0.9;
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
      spin += (0.006 - spin) * 0.03; // плавно возвращаемся к медленному вращению
    }
    for (let i = 0; i < LIGHTS; i++) {
      const c = lBase[i];
      const k = lOn[i] ? 0.55 + 0.45 * Math.sin(t * 3 + i * 1.7) : 0.12;
      lCol[i * 3] = lOn[i] ? c.r * k : k;
      lCol[i * 3 + 1] = lOn[i] ? c.g * k : k;
      lCol[i * 3 + 2] = lOn[i] ? c.b * k : k;
    }
    lightGeo.attributes.color.needsUpdate = true;
    star.rotation.y = t * 1.2;
    if (treeLit) starGlow.scale.setScalar(2.2 + Math.sin(t * 3) * 0.3);
    ornaments.forEach((b) => {
      if (b.userData.bounce > 0) {
        b.userData.bounce -= 0.04;
        b.scale.setScalar(1 + Math.sin(b.userData.bounce * Math.PI) * 0.4);
      }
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
  // все шарики открыты — праздничный салют
  if (openedSet.size === BALL_COUNT && !celebrated) celebrate();
});

// ========== Праздник: надпись, мелодия, салют ==========
function celebrate() {
  celebrated = true;
  document.getElementById("countdown").classList.add("hidden");
  document.getElementById("title").classList.remove("hidden");
  if (!muted && audio) playJingle();
  function launch() {
    const x = canvas.width * (0.15 + Math.random() * 0.7);
    const y = canvas.height * (0.1 + Math.random() * 0.35);
    sfx.firework();
    setTimeout(() => firework(x, y), 650);
  }
  launch();
  setInterval(launch, 1300);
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
function resize() { canvas.width = innerWidth; canvas.height = innerHeight; }
resize();
addEventListener("resize", resize);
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
