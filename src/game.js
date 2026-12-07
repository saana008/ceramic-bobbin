(function (global) {
  "use strict";

  const CB = (global.CeramicBobbin = global.CeramicBobbin || {});

  const WALL_MARGIN = 42;
  const PERFECT_HALF = 0.07;
  const GOOD_HALF = 0.19;
  const INTERACT_RANGE = 88;

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function pointToSegmentDist(px, py, x1, y1, x2, y2) {
    const vx = x2 - x1;
    const vy = y2 - y1;
    const wx = px - x1;
    const wy = py - y1;
    const lenSq = vx * vx + vy * vy;
    let t = lenSq > 0 ? (wx * vx + wy * vy) / lenSq : 0;
    t = clamp(t, 0, 1);
    const cx = x1 + t * vx;
    const cy = y1 + t * vy;
    return {
      dist: Math.hypot(px - cx, py - cy),
      cx,
      cy,
    };
  }

  class CeramicBobbinGame {
    constructor(opts) {
      this.canvas = opts.canvas;
      this.ctx = this.canvas.getContext("2d");
      this.audio = opts.audio;
      this.input = opts.input;
      this.renderer = opts.renderer;
      this.ui = opts.ui;

      this.mode = "title";
      this.levelIndex = 0;
      this.totalRunScore = 0;
      this.lastTimestamp = 0;
      this.elapsedLevelTime = 0;
      this.ambientTimer = 0;
      this.ratingTimer = 0;
      this.shakeTime = 0;
      this.shakeIntensity = 0;

      this.particles = [];
      this.ripples = [];
      this.floatingTexts = [];

      this.level = null;
      this.player = null;
      this.bobbins = [];
      this.spotlights = [];
      this.cracks = [];

      this.spool = 100;
      this.spoolMax = 100;
      this.lowThreadTriggered = false;

      this.score = 0;
      this.combo = 1;
      this.maxCombo = 1;
      this.perfectHits = 0;
      this.goodHits = 0;
      this.missHits = 0;
      this.loseReason = "";

      this._loop = this._loop.bind(this);
      requestAnimationFrame(this._loop);
    }

    startNewCampaign(startLevelIdx = 0) {
      this.totalRunScore = 0;
      this.loadLevel(startLevelIdx, true);
    }

    loadLevel(index, showIntro = true) {
      const levels = CB.LEVELS;
      this.levelIndex = clamp(index, 0, levels.length - 1);
      const def = levels[this.levelIndex];
      this.level = def;

      this.elapsedLevelTime = 0;
      this.particles = [];
      this.ripples = [];
      this.floatingTexts = [];
      this.shakeTime = 0;

      this.player = {
        x: def.playerStart.x,
        y: def.playerStart.y,
        vx: 0,
        vy: 0,
        radius: 16,
        speed: 225,
        angle: 0,
        walkPhase: 0,
        hp: 3,
        maxHp: 3,
        invulnTimer: 0,
        hurtFlash: 0,
        mountedBobbinId: null,
        nearbyBobbinId: null,
      };

      this.spoolMax = def.spoolMax;
      this.spool = def.spoolMax;
      this.lowThreadTriggered = false;

      this.score = 0;
      this.combo = 1;
      this.maxCombo = 1;
      this.perfectHits = 0;
      this.goodHits = 0;
      this.missHits = 0;

      this.spotlights = def.spotlights.map((s) => ({
        x: s.x,
        y: s.y,
        angle: s.angle,
        speed: s.speed,
        fov: s.fov,
        range: s.range,
        color: s.color,
      }));

      this.cracks = def.cracks.map((c) => ({
        ...c,
        status: "dormant",
        intensity: 0,
      }));

      this.bobbins = def.bobbins.map((b, idx) => ({
        id: b.id,
        index: idx,
        name: b.name,
        patternName: b.patternName,
        x: b.x,
        y: b.y,
        radius: b.radius,
        rhythmSpeed: b.rhythmSpeed,
        pegs: b.pegs.map((p) => ({ x: b.x + p.dx, y: b.y + p.dy })),
        sequence: b.sequence.slice(),
        stepIndex: 0,
        completed: false,
        tension: 100,
        rhythmPhase: idx * 1.1,
        rhythmPos: 0.5,
        litFactor: 0,
        pulse: 0,
      }));

      this.input.resetAll();
      this.ui.syncLevelHUD(this);

      if (showIntro) {
        this.setMode("intro");
      } else {
        this.setMode("playing");
      }
    }

    setMode(newMode) {
      this.mode = newMode;
      if (newMode === "playing") {
        this.input.resetAll();
      }
      this.input.updateTouchVisibility(newMode === "playing");
      this.ui.updateScreens(this);
    }

    togglePause() {
      if (this.mode === "playing") {
        this.input.resetAll();
        this.setMode("paused");
      } else if (this.mode === "paused") {
        this.input.resetAll();
        this.setMode("playing");
      }
    }

    _loop(timestamp) {
      if (!this.lastTimestamp) this.lastTimestamp = timestamp;
      const rawDt = (timestamp - this.lastTimestamp) / 1000;
      this.lastTimestamp = timestamp;
      const dt = Math.min(rawDt, 0.05);

      if (this.mode === "playing") {
        this.update(dt);
      } else if (this.mode === "paused") {
        if (this.input.consumeAction("pause")) {
          this.togglePause();
        }
      } else if (this.mode === "title" || this.mode === "intro") {
        // Gentle idle spotlight preview behind overlays
        this.elapsedLevelTime += dt * 0.5;
        if (this.spotlights.length > 0) {
          this.spotlights.forEach((s) => {
            s.angle = normalizeAngle(s.angle + s.speed * dt * 0.45);
          });
        }
      }

      this.render();
      requestAnimationFrame(this._loop);
    }

    update(dt) {
      this.elapsedLevelTime += dt;

      if (this.input.consumeAction("pause")) {
        this.togglePause();
        return;
      }

      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
      }

      if (this.ratingTimer > 0) {
        this.ratingTimer -= dt;
        if (this.ratingTimer <= 0) {
          this.ui.hideRating();
        }
      }

      // 1. Update Spotlights & Bobbin illumination
      this.spotlights.forEach((s) => {
        s.angle = normalizeAngle(s.angle + s.speed * dt);
      });

      this.bobbins.forEach((b) => {
        const targetLit = this.computeIllumination(b.x, b.y);
        b.litFactor += (targetLit - b.litFactor) * Math.min(1, dt * 8);
        if (b.pulse > 0) b.pulse = Math.max(0, b.pulse - dt * 2.5);
      });

      // 2. Update Thermal Cracks
      this._updateCracks(dt);

      // 3. Player Movement & Collision
      this._updatePlayer(dt);

      // 4. Bobbin proximity, Interact (E), and Winding (Space)
      this._updateBobbinInteraction(dt);

      // 5. Particles, Ripples, Floating Text
      this._updateEffects(dt);

      // 6. Check low-thread warning & win/loss
      const spoolPct = (this.spool / this.spoolMax) * 100;
      if (spoolPct <= 20 && spoolPct > 0) {
        if (!this.lowThreadTriggered) {
          this.lowThreadTriggered = true;
          this.audio.playLowThreadWarn();
        } else if (Math.floor(this.elapsedLevelTime * 2) % 6 === 0) {
          this.audio.playLowThreadWarn();
        }
      }

      if (this.spool <= 0 && !this._allBobbinsDone()) {
        this.spool = 0;
        this._triggerLose("Your thread spool ran empty before completing the chamber seams.");
        return;
      }

      this.ui.updateLiveHUD(this);
    }

    computeIllumination(x, y) {
      let maxLit = 0;
      for (let i = 0; i < this.spotlights.length; i++) {
        const s = this.spotlights[i];
        const dx = x - s.x;
        const dy = y - s.y;
        const dist = Math.hypot(dx, dy);
        if (dist > s.range) continue;
        const angToPoint = Math.atan2(dy, dx);
        const diff = Math.abs(normalizeAngle(angToPoint - s.angle));
        const halfFov = s.fov * 0.5;
        if (diff <= halfFov) {
          const edgeFactor = 1 - Math.pow(diff / halfFov, 2.2) * 0.45;
          const distFactor = 1 - Math.pow(dist / s.range, 2.5) * 0.35;
          maxLit = Math.max(maxLit, clamp(edgeFactor * distFactor, 0, 1));
        }
      }
      // Faint proximity lantern around player helps readability when standing right next to an object
      if (this.player) {
        const pDist = Math.hypot(x - this.player.x, y - this.player.y);
        if (pDist < 95) {
          maxLit = Math.max(maxLit, (1 - pDist / 95) * 0.38);
        }
      }
      return maxLit;
    }

    _updateCracks(dt) {
      this.ambientTimer += dt;
      const spawnAmbient = this.ambientTimer >= 0.08;
      if (spawnAmbient) this.ambientTimer = 0;

      for (let i = 0; i < this.cracks.length; i++) {
        const c = this.cracks[i];
        const cycle = (this.elapsedLevelTime + c.phase) % c.period;
        if (cycle >= c.activeAt && cycle < c.activeAt + c.activeLen) {
          c.status = "active";
          c.intensity = 1;
        } else if (cycle >= c.activeAt - c.warnLen && cycle < c.activeAt) {
          c.status = "warning";
          c.intensity = (cycle - (c.activeAt - c.warnLen)) / c.warnLen;
        } else {
          c.status = "dormant";
          c.intensity = 0;
        }

        if (spawnAmbient && (c.status === "active" || c.status === "warning")) {
          const t = Math.random();
          const px = c.x1 + (c.x2 - c.x1) * t;
          const py = c.y1 + (c.y2 - c.y1) * t;
          if (c.status === "active" || Math.random() < 0.45) {
            this.particles.push({
              x: px + (Math.random() - 0.5) * 8,
              y: py + (Math.random() - 0.5) * 8,
              vx: (Math.random() - 0.5) * 28,
              vy: -24 - Math.random() * 44,
              life: 0.35 + Math.random() * 0.35,
              maxLife: 0.7,
              size: c.status === "active" ? 3.2 : 2.1,
              color: c.status === "active" ? "#ff5d2e" : "#ffae42",
            });
          }
        }
      }
    }

    _updatePlayer(dt) {
      const p = this.player;
      if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      if (p.hurtFlash > 0) p.hurtFlash = Math.max(0, p.hurtFlash - dt);

      const move = this.input.getMoveVector();
      const isMounted = p.mountedBobbinId !== null;
      // Moving slowly or dismounting: while mounted, player stays anchored at bobbin rim;
      // pressing movement strongly (>0.55) after a short grace or pressing E lets you step off naturally?
      // Better: Keep E/INTERACT as explicit Mount/Dismount so player doesn't accidentally slip off when adjusting!
      // While mounted, player gently orbits/leans toward the current peg, and cannot walk away until pressing E.
      if (!isMounted) {
        const targetVx = move.x * p.speed;
        const targetVy = move.y * p.speed;
        const accel = 16;
        p.vx += (targetVx - p.vx) * Math.min(1, dt * accel);
        p.vy += (targetVy - p.vy) * Math.min(1, dt * accel);

        const speedMag = Math.hypot(p.vx, p.vy);
        if (speedMag > 14) {
          p.angle = Math.atan2(p.vy, p.vx);
          p.walkPhase += dt * (speedMag * 0.065);
          if (Math.random() < dt * 9) {
            this.particles.push({
              x: p.x - Math.cos(p.angle) * 10 + (Math.random() - 0.5) * 6,
              y: p.y - Math.sin(p.angle) * 10 + (Math.random() - 0.5) * 6,
              vx: (Math.random() - 0.5) * 12,
              vy: (Math.random() - 0.5) * 12,
              life: 0.32,
              maxLife: 0.32,
              size: 2.5,
              color: "rgba(210, 175, 140, 0.45)",
            });
          }
        }

        p.x += p.vx * dt;
        p.y += p.vy * dt;
        this._resolveCollisions(p);
      } else {
        p.vx = 0;
        p.vy = 0;
        const mounted = this._getBobbinById(p.mountedBobbinId);
        if (mounted) {
          p.angle = Math.atan2(mounted.y - p.y, mounted.x - p.x);
        }
      }

      // Check thermal crack damage
      if (p.invulnTimer <= 0) {
        for (let i = 0; i < this.cracks.length; i++) {
          const c = this.cracks[i];
          if (c.status !== "active") continue;
          const hit = pointToSegmentDist(p.x, p.y, c.x1, c.y1, c.x2, c.y2);
          if (hit.dist < p.radius + 7) {
            this._damagePlayer(hit.cx, hit.cy);
            break;
          }
        }
      }
    }

    _resolveCollisions(p) {
      // Chamber inner walls
      const minX = WALL_MARGIN + p.radius;
      const maxX = this.level.worldWidth - WALL_MARGIN - p.radius;
      const minY = WALL_MARGIN + p.radius;
      const maxY = this.level.worldHeight - WALL_MARGIN - p.radius;

      p.x = clamp(p.x, minX, maxX);
      p.y = clamp(p.y, minY, maxY);

      // Obstacles (AABB vs Circle)
      for (let i = 0; i < this.level.obstacles.length; i++) {
        const obs = this.level.obstacles[i];
        const closestX = clamp(p.x, obs.x, obs.x + obs.w);
        const closestY = clamp(p.y, obs.y, obs.y + obs.h);
        const dx = p.x - closestX;
        const dy = p.y - closestY;
        const dist = Math.hypot(dx, dy);
        if (dist < p.radius) {
          if (dist > 0.0001) {
            const overlap = p.radius - dist;
            p.x += (dx / dist) * overlap;
            p.y += (dy / dist) * overlap;
          } else {
            p.y = obs.y - p.radius;
          }
        }
      }

      // Solid ceramic bobbin pedestals (allow close approach, prevent walking right through center)
      for (let i = 0; i < this.bobbins.length; i++) {
        const b = this.bobbins[i];
        const solidR = b.radius * 0.72 + p.radius;
        const dx = p.x - b.x;
        const dy = p.y - b.y;
        const dist = Math.hypot(dx, dy);
        if (dist < solidR) {
          if (dist > 0.0001) {
            const overlap = solidR - dist;
            p.x += (dx / dist) * overlap;
            p.y += (dy / dist) * overlap;
          } else {
            p.y += solidR;
          }
        }
      }
    }

    _damagePlayer(hitX, hitY) {
      const p = this.player;
      p.hp = Math.max(0, p.hp - 1);
      p.invulnTimer = 1.45;
      p.hurtFlash = 0.5;
      this.shakeTime = 0.28;
      this.shakeIntensity = 9;

      // Interrupt winding if mounted
      if (p.mountedBobbinId !== null) {
        p.mountedBobbinId = null;
      }
      this.combo = 1;
      this.spool = Math.max(0, this.spool - 4);

      // Knockback away from crack
      const dx = p.x - hitX;
      const dy = p.y - hitY;
      const dist = Math.hypot(dx, dy) || 1;
      p.x += (dx / dist) * 28;
      p.y += (dy / dist) * 28;
      this._resolveCollisions(p);

      this.audio.playDamage();
      this._spawnBurst(p.x, p.y, "#ff5526", 18);
      this._addFloatingText(p.x, p.y - 24, "THERMAL BURN! -1", "#ff7052");
      this.ui.showRating("CRACK HIT!", "miss");
      this.ratingTimer = 0.85;

      if (p.hp <= 0) {
        this._triggerLose("Your heat shield shattered from glowing thermal floor cracks.");
      }
    }

    _updateBobbinInteraction(dt) {
      const p = this.player;

      // Update nearby bobbin detection
      let nearest = null;
      let bestDist = INTERACT_RANGE;
      for (let i = 0; i < this.bobbins.length; i++) {
        const b = this.bobbins[i];
        if (b.completed) continue;
        const d = Math.hypot(p.x - b.x, p.y - b.y);
        if (d < bestDist) {
          bestDist = d;
          nearest = b;
        }
      }
      p.nearbyBobbinId = nearest ? nearest.id : null;

      // Handle Interact (E)
      if (this.input.consumeAction("interact")) {
        if (p.mountedBobbinId !== null) {
          p.mountedBobbinId = null;
          this.audio.playDismount();
        } else if (nearest) {
          p.mountedBobbinId = nearest.id;
          this.audio.playMount();
          this.ripples.push({ x: nearest.x, y: nearest.y, r: nearest.radius, maxR: 78, alpha: 0.75, color: "#f4b956" });
        } else {
          this.ui.showToast("Move closer to an unfinished ceramic bobbin");
        }
      }

      // Advance rhythm indicator on mounted bobbin (and gently on others)
      const mounted = p.mountedBobbinId ? this._getBobbinById(p.mountedBobbinId) : null;
      if (mounted && !mounted.completed) {
        mounted.rhythmPhase += dt * mounted.rhythmSpeed * Math.PI;
        mounted.rhythmPos = 0.5 + 0.47 * Math.sin(mounted.rhythmPhase);

        // Gentle tension drift if player sits idle too long on a lit bobbin
        mounted.tension = Math.max(15, mounted.tension - dt * 1.4);

        if (this.input.consumeAction("wind")) {
          this._attemptWind(mounted);
        }
      } else {
        // If player presses Space while near an unmounted bobbin, remind them cleanly
        if (this.input.consumeAction("wind")) {
          if (nearest) {
            this.ui.showToast("Press E (or INTERACT) to mount thread onto " + nearest.name);
          }
        }
      }

      // Update contextual toast
      if (mounted) {
        this.ui.hideToast();
      } else if (nearest) {
        this.ui.showToast(`Press E / INTERACT to wind ${nearest.name} (${nearest.patternName})`);
      } else {
        this.ui.hideToast();
      }
    }

    _attemptWind(bobbin) {
      const offset = Math.abs(bobbin.rhythmPos - 0.5);
      const isLit = bobbin.litFactor > 0.22;

      if (offset <= PERFECT_HALF) {
        // PERFECT timing
        this.perfectHits += 1;
        this.combo = Math.min(8, this.combo + 1);
        this.maxCombo = Math.max(this.maxCombo, this.combo);
        const litBonus = isLit ? 1.2 : 1.0;
        const pts = Math.round(150 * this.combo * litBonus);
        this.score += pts;

        this.spool = Math.max(0, this.spool - this.level.threadCostPerfect);
        bobbin.tension = Math.min(100, bobbin.tension + 14);
        bobbin.stepIndex += 1;
        bobbin.pulse = 1;

        const pegIdx = bobbin.sequence[bobbin.stepIndex];
        const peg = bobbin.pegs[pegIdx];
        this._spawnBurst(peg.x, peg.y, "#ffe28a", 14);
        this._addFloatingText(bobbin.x, bobbin.y - 54, `PERFECT +${pts}`, "#ffe28a");
        this.ui.showRating(`PERFECT! x${this.combo}`, "perfect");
        this.ratingTimer = 0.75;
        this.audio.playPerfect(this.combo);
      } else if (offset <= GOOD_HALF) {
        // GOOD timing
        this.goodHits += 1;
        const pts = Math.round(90 * this.combo * (isLit ? 1.1 : 1.0));
        this.score += pts;

        this.spool = Math.max(0, this.spool - this.level.threadCostGood);
        bobbin.tension = Math.min(100, bobbin.tension + 4);
        bobbin.stepIndex += 1;
        bobbin.pulse = 0.65;

        const pegIdx = bobbin.sequence[bobbin.stepIndex];
        const peg = bobbin.pegs[pegIdx];
        this._spawnBurst(peg.x, peg.y, "#68d0f2", 9);
        this._addFloatingText(bobbin.x, bobbin.y - 54, `GOOD +${pts}`, "#8fe3ff");
        this.ui.showRating("GOOD STITCH", "good");
        this.ratingTimer = 0.65;
        this.audio.playGood();
      } else {
        // POOR / MISSED timing
        this.missHits += 1;
        this.combo = 1;
        this.score = Math.max(0, this.score - 35);
        this.spool = Math.max(0, this.spool - this.level.threadCostMiss);
        bobbin.tension = Math.max(0, bobbin.tension - 32);
        this.shakeTime = 0.14;
        this.shakeIntensity = 4;

        if (bobbin.tension <= 0 && bobbin.stepIndex > 0) {
          bobbin.stepIndex -= 1;
          bobbin.tension = 45;
          this._addFloatingText(bobbin.x, bobbin.y - 54, "TENSION SNAPPED!", "#ff6e59");
        } else {
          this._addFloatingText(bobbin.x, bobbin.y - 54, "FRAYED! -TENSION", "#ff8c7a");
        }

        this._spawnBurst(bobbin.x, bobbin.y, "#ff5b42", 10);
        this.ui.showRating("TIMING OFF!", "miss");
        this.ratingTimer = 0.7;
        this.audio.playMiss();
      }

      // Check bobbin completion
      if (bobbin.stepIndex >= bobbin.sequence.length - 1) {
        bobbin.completed = true;
        this.player.mountedBobbinId = null;
        const clearBonus = 300 + Math.round(bobbin.tension * 2);
        this.score += clearBonus;

        this.ripples.push({ x: bobbin.x, y: bobbin.y, r: bobbin.radius, maxR: 115, alpha: 0.95, color: "#4cd195" });
        this._spawnBurst(bobbin.x, bobbin.y, "#4cd195", 24);
        this._addFloatingText(bobbin.x, bobbin.y - 68, `SEAM SEALED +${clearBonus}`, "#7ef7be");
        this.audio.playBobbinComplete();

        if (this._allBobbinsDone()) {
          this._triggerWin();
        }
      }
    }

    _allBobbinsDone() {
      return this.bobbins.every((b) => b.completed);
    }

    _triggerWin() {
      const spoolBonus = Math.round(this.spool * 8);
      const shieldBonus = this.player.hp * 150;
      this.score += spoolBonus + shieldBonus;
      this.totalRunScore += this.score;
      this.audio.playLevelWin();

      if (this.levelIndex >= CB.LEVELS.length - 1) {
        this.setMode("escape");
      } else {
        this.setMode("win");
      }
    }

    _triggerLose(reason) {
      this.loseReason = reason;
      this.audio.playGameOver();
      this.setMode("lose");
    }

    _getBobbinById(id) {
      for (let i = 0; i < this.bobbins.length; i++) {
        if (this.bobbins[i].id === id) return this.bobbins[i];
      }
      return null;
    }

    _spawnBurst(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * 115;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0.35 + Math.random() * 0.35,
          maxLife: 0.7,
          size: 2.2 + Math.random() * 2.5,
          color,
        });
      }
    }

    _addFloatingText(x, y, text, color) {
      this.floatingTexts.push({
        x,
        y,
        text,
        color,
        life: 1.05,
        maxLife: 1.05,
      });
    }

    _updateEffects(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.94;
        pt.vy *= 0.94;
        pt.life -= dt;
        if (pt.life <= 0) this.particles.splice(i, 1);
      }

      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const rp = this.ripples[i];
        rp.r += (rp.maxR - rp.r) * Math.min(1, dt * 6);
        rp.alpha -= dt * 1.6;
        if (rp.alpha <= 0) this.ripples.splice(i, 1);
      }

      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.y -= dt * 32;
        ft.life -= dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }
    }

    render() {
      this.renderer.render(this);
    }
  }

  CB.CeramicBobbinGame = CeramicBobbinGame;
  CB.WALL_MARGIN = WALL_MARGIN;
})(window);
