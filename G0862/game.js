const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const startBtn = document.getElementById("startBtn");
const retryBtn = document.getElementById("retryBtn");
const level2Btn = document.getElementById("level2Btn");
const muteBtn = document.getElementById("muteBtn");
const overlay = document.getElementById("overlay");
const scoreEl = document.getElementById("score");
const comboEl = document.getElementById("combo");
const progressEl = document.getElementById("progress");
const timeEl = document.getElementById("time");

const LANES = 4;
const LANE_WIDTH = canvas.width / LANES;
const HIT_LINE_Y = canvas.height - 80;
const NOTE_WIDTH = LANE_WIDTH - 40;
const NOTE_HEIGHT = 22;
const NOTE_SPEED = 300; // pixels per second in 960x540 logical space
const KEYS = ["d", "f", "j", "k"];
const LANE_COLORS = ["#38bdf8", "#a855f7", "#ec4899", "#22c55e"];

let isRunning = false;
let isLevelComplete = false;
let animationId = null;
let lastTime = 0;
let elapsedTime = 0;
let spawnTimer = 0;
let score = 0;
let combo = 0;
let notes = [];
let keyStates = [false, false, false, false];
let feedback = { text: "", color: "#ffffff", timer: 0 };
let hasInteracted = false;
let isPointerDown = false;
let sceneTime = 0;
let threadSeamIndex = 0;
const MAX_SEAMS = 5;

const LEVEL_1_SEAM_ORDER = ["top-node", "spindle-thread", "bottom-node"];
let currentLevel = 1;
let expectedSeamStep = 0;
let spoolRemaining = 10;
let spotlightAngle = 0;
let cracks = [];
let thermalHazard = { phase: "idle", timer: 0 };
let windAnimTimer = 0;
const prefersReducedMotion =
  window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const INITIAL_BOBBIN_OBJECTS = [
  {
    id: "top-node",
    shape: "ellipse",
    x: canvas.width - 135,
    y: canvas.height - 210,
    rx: 42,
    ry: 12,
    state: "idle",
    color: "#d97706",
    activeColor: "#fbbf24",
  },
  {
    id: "spindle-thread",
    shape: "rect",
    x: canvas.width - 153,
    y: canvas.height - 192,
    width: 36,
    height: 79,
    state: "idle",
    color: "#38bdf8",
    activeColor: "#7dd3fc",
  },
  {
    id: "bottom-node",
    shape: "ellipse",
    x: canvas.width - 135,
    y: canvas.height - 95,
    rx: 42,
    ry: 12,
    state: "idle",
    color: "#d97706",
    activeColor: "#fbbf24",
  },
  {
    id: "ceramic-pot",
    shape: "ellipse",
    x: 214,
    y: canvas.height - 86,
    rx: 14,
    ry: 18,
    state: "idle",
    color: "#c27d5a",
    activeColor: "#fb923c",
  },
];

let bobbinObjects = [];

function resetBobbinObjects() {
  bobbinObjects = INITIAL_BOBBIN_OBJECTS.map((obj) => ({ ...obj }));
  threadSeamIndex = 0;
  expectedSeamStep = 0;
  spoolRemaining = 10;
  spotlightAngle = 0;
  windAnimTimer = 0;
  thermalHazard = { phase: "idle", timer: 0 };
  cracks =
    currentLevel === 2
      ? [
          { x: 220, y: 180, vx: 65, vy: 40, length: 55, angle: 0.4 },
          { x: 540, y: 320, vx: -55, vy: 50, length: 65, angle: -0.6 },
          { x: 720, y: 140, vx: 45, vy: -60, length: 50, angle: 0.9 },
        ]
      : [];
}

resetBobbinObjects();

let audioCtx = null;
let isMuted = false;

function playTone(freq, duration = 0.08, type = "sine") {
  if (isMuted) return;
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
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

function playCue(cueType) {
  if (isMuted) return;
  if (cueType === "valid") {
    playTone(520, 0.07, "sine");
    setTimeout(() => playTone(680, 0.09, "sine"), 65);
  } else if (cueType === "warning") {
    playTone(220, 0.12, "triangle");
  } else if (cueType === "complete") {
    playTone(523, 0.09, "sine");
    setTimeout(() => playTone(659, 0.09, "sine"), 80);
    setTimeout(() => playTone(784, 0.16, "sine"), 160);
  }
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
  elapsedTime = 0;
  isLevelComplete = false;
  notes = [];
  spawnTimer = 0;
  hasInteracted = false;
  feedback = { text: "", color: "#ffffff", timer: 0 };
  resetBobbinObjects();
  updateHUD();
}

function updateHUD() {
  scoreEl.textContent = score;
  comboEl.textContent = combo;
  if (progressEl) {
    progressEl.textContent = `${expectedSeamStep}/${LEVEL_1_SEAM_ORDER.length}`;
  }
  if (timeEl) {
    timeEl.textContent = `${elapsedTime.toFixed(1)}s`;
  }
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
  if (isLevelComplete) return;
  elapsedTime += dt;
  sceneTime += dt;
  spawnTimer += dt;
  updateHUD();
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
  if (windAnimTimer > 0) {
    windAnimTimer = Math.max(0, windAnimTimer - dt);
  }

  if (currentLevel === 2) {
    spotlightAngle += dt * 0.75;
    for (const c of cracks) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      if (c.x < 40 || c.x > canvas.width - 40) c.vx *= -1;
      if (c.y < 60 || c.y > canvas.height - 60) c.vy *= -1;
    }
  }

  // Timed thermal crack hazard state machine
  thermalHazard.timer += dt;
  if (thermalHazard.phase === "idle" && thermalHazard.timer >= 5.0) {
    thermalHazard = { phase: "warning", timer: 0 };
  } else if (thermalHazard.phase === "warning" && thermalHazard.timer >= 2.0) {
    thermalHazard = { phase: "active", timer: 0 };
  } else if (thermalHazard.phase === "active" && thermalHazard.timer >= 2.5) {
    thermalHazard = { phase: "recovery", timer: 0 };
  } else if (thermalHazard.phase === "recovery" && thermalHazard.timer >= 2.0) {
    thermalHazard = { phase: "idle", timer: 0 };
  }
}

function drawKilnScene() {
  // Subtle workshop floor
  ctx.fillStyle = "#16192b";
  ctx.fillRect(0, canvas.height - 70, canvas.width, 70);

  // --- Left: Ceramic Kiln ---
  const kilnX = 48;
  const kilnY = canvas.height - 230;
  const kilnW = 140;
  const kilnH = 160;

  // Kiln chimney
  ctx.fillStyle = "#5c3a2e";
  ctx.fillRect(kilnX + 48, kilnY - 55, 44, 60);
  ctx.fillStyle = "#7c4d3a";
  ctx.fillRect(kilnX + 42, kilnY - 62, 56, 12);

  // Kiln dome & body
  ctx.fillStyle = "#8c4a32";
  ctx.beginPath();
  ctx.arc(kilnX + kilnW / 2, kilnY + 40, kilnW / 2, Math.PI, 0);
  ctx.lineTo(kilnX + kilnW, kilnY + kilnH);
  ctx.lineTo(kilnX, kilnY + kilnH);
  ctx.closePath();
  ctx.fill();

  // Kiln firebox arch with warm ember glow
  const glow = prefersReducedMotion ? 0.75 : 0.65 + 0.2 * Math.sin(sceneTime * 3);
  ctx.fillStyle = `rgba(251, 146, 60, ${glow})`;
  ctx.beginPath();
  ctx.arc(kilnX + kilnW / 2, kilnY + kilnH - 42, 28, Math.PI, 0);
  ctx.lineTo(kilnX + kilnW / 2 + 28, kilnY + kilnH);
  ctx.lineTo(kilnX + kilnW / 2 - 28, kilnY + kilnH);
  ctx.closePath();
  ctx.fill();

  // --- Right: Two-Node Bobbin ---
  const bobX = canvas.width - 135;
  const bobTopY = canvas.height - 210;
  const bobBotY = canvas.height - 95;

  // Central spindle
  ctx.fillStyle = "#94a3b8";
  ctx.fillRect(bobX - 8, bobTopY, 16, bobBotY - bobTopY);

  // Interactive bobbin & ceramic objects (with position, shape, state)
  for (const obj of bobbinObjects) {
    ctx.fillStyle = obj.state === "active" ? obj.activeColor : obj.color;
    if (obj.shape === "ellipse") {
      ctx.beginPath();
      ctx.ellipse(obj.x, obj.y, obj.rx, obj.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (obj.shape === "rect") {
      ctx.beginPath();
      ctx.roundRect(obj.x, obj.y, obj.width, obj.height, 8);
      ctx.fill();
    }
  }

  // --- Thread connecting Kiln area to Two-Node Bobbin ---
  const seamOffset = (threadSeamIndex / MAX_SEAMS) * 56;
  ctx.strokeStyle = "#7dd3fc";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(kilnX + kilnW + 26, canvas.height - 104);
  ctx.quadraticCurveTo(canvas.width / 2, canvas.height - 260, bobX - 16, bobTopY + 26 + seamOffset);
  ctx.stroke();

  // Draw wound seam rings on spindle (with winding animation)
  const animScale =
    !prefersReducedMotion && windAnimTimer > 0
      ? 1 + 0.18 * Math.sin((windAnimTimer / 0.35) * Math.PI)
      : 1;
  ctx.strokeStyle = "#e0f2fe";
  ctx.lineWidth = 2 * animScale;
  for (let s = 0; s < threadSeamIndex; s++) {
    const sy = bobTopY + 26 + (s / MAX_SEAMS) * 56;
    ctx.beginPath();
    ctx.moveTo(bobX - 18 * animScale, sy);
    ctx.lineTo(bobX + 18 * animScale, sy);
    ctx.stroke();
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawKilnScene();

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

  // Feedback text (success / failure reason)
  if (feedback.timer > 0 || isLevelComplete) {
    ctx.fillStyle = feedback.color;
    ctx.font = "bold 26px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(feedback.text, canvas.width / 2, HIT_LINE_Y - 48);
    if (feedback.reason) {
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "500 15px system-ui, sans-serif";
      ctx.fillText(feedback.reason, canvas.width / 2, HIT_LINE_Y - 22);
    }
  }

  // Level 2: Moving cracks, rotating spotlight & limited visibility
  if (currentLevel === 2) {
    for (const c of cracks) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.angle);
      ctx.strokeStyle = "#f97316";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-c.length / 2, 0);
      ctx.lineTo(-c.length / 6, -8);
      ctx.lineTo(c.length / 6, 8);
      ctx.lineTo(c.length / 2, 0);
      ctx.stroke();
      ctx.restore();
    }

    // Limited visibility mask with rotating spotlight cutout
    const spotX = canvas.width / 2 + Math.cos(spotlightAngle) * 240;
    const spotY = canvas.height / 2 + Math.sin(spotlightAngle) * 140;
    const grad = ctx.createRadialGradient(spotX, spotY, 55, spotX, spotY, 210);
    grad.addColorStop(0, "rgba(5, 7, 15, 0)");
    grad.addColorStop(1, "rgba(5, 7, 15, 0.88)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  // Thermal crack hazard visual indicator
  if (thermalHazard.phase !== "idle") {
    const phaseColors = {
      warning: "rgba(245, 158, 11, 0.22)",
      active: "rgba(239, 68, 68, 0.28)",
      recovery: "rgba(56, 189, 248, 0.16)",
    };
    const phaseLabels = {
      warning: "THERMAL CRACK WARNING",
      active: "THERMAL CRACK ACTIVE — DO NOT WIND!",
      recovery: "THERMAL RECOVERY...",
    };
    ctx.fillStyle = phaseColors[thermalHazard.phase];
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 14px system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(phaseLabels[thermalHazard.phase], canvas.width - 16, 26);
  }

  // Level Spool & Seam-Order HUD on canvas
  const nextSeam =
    expectedSeamStep < LEVEL_1_SEAM_ORDER.length
      ? LEVEL_1_SEAM_ORDER[expectedSeamStep]
      : "COMPLETE";
  ctx.fillStyle = "rgba(226, 232, 240, 0.9)";
  ctx.font = "600 14px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`Level ${currentLevel} | Spool: ${spoolRemaining} | Next Seam: ${nextSeam}`, 16, 26);

  // Short first-interaction hint
  if (isRunning && !hasInteracted) {
    ctx.fillStyle = "rgba(226, 232, 240, 0.85)";
    ctx.font = "600 16px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Tap a lane or press D F J K to hit the notes!", canvas.width / 2, 42);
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
if (muteBtn) {
  muteBtn.addEventListener("click", () => {
    isMuted = !isMuted;
    muteBtn.textContent = isMuted ? "Sound: OFF" : "Sound: ON";
  });
}
if (level2Btn) {
  level2Btn.addEventListener("click", () => {
    currentLevel = currentLevel === 1 ? 2 : 1;
    level2Btn.textContent = currentLevel === 2 ? "Level 1" : "Level 2";
    startGame();
  });
}

function hitTestBobbinObject(x, y) {
  for (const obj of bobbinObjects) {
    if (obj.shape === "ellipse") {
      const dx = (x - obj.x) / obj.rx;
      const dy = (y - obj.y) / obj.ry;
      if (dx * dx + dy * dy <= 1) return obj;
    } else if (obj.shape === "rect") {
      if (x >= obj.x && x <= obj.x + obj.width && y >= obj.y && y <= obj.y + obj.height) {
        return obj;
      }
    }
  }
  return null;
}

function finishAttempt(won, title, reason) {
  if (isLevelComplete) return;
  isLevelComplete = true;
  isRunning = false;
  if (animationId) {
    cancelAnimationFrame(animationId);
    animationId = null;
  }
  feedback = {
    text: title,
    reason,
    color: won ? "#22c55e" : "#ef4444",
    timer: 1.5,
  };
  playCue(won ? "complete" : "warning");
  draw();
}

function windThread(targetId = LEVEL_1_SEAM_ORDER[expectedSeamStep]) {
  if (isLevelComplete) return false;
  hasInteracted = true;
  if (spoolRemaining <= 0) {
    finishAttempt(
      false,
      `LEVEL ${currentLevel} FAILED`,
      "Out of spool before completing all seams. Press R or Retry."
    );
    return false;
  }

  const expectedId = LEVEL_1_SEAM_ORDER[expectedSeamStep];
  if (expectedSeamStep >= LEVEL_1_SEAM_ORDER.length) {
    feedback = {
      text: "LEVEL 1 COMPLETE!",
      reason: `All ${LEVEL_1_SEAM_ORDER.length} seams wound in order! Press R or Retry.`,
      color: "#22c55e",
      timer: 1.5,
    };
    if (!isRunning) draw();
    return false;
  }

  if (targetId !== expectedId) {
    feedback = {
      text: "WRONG SEAM ORDER",
      reason: `Expected "${expectedId}" next.`,
      color: "#f59e0b",
      timer: 1.0,
    };
    playTone(240, 0.1);
    if (!isRunning) draw();
    return false;
  }

  if (thermalHazard.phase === "active") {
    feedback = {
      text: "THERMAL HAZARD ACTIVE",
      reason: "Wait for the recovery phase before winding!",
      color: "#ef4444",
      timer: 1.0,
    };
    playTone(190, 0.12);
    if (!isRunning) draw();
    return false;
  }

  // Level 2-only rules: spotlight restriction & moving crack check
  if (currentLevel === 2) {
    const targetObj = bobbinObjects.find((o) => o.id === targetId);
    if (targetObj) {
      const spotX = canvas.width / 2 + Math.cos(spotlightAngle) * 240;
      const spotY = canvas.height / 2 + Math.sin(spotlightAngle) * 140;
      const distToSpot = Math.hypot(targetObj.x - spotX, targetObj.y - spotY);
      if (distToSpot > 210) {
        feedback = {
          text: "OUTSIDE SPOTLIGHT",
          reason: `Wait for the spotlight to illuminate "${targetId}".`,
          color: "#f59e0b",
          timer: 1.0,
        };
        playTone(260, 0.1);
        if (!isRunning) draw();
        return false;
      }

      const hitByCrack = cracks.some(
        (c) => Math.hypot(targetObj.x - c.x, targetObj.y - c.y) < 48
      );
      if (hitByCrack) {
        feedback = {
          text: "CRACK INTERFERENCE",
          reason: "A moving crack is blocking this seam!",
          color: "#ef4444",
          timer: 1.0,
        };
        playTone(200, 0.12);
        if (!isRunning) draw();
        return false;
      }
    }
  }

  // Legal move: consume spool and advance seam order
  spoolRemaining -= 1;
  expectedSeamStep += 1;
  threadSeamIndex = Math.min(MAX_SEAMS, threadSeamIndex + 1);
  windAnimTimer = prefersReducedMotion ? 0 : 0.35;
  score += 150;
  updateHUD();
  feedback = {
    text:
      expectedSeamStep === LEVEL_1_SEAM_ORDER.length
        ? "LEVEL 1 COMPLETE!"
        : `LEGAL MOVE! SEAM ${expectedSeamStep}/${LEVEL_1_SEAM_ORDER.length}`,
    reason:
      expectedSeamStep === LEVEL_1_SEAM_ORDER.length
        ? `All ${LEVEL_1_SEAM_ORDER.length} seams wound with ${spoolRemaining} spool left! Press R or Retry.`
        : "",
    color: "#22c55e",
    timer: 1.2,
  };
  playTone(540 + expectedSeamStep * 60, 0.08);
  if (expectedSeamStep === LEVEL_1_SEAM_ORDER.length) {
    const allGoalsMet =
      spoolRemaining >= 0 &&
      (currentLevel === 1 || thermalHazard.phase !== "active");
    if (allGoalsMet) {
      finishAttempt(
        true,
        `LEVEL ${currentLevel} COMPLETE!`,
        `All ${LEVEL_1_SEAM_ORDER.length} seams wound with ${spoolRemaining} spool left! Press R or Retry.`
      );
    } else {
      finishAttempt(
        false,
        `LEVEL ${currentLevel} FAILED`,
        "Thermal crack hazard active on final seam. Press R or Retry."
      );
    }
    return true;
  }
  if (!isRunning) draw();
  return true;
}

function clearInputs() {
  keyStates.fill(false);
  isPointerDown = false;
}

canvas.addEventListener("pointerdown", (e) => {
  if (isPointerDown || isLevelComplete) return;
  isPointerDown = true;
  const { x, y } = getCanvasCoords(e.clientX, e.clientY);
  const hitObj = hitTestBobbinObject(x, y);
  if (hitObj) {
    hitObj.state = hitObj.state === "active" ? "idle" : "active";
    windThread(hitObj.id);
  }
  if (!isRunning) return;
  hasInteracted = true;
  const lane = Math.min(LANES - 1, Math.max(0, Math.floor(x / LANE_WIDTH)));
  keyStates[lane] = true;
  handleHit(lane);
});

window.addEventListener("pointerup", clearInputs);
window.addEventListener("blur", clearInputs);

window.addEventListener("keydown", (e) => {
  const key = e.key.toLowerCase();
  if (key === "m" && !e.repeat && muteBtn) {
    muteBtn.click();
    return;
  }
  if (key === "r" && !e.repeat) {
    startGame();
    return;
  }
  if (e.code === "Enter" && !e.repeat && (isLevelComplete || !isRunning)) {
    startGame();
    return;
  }
  if (e.code === "Space" && !e.repeat) {
    e.preventDefault();
    if (!isLevelComplete) {
      windThread();
    }
    return;
  }
  const lane = KEYS.indexOf(key);
  if (lane !== -1 && !e.repeat) {
    keyStates[lane] = true;
    if (isRunning) {
      hasInteracted = true;
      handleHit(lane);
    }
  }
});

window.addEventListener("keyup", (e) => {
  const lane = KEYS.indexOf(key);
  if (lane !== -1) {
    keyStates[lane] = false;
  }
});

// Initial static render
draw();
