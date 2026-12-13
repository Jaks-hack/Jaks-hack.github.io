// ========== 1. Данные поздравления ==========
// Если ссылку сделали в админ-панели, данные лежат после знака # в адресе.
// Если нет, берутся эти тексты по умолчанию.
const DEFAULTS = {
  name: "Сестрёнка",
  age: 8,
  from: "Твой брат",
  emoji: "🦄",
  theme: "pink",
  subtitle: "Твой день рождения в первый день года, значит, весь год твой!",
  wishes: [
    "Пусть каждый день будет весёлым! 😄",
    "Пусть сбудутся все твои мечты! 🌟",
    "Будь здоровой и самой счастливой! 💖"
  ],
  letter: "Дорогая сестрёнка!\nПоздравляю тебя с днём рождения! Ты у меня самая лучшая. Расти большой, умной и доброй. Я всегда буду рядом!",
  final: "ты самая лучшая!"
};

const THEMES = {
  pink:   { main: "#ff5fa2", light: "#ffd1e6" },
  purple: { main: "#b46bff", light: "#e6d1ff" },
  blue:   { main: "#3fb8ff", light: "#cfeeff" },
  mint:   { main: "#2fd6a3", light: "#c9f7e8" }
};

function decodeData(text) {
  try {
    text = text.replace(/-/g, "+").replace(/_/g, "/");
    while (text.length % 4) text += "=";
    const bin = atob(text);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch (e) {
    return {};
  }
}

const hash = location.hash.slice(1);
const data = Object.assign({}, DEFAULTS, hash ? decodeData(hash) : {});
if (!Array.isArray(data.wishes) || data.wishes.length < 3) data.wishes = DEFAULTS.wishes;

// цвет темы
const theme = THEMES[data.theme] || THEMES.pink;
document.documentElement.style.setProperty("--main", theme.main);
document.documentElement.style.setProperty("--light", theme.light);

// вставляем тексты
document.getElementById("name").textContent = data.name;
document.getElementById("age").textContent = data.age;
document.getElementById("subtitle").textContent = data.subtitle;
document.getElementById("final-text").textContent = data.name + ", " + data.final;
document.getElementById("final-emoji").textContent = data.emoji;
document.getElementById("sign").textContent = data.from;
document.title = "С днём рождения, " + data.name + "!";

// ========== 2. Снег ==========
const snow = document.getElementById("snow");
for (let i = 0; i < 40; i++) {
  const flake = document.createElement("span");
  flake.className = "snowflake";
  flake.textContent = "❄";
  flake.style.left = Math.random() * 100 + "vw";
  flake.style.fontSize = 10 + Math.random() * 16 + "px";
  flake.style.animationDuration = 6 + Math.random() * 8 + "s";
  flake.style.animationDelay = -Math.random() * 14 + "s";
  snow.appendChild(flake);
}

// ========== 3. Конфетти и салют ==========
const canvas = document.getElementById("confetti");
const ctx = canvas.getContext("2d");
const COLORS = [theme.main, "#ffe066", "#8b5cf6", "#4ade80", "#38bdf8", "#ffffff"];
let parts = [];

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
resize();
window.addEventListener("resize", resize);

function randomColor() {
  return COLORS[Math.floor(Math.random() * COLORS.length)];
}

// конфетти летит вверх и падает
function burst(x, y, count = 80) {
  for (let i = 0; i < count; i++) {
    parts.push({
      x, y,
      vx: (Math.random() - 0.5) * 12,
      vy: -Math.random() * 12 - 3,
      g: 0.3,
      size: 6 + Math.random() * 6,
      color: randomColor(),
      life: 90 + Math.random() * 60,
      rot: Math.random() * 6,
      vr: (Math.random() - 0.5) * 0.3
    });
  }
}

// салют разлетается кругом
function firework(x, y) {
  const color = randomColor();
  for (let i = 0; i < 60; i++) {
    const angle = (i / 60) * Math.PI * 2;
    const speed = 3 + Math.random() * 3;
    parts.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      g: 0.05,
      size: 4,
      color,
      life: 60 + Math.random() * 30,
      rot: 0,
      vr: 0
    });
  }
}

function animate() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  parts = parts.filter((p) => p.life > 0);
  for (const p of parts) {
    p.vy += p.g;
    p.vx *= 0.99;
    p.x += p.vx;
    p.y += p.vy;
    p.rot += p.vr;
    p.life--;
    ctx.save();
    ctx.globalAlpha = Math.min(1, p.life / 30);
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    ctx.restore();
  }
  requestAnimationFrame(animate);
}
animate();

function centerOf(el) {
  const r = el.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2];
}

// ========== 4. Переход между экранами ==========
const screens = document.querySelectorAll(".screen");
let current = 0;
const onEnter = {};

function show(index) {
  screens[current].classList.remove("active");
  current = index;
  screens[current].classList.add("active");
  if (onEnter[current]) onEnter[current]();
}

document.querySelectorAll("[data-next]").forEach((btn) => {
  btn.addEventListener("click", () => show(current + 1));
});

// ========== ЭКРАН 1: подарок ==========
const gift = document.getElementById("gift");
gift.addEventListener("click", () => {
  if (gift.classList.contains("shake") || gift.classList.contains("open")) return;
  gift.classList.add("shake");
  setTimeout(() => {
    gift.classList.remove("shake");
    gift.classList.add("open");
    const [x, y] = centerOf(gift);
    burst(x, y - 40, 150);
  }, 800);
  setTimeout(() => show(1), 2200);
});

// ========== ЭКРАН 2: шарики ==========
let popped = 0;
onEnter[1] = () => {
  const box = document.getElementById("balloons");
  if (box.children.length) return;
  for (let i = 0; i < 10; i++) {
    const b = document.createElement("div");
    b.className = "balloon";
    b.style.setProperty("--c", randomColor());
    b.style.left = 5 + Math.random() * 85 + "%";
    b.style.animationDuration = 7 + Math.random() * 6 + "s";
    b.style.animationDelay = -Math.random() * 8 + "s";
    if (i % 3 === 0) b.textContent = data.emoji;
    b.addEventListener("click", () => {
      const [x, y] = centerOf(b);
      burst(x, y, 30);
      b.remove();
      popped++;
      document.getElementById("pop-hint").textContent = "Лопнуто шариков: " + popped + " 🎈";
    });
    box.appendChild(b);
  }
  const [x, y] = centerOf(document.getElementById("name"));
  burst(x, y, 120);
};

// ========== ЭКРАН 3: торт ==========
onEnter[2] = () => {
  const box = document.getElementById("candles");
  if (box.children.length) return;
  const count = Math.min(Math.max(parseInt(data.age) || 1, 1), 12);
  let left = count;
  for (let i = 0; i < count; i++) {
    const candle = document.createElement("div");
    candle.className = "candle";
    const flame = document.createElement("div");
    flame.className = "flame";
    candle.appendChild(flame);
    candle.addEventListener("click", () => {
      if (flame.classList.contains("out")) return;
      flame.classList.add("out");
      left--;
      if (left === 0) {
        document.getElementById("wish-msg").classList.remove("hidden");
        document.getElementById("cake-next").classList.remove("hidden");
        const [x, y] = centerOf(box);
        burst(x, y, 150);
      }
    });
    box.appendChild(candle);
  }
};

// ========== ЭКРАН 4: три сюрприза ==========
onEnter[3] = () => {
  const box = document.getElementById("cards");
  if (box.children.length) return;
  let opened = 0;
  data.wishes.slice(0, 3).forEach((wish, i) => {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = '<div class="card-inner"><div class="card-front"></div><div class="card-back"></div></div>';
    card.querySelector(".card-front").textContent = ["🎁", "⭐", "🎀"][i];
    card.querySelector(".card-back").textContent = wish;
    card.addEventListener("click", () => {
      if (card.classList.contains("flipped")) return;
      card.classList.add("flipped");
      const [x, y] = centerOf(card);
      burst(x, y, 50);
      opened++;
      if (opened === 3) document.getElementById("cards-next").classList.remove("hidden");
    });
    box.appendChild(card);
  });
};

// ========== ЭКРАН 5: письмо ==========
const envelope = document.getElementById("envelope");
envelope.addEventListener("click", () => {
  envelope.classList.add("hidden");
  document.getElementById("envelope-hint").classList.add("hidden");
  document.getElementById("letter").classList.remove("hidden");
  const out = document.getElementById("letter-text");
  const text = data.letter;
  let i = 0;
  const timer = setInterval(() => {
    out.textContent = text.slice(0, ++i);
    if (i >= text.length) {
      clearInterval(timer);
      document.getElementById("sign").classList.remove("hidden");
      document.getElementById("letter-next").classList.remove("hidden");
    }
  }, 45);
});

// ========== ЭКРАН 6: финал ==========
onEnter[5] = () => {
  setInterval(() => {
    firework(
      Math.random() * canvas.width,
      Math.random() * canvas.height * 0.6
    );
  }, 500);
};

document.getElementById("again").addEventListener("click", () => location.reload());
