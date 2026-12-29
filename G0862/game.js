const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const startBtn = document.getElementById("startBtn");
const retryBtn = document.getElementById("retryBtn");
const overlay = document.getElementById("overlay");
const scoreEl = document.getElementById("score");
const comboEl = document.getElementById("combo");

const LANES = 4;
const LANE_WIDTH = canvas.width / LANES;
const HIT_LINE_Y = canvas.height - 80;
const NOTE_WIDTH = LANE_WIDTH - 40;
const NOTE_HEIGHT = 22;
const NOTE_SPEED = 300; // pixels per second in 960x540 logical space
const KEYS = ["d", "f", "j", "k"];
const LANE_COLORS = ["#38bdf8", "#a855f7", "#ec4899", "#22c55e"];

let isRunning = false;
let animationId = null;
let lastTime = 0;
let spawnTimer = 0;
let score = 0;
let combo = 0;
let notes = [];
let keyStates = [false, false, false, false];
let feedback = { text: "", color: "#ffffff", timer: 0 };

let audioCtx = null;

function playTone(freq, duration = 0.08) {
  if (!audioCtx) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (AudioContext) {
      audioCtx = new AudioContext();
    }
  }
  if (!audioCtx) return;
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

function getCanvasCoords(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * canvas.width,
    y: ((clientY - rect.top) / rect.height) * canvas.height,
  };
}

function resetGame() {
  score = 0;
  combo = 0;
  notes = [];
  spawnTimer = 0;
  feedback = { text: "", color: "#ffffff", timer: 0 };
  updateHUD();
}

function updateHUD() {
  scoreEl.textContent = score;
  comboEl.textContent = combo;
}

function spawnNote() {
  const lane = Math.floor(Math.random() * LANES);
  notes.push({
    lane,
    y: -NOTE_HEIGHT,
    hit: false,
  });
}

function handleHit(lane) {
  let targetIndex = -1;
  let bestDist = Infinity;

  for (let i = 0; i < notes.length; i++) {
    const note = notes[i];
    if (note.lane !== lane || note.hit) continue;
    const dist = Math.abs(note.y + NOTE_HEIGHT / 2 - HIT_LINE_Y);
    if (dist < bestDist) {
      bestDist = dist;
      targetIndex = i;
    }
  }

  if (targetIndex !== -1 && bestDist <= 55) {
    notes[targetIndex].hit = true;
    notes.splice(targetIndex, 1);

    if (bestDist <= 22) {
      score += 100;
      combo += 1;
      feedback = { text: "PERFECT", color: "#38bdf8", timer: 0.45 };
      playTone(520 + lane * 80);
    } else {
      score += 50;
      combo += 1;
      feedback = { text: "GOOD", color: "#22c55e", timer: 0.45 };
      playTone(400 + lane * 60);
    }
    updateHUD();
  }
}

function update(dt) {
  spawnTimer += dt;
  if (spawnTimer >= 0.55) {
    spawnTimer = 0;
    spawnNote();
  }

  for (let i = notes.length - 1; i >= 0; i--) {
    notes[i].y += NOTE_SPEED * dt;
    if (notes[i].y > canvas.height) {
      notes.splice(i, 1);
      combo = 0;
      feedback = { text: "MISS", color: "#ef4444", timer: 0.45 };
      updateHUD();
    }
  }

  if (feedback.timer > 0) {
    feedback.timer -= dt;
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Draw lanes
  for (let i = 0; i < LANES; i++) {
    const x = i * LANE_WIDTH;
    ctx.fillStyle = keyStates[i] ? "rgba(56, 189, 248, 0.12)" : "rgba(255, 255, 255, 0.02)";
    ctx.fillRect(x, 0, LANE_WIDTH, canvas.height);

    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();

    // Key label at bottom
    ctx.fillStyle = keyStates[i] ? LANE_COLORS[i] : "#64748b";
    ctx.font = "bold 20px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(KEYS[i].toUpperCase(), x + LANE_WIDTH / 2, HIT_LINE_Y + 44);
  }

  // Hit line
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, HIT_LINE_Y);
  ctx.lineTo(canvas.width, HIT_LINE_Y);
  ctx.stroke();

  // Notes
  for (const note of notes) {
    const x = note.lane * LANE_WIDTH + 20;
    ctx.fillStyle = LANE_COLORS[note.lane];
    ctx.beginPath();
    ctx.roundRect(x, note.y, NOTE_WIDTH, NOTE_HEIGHT, 6);
    ctx.fill();
  }

  // Feedback text
  if (feedback.timer > 0) {
    ctx.fillStyle = feedback.color;
    ctx.font = "bold 26px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(feedback.text, canvas.width / 2, HIT_LINE_Y - 48);
  }
}

function gameLoop(timestamp) {
  if (!isRunning) return;
  const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
  lastTime = timestamp;

  update(dt);
  draw();

  animationId = requestAnimationFrame(gameLoop);
}

function startGame() {
  resetGame();
  overlay.classList.add("hidden");
  isRunning = true;
  lastTime = performance.now();
  if (animationId) cancelAnimationFrame(animationId);
  animationId = requestAnimationFrame(gameLoop);
}

startBtn.addEventListener("click", startGame);
retryBtn.addEventListener("click", startGame);

canvas.addEventListener("pointerdown", (e) => {
  if (!isRunning) return;
  const { x } = getCanvasCoords(e.clientX, e.clientY);
  const lane = Math.min(LANES - 1, Math.max(0, Math.floor(x / LANE_WIDTH)));
  keyStates[lane] = true;
  handleHit(lane);
});

window.addEventListener("pointerup", () => {
  keyStates.fill(false);
});

window.addEventListener("keydown", (e) => {
  const key = e.key.toLowerCase();
  const lane = KEYS.indexOf(key);
  if (lane !== -1 && !e.repeat) {
    keyStates[lane] = true;
    if (isRunning) {
      handleHit(lane);
    }
  }
});

window.addEventListener("keyup", (e) => {
  const key = e.key.toLowerCase();
  const lane = KEYS.indexOf(key);
  if (lane !== -1) {
    keyStates[lane] = false;
  }
});

// Initial static render
draw();
