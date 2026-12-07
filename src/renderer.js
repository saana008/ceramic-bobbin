(function (global) {
  "use strict";

  const CB = (global.CeramicBobbin = global.CeramicBobbin || {});

  class KilnRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.lightCanvas = document.createElement("canvas");
      this.lightCtx = this.lightCanvas.getContext("2d");
      this.camera = { x: 480, y: 290 };
      this.dpr = 1;
      this.viewW = 960;
      this.viewH = 580;
    }

    resize() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(global.devicePixelRatio || 1, 2);
      const w = Math.max(300, Math.floor(rect.width));
      const h = Math.max(240, Math.floor(rect.height));

      if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
        this.canvas.width = Math.floor(w * dpr);
        this.canvas.height = Math.floor(h * dpr);
        this.lightCanvas.width = CB.WORLD_WIDTH;
        this.lightCanvas.height = CB.WORLD_HEIGHT;
      }
      this.dpr = dpr;
      this.viewW = w;
      this.viewH = h;
    }

    render(game) {
      this.resize();
      const ctx = this.ctx;
      const level = game.level;
      if (!level) return;

      const worldW = level.worldWidth;
      const worldH = level.worldHeight;

      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.fillStyle = "#0e0806";
      ctx.fillRect(0, 0, this.viewW, this.viewH);

      // Compute responsive transform (full chamber in landscape, smart player-tracking zoom in portrait)
      const isPortrait = this.viewH > this.viewW * 1.05;
      let scale;
      if (isPortrait) {
        scale = Math.max(this.viewW / 610, Math.min(this.viewW / worldW, this.viewH / worldH) * 1.5);
      } else {
        scale = Math.min(this.viewW / worldW, this.viewH / worldH);
      }

      const targetCamX = isPortrait && game.player ? game.player.x : worldW / 2;
      const targetCamY = isPortrait && game.player ? game.player.y : worldH / 2;
      this.camera.x += (targetCamX - this.camera.x) * 0.14;
      this.camera.y += (targetCamY - this.camera.y) * 0.14;

      const halfVisibleW = this.viewW / (2 * scale);
      const halfVisibleH = this.viewH / (2 * scale);
      let camX = this.camera.x;
      let camY = this.camera.y;

      if (halfVisibleW * 2 < worldW) {
        camX = Math.max(halfVisibleW, Math.min(worldW - halfVisibleW, camX));
      } else {
        camX = worldW / 2;
      }
      if (halfVisibleH * 2 < worldH) {
        camY = Math.max(halfVisibleH, Math.min(worldH - halfVisibleH, camY));
      } else {
        camY = worldH / 2;
      }

      let shakeX = 0;
      let shakeY = 0;
      if (game.shakeTime > 0) {
        shakeX = (Math.random() - 0.5) * game.shakeIntensity * 2;
        shakeY = (Math.random() - 0.5) * game.shakeIntensity * 2;
      }

      ctx.translate(this.viewW / 2 + shakeX, this.viewH / 2 + shakeY);
      ctx.scale(scale, scale);
      ctx.translate(-camX, -camY);

      // 1. Floor & Kiln Architecture
      this._drawFloor(ctx, game, worldW, worldH);

      // 2. Thermal Crack Lines
      this._drawCracks(ctx, game);

      // 3. Ripples
      this._drawRipples(ctx, game);

      // 4. Bobbins (bases, pegs, threads)
      this._drawBobbins(ctx, game);

      // 5. Obstacles & Shadows
      this._drawObstacles(ctx, game);

      // 6. Player Character
      if (game.player) {
        this._drawPlayer(ctx, game);
      }

      // 7. Particles
      this._drawParticles(ctx, game);

      // 8. Darkness & Rotating Spotlight Mask
      this._drawLightingMask(ctx, game, worldW, worldH);

      // 9. Active Cracks High-Heat Glow & Floating Texts above darkness
      this._drawPostLightGlows(ctx, game);

      ctx.restore();
    }

    _drawFloor(ctx, game, w, h) {
      const m = CB.WALL_MARGIN;
      // Outer kiln brick wall
      ctx.fillStyle = "#2b1912";
      ctx.fillRect(0, 0, w, h);

      // Brick pattern along perimeter
      ctx.strokeStyle = "rgba(18, 9, 6, 0.7)";
      ctx.lineWidth = 2;
      for (let x = 0; x < w; x += 48) {
        ctx.strokeRect(x, 4, 46, m - 8);
        ctx.strokeRect(x + 20, h - m + 4, 46, m - 8);
      }
      for (let y = m; y < h - m; y += 44) {
        ctx.strokeRect(4, y, m - 8, 42);
        ctx.strokeRect(w - m + 4, y, m - 8, 42);
      }

      // Inner terracotta floor
      const floorGrad = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w * 0.62);
      floorGrad.addColorStop(0, "#4e2f21");
      floorGrad.addColorStop(0.65, "#3a2218");
      floorGrad.addColorStop(1, "#26150f");
      ctx.fillStyle = floorGrad;
      ctx.fillRect(m, m, w - m * 2, h - m * 2);

      // Tile grid
      ctx.strokeStyle = "rgba(25, 13, 8, 0.42)";
      ctx.lineWidth = 1.5;
      const tile = 54;
      ctx.beginPath();
      for (let x = m + tile; x < w - m; x += tile) {
        ctx.moveTo(x, m);
        ctx.lineTo(x, h - m);
      }
      for (let y = m + tile; y < h - m; y += tile) {
        ctx.moveTo(m, y);
        ctx.lineTo(w - m, y);
      }
      ctx.stroke();

      // Inner border trim
      ctx.strokeStyle = "#8a5335";
      ctx.lineWidth = 3;
      ctx.strokeRect(m, m, w - m * 2, h - m * 2);

      // North Exit Kiln Gate (glows when all bobbins completed)
      const allDone = game.bobbins.length > 0 && game.bobbins.every((b) => b.completed);
      const gateW = 110;
      const gateX = w / 2 - gateW / 2;
      ctx.fillStyle = allDone ? "#2b5c47" : "#1c100b";
      ctx.fillRect(gateX, 8, gateW, m - 6);
      ctx.strokeStyle = allDone ? "#7ef7be" : "#b87846";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(gateX, 8, gateW, m - 6);

      ctx.fillStyle = allDone ? "#aefce0" : "#c79e79";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(allDone ? "KILN GATE OPEN" : "KILN GATE SEALED", w / 2, 28);
    }

    _drawCracks(ctx, game) {
      const t = game.elapsedLevelTime;
      for (let i = 0; i < game.cracks.length; i++) {
        const c = game.cracks[i];
        const pts = this._getJaggedLine(c, i);

        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        if (c.status === "dormant") {
          ctx.strokeStyle = "rgba(18, 8, 5, 0.85)";
          ctx.lineWidth = 7;
          this._strokePolyline(ctx, pts);
          ctx.strokeStyle = "rgba(120, 42, 18, 0.35)";
          ctx.lineWidth = 2;
          this._strokePolyline(ctx, pts);
        } else if (c.status === "warning") {
          const pulse = 0.5 + 0.5 * Math.sin(t * 22);
          ctx.strokeStyle = `rgba(255, 140, 40, ${0.3 + c.intensity * 0.45 * pulse})`;
          ctx.lineWidth = 18;
          this._strokePolyline(ctx, pts);

          ctx.strokeStyle = "#ffae42";
          ctx.lineWidth = 5;
          this._strokePolyline(ctx, pts);
        } else {
          // Active blazing thermal crack
          ctx.shadowColor = "#ff4518";
          ctx.shadowBlur = 18;
          ctx.strokeStyle = "rgba(255, 72, 24, 0.65)";
          ctx.lineWidth = 20;
          this._strokePolyline(ctx, pts);

          ctx.strokeStyle = "#ff5b24";
          ctx.lineWidth = 9;
          this._strokePolyline(ctx, pts);

          ctx.strokeStyle = "#ffe694";
          ctx.lineWidth = 3.2;
          this._strokePolyline(ctx, pts);
        }
        ctx.restore();
      }
    }

    _getJaggedLine(c, seed) {
      if (c._jaggedPts) return c._jaggedPts;
      const segments = 6;
      const pts = [];
      const dx = c.x2 - c.x1;
      const dy = c.y2 - c.y1;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      for (let s = 0; s <= segments; s++) {
        const frac = s / segments;
        const jitter = s === 0 || s === segments ? 0 : Math.sin(seed * 13.7 + s * 5.3) * 8;
        pts.push({
          x: c.x1 + dx * frac + nx * jitter,
          y: c.y1 + dy * frac + ny * jitter,
        });
      }
      c._jaggedPts = pts;
      return pts;
    }

    _strokePolyline(ctx, pts) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();
    }

    _drawObstacles(ctx, game) {
      const obsList = game.level.obstacles;
      for (let i = 0; i < obsList.length; i++) {
        const o = obsList[i];
        // Drop shadow
        ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
        ctx.fillRect(o.x + 6, o.y + 8, o.w, o.h);

        // Brick/clay body
        const grad = ctx.createLinearGradient(o.x, o.y, o.x, o.y + o.h);
        grad.addColorStop(0, "#75432c");
        grad.addColorStop(1, "#4a2719");
        ctx.fillStyle = grad;
        ctx.fillRect(o.x, o.y, o.w, o.h);

        // Rim highlight
        ctx.strokeStyle = "#b37452";
        ctx.lineWidth = 2;
        ctx.strokeRect(o.x + 1, o.y + 1, o.w - 2, o.h - 2);

        // Decorative inner kiln brick lines
        ctx.strokeStyle = "rgba(26, 12, 7, 0.55)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(o.x + 8, o.y + 8, o.w - 16, o.h - 16);

        // Glowing grate on Central Kiln / Brazier
        if (o.label.includes("Kiln") || o.label.includes("Brazier")) {
          const cx = o.x + o.w / 2;
          const cy = o.y + o.h / 2;
          const glow = 0.65 + 0.35 * Math.sin(game.elapsedLevelTime * 4);
          const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, o.w * 0.36);
          g.addColorStop(0, `rgba(255, 220, 120, ${glow})`);
          g.addColorStop(0.6, `rgba(255, 92, 28, ${glow * 0.75})`);
          g.addColorStop(1, "rgba(120, 30, 10, 0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(cx, cy, o.w * 0.36, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    _drawBobbins(ctx, game) {
      const t = game.elapsedLevelTime;
      for (let i = 0; i < game.bobbins.length; i++) {
        const b = game.bobbins[i];
        const isMounted = game.player && game.player.mountedBobbinId === b.id;
        const isNearby = game.player && game.player.nearbyBobbinId === b.id;
        const vis = b.completed ? 1 : Math.max(0.28, b.litFactor);

        ctx.save();
        // Stone pedestal shadow
        ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
        ctx.beginPath();
        ctx.arc(b.x + 4, b.y + 6, b.radius + 8, 0, Math.PI * 2);
        ctx.fill();

        // Outer peg ring platform
        ctx.fillStyle = b.completed ? "rgba(42, 92, 72, 0.45)" : "rgba(44, 28, 19, 0.75)";
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius + 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isMounted
          ? "#f4b956"
          : isNearby
          ? "rgba(244, 185, 86, 0.75)"
          : "rgba(180, 125, 80, 0.3)";
        ctx.lineWidth = isMounted ? 3 : 1.5;
        ctx.stroke();

        // Faint target seam preview (clearer when spotlight hits bobbin!)
        ctx.save();
        ctx.globalAlpha = b.completed ? 0.9 : 0.14 + 0.52 * b.litFactor;
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = "#8fd4f5";
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let s = 0; s < b.sequence.length; s++) {
          const p = b.pegs[b.sequence[s]];
          if (s === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
        ctx.restore();

        // Completed stitches in glowing glazed thread
        if (b.stepIndex > 0) {
          ctx.save();
          ctx.strokeStyle = b.completed ? "#5ff0b1" : "#ffe08c";
          ctx.lineWidth = b.completed ? 4.2 : 3.6;
          ctx.shadowColor = b.completed ? "#4cd195" : "#f4b956";
          ctx.shadowBlur = 10;
          ctx.beginPath();
          for (let s = 0; s <= b.stepIndex; s++) {
            const p = b.pegs[b.sequence[s]];
            if (s === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          }
          ctx.stroke();
          ctx.restore();
        }

        // Next target segment highlight when active
        if (!b.completed && b.stepIndex < b.sequence.length - 1) {
          const fromP = b.pegs[b.sequence[b.stepIndex]];
          const toP = b.pegs[b.sequence[b.stepIndex + 1]];
          ctx.save();
          ctx.globalAlpha = 0.25 + 0.65 * vis;
          ctx.strokeStyle = "#5ad2ff";
          ctx.lineWidth = 2.5;
          ctx.setLineDash([6, 4]);
          ctx.lineDashOffset = -t * 28;
          ctx.beginPath();
          ctx.moveTo(fromP.x, fromP.y);
          ctx.lineTo(toP.x, toP.y);
          ctx.stroke();
          ctx.restore();
        }

        // Ceramic Bobbin Center Body (glazed porcelain + terracotta)
        const pulseScale = 1 + b.pulse * 0.09;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.scale(pulseScale, pulseScale);

        const ceramicGrad = ctx.createRadialGradient(-8, -8, 4, 0, 0, b.radius);
        if (b.completed) {
          ceramicGrad.addColorStop(0, "#d8fff0");
          ceramicGrad.addColorStop(0.55, "#4da8da");
          ceramicGrad.addColorStop(1, "#1e4b68");
        } else {
          ceramicGrad.addColorStop(0, "#fff2dc");
          ceramicGrad.addColorStop(0.55, "#d89c6a");
          ceramicGrad.addColorStop(1, "#7c3f23");
        }
        ctx.fillStyle = ceramicGrad;
        ctx.beginPath();
        ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
        ctx.fill();

        // Glazed porcelain rings
        ctx.strokeStyle = b.completed ? "#8bf7c7" : "#f4b956";
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.strokeStyle = "rgba(40, 95, 135, 0.7)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, b.radius * 0.62, 0, Math.PI * 2);
        ctx.stroke();

        // Center spindle hole
        ctx.fillStyle = "#1d100a";
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fill();

        // Bobbin progress text
        ctx.fillStyle = b.completed ? "#aefce0" : "#fff5e4";
        ctx.font = "bold 11px monospace";
        ctx.textAlign = "center";
        ctx.fillText(
          b.completed ? "SEALED" : `${b.stepIndex}/${b.sequence.length - 1}`,
          0,
          b.radius + 14
        );
        ctx.restore();

        // Draw Winding Pegs
        const nextPegIdx = !b.completed ? b.sequence[b.stepIndex + 1] : -1;
        const currPegIdx = !b.completed ? b.sequence[b.stepIndex] : -1;

        for (let pIdx = 0; pIdx < b.pegs.length; pIdx++) {
          const peg = b.pegs[pIdx];
          const isTarget = pIdx === nextPegIdx;
          const isCurrent = pIdx === currPegIdx;

          if (isTarget) {
            const beaconR = 11 + Math.sin(t * 7) * 3;
            ctx.save();
            ctx.globalAlpha = 0.35 + 0.6 * vis;
            ctx.strokeStyle = "#ffe07d";
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(peg.x, peg.y, beaconR, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          ctx.fillStyle = b.completed
            ? "#7ef7be"
            : isTarget
            ? "#ffe28a"
            : isCurrent
            ? "#68d0f2"
            : "#d6bba0";
          ctx.beginPath();
          ctx.arc(peg.x, peg.y, isTarget ? 7.5 : 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#2b160d";
          ctx.lineWidth = 1.8;
          ctx.stroke();
        }

        // On-canvas Rhythm Arc when mounted on this bobbin
        if (isMounted && !b.completed) {
          this._drawOnBobbinRhythm(ctx, b);
        }

        ctx.restore();
      }
    }

    _drawOnBobbinRhythm(ctx, b) {
      const arcR = b.radius + 35;
      const startAng = -Math.PI * 0.82;
      const endAng = -Math.PI * 0.18;
      const span = endAng - startAng;

      ctx.save();
      // Background track arc
      ctx.strokeStyle = "rgba(18, 10, 7, 0.88)";
      ctx.lineWidth = 10;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(b.x, b.y, arcR, startAng, endAng);
      ctx.stroke();

      // Good zone arc (0.31..0.69)
      ctx.strokeStyle = "rgba(90, 200, 245, 0.75)";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(b.x, b.y, arcR, startAng + span * 0.31, startAng + span * 0.69);
      ctx.stroke();

      // Perfect zone arc (0.43..0.57)
      ctx.strokeStyle = "#ffe28a";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(b.x, b.y, arcR, startAng + span * 0.43, startAng + span * 0.57);
      ctx.stroke();

      // Moving indicator needle
      const curAng = startAng + span * b.rhythmPos;
      const nx = b.x + Math.cos(curAng) * arcR;
      const ny = b.y + Math.sin(curAng) * arcR;
      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = "#ffe28a";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(nx, ny, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawPlayer(ctx, game) {
      const p = game.player;
      if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 16) % 2 === 0) {
        // Blink during post-hit invulnerability
        ctx.save();
        ctx.globalAlpha = 0.45;
      } else {
        ctx.save();
      }

      const bob = Math.sin(p.walkPhase) * 2.2;

      // Ground shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 11, 15, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(p.x, p.y + bob);
      ctx.rotate(p.angle);

      // Thread satchel on back
      ctx.fillStyle = "#8c4a27";
      ctx.strokeStyle = "#f4b956";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (typeof ctx.roundRect === "function") {
        ctx.roundRect(-16, -9, 9, 18, 4);
      } else {
        ctx.rect(-16, -9, 9, 18);
      }
      ctx.fill();
      ctx.stroke();

      // Protective pottery workshop apron & coat
      ctx.fillStyle = p.hurtFlash > 0 ? "#ff684a" : "#2f5d80";
      ctx.strokeStyle = "#d98b4e";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Heat-resistant gloves reaching forward
      ctx.fillStyle = "#c9743d";
      ctx.beginPath();
      ctx.arc(12, -8, 4.5, 0, Math.PI * 2);
      ctx.arc(12, 8, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Protective kiln hood / helmet
      ctx.fillStyle = "#e3c59e";
      ctx.strokeStyle = "#75432c";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(2, 0, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Brass workshop goggles facing forward
      ctx.fillStyle = "#7de0ff";
      ctx.strokeStyle = "#b87938";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(8, -3.6, 2.7, 0, Math.PI * 2);
      ctx.arc(8, 3.6, 2.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();

      // Draw active taut thread line from player's hands to mounted bobbin
      if (p.mountedBobbinId) {
        const b = game._getBobbinById(p.mountedBobbinId);
        if (b && !b.completed) {
          const targetPeg = b.pegs[b.sequence[b.stepIndex]];
          ctx.save();
          ctx.strokeStyle = "#ffe28a";
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(p.x + Math.cos(p.angle) * 12, p.y + Math.sin(p.angle) * 12);
          ctx.lineTo(targetPeg.x, targetPeg.y);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    _drawParticles(ctx, game) {
      for (let i = 0; i < game.particles.length; i++) {
        const pt = game.particles[i];
        const alpha = Math.max(0, pt.life / pt.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    _drawRipples(ctx, game) {
      for (let i = 0; i < game.ripples.length; i++) {
        const rp = game.ripples[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, rp.alpha);
        ctx.strokeStyle = rp.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    _drawLightingMask(ctx, game, worldW, worldH) {
      const lctx = this.lightCtx;
      lctx.save();
      lctx.clearRect(0, 0, worldW, worldH);

      // Base workshop darkness (subtle shadows outside the spotlight cone)
      lctx.fillStyle = "rgba(8, 5, 4, 0.78)";
      lctx.fillRect(0, 0, worldW, worldH);

      // Punch out illuminated regions smoothly
      lctx.globalCompositeOperation = "destination-out";

      // Rotating spotlights
      for (let i = 0; i < game.spotlights.length; i++) {
        const s = game.spotlights[i];
        const halfFov = s.fov * 0.5;
        const grad = lctx.createRadialGradient(s.x, s.y, 18, s.x, s.y, s.range);
        grad.addColorStop(0, "rgba(255, 255, 255, 1)");
        grad.addColorStop(0.75, "rgba(255, 255, 255, 0.92)");
        grad.addColorStop(1, "rgba(255, 255, 255, 0)");

        lctx.fillStyle = grad;
        lctx.beginPath();
        lctx.moveTo(s.x, s.y);
        lctx.arc(s.x, s.y, s.range, s.angle - halfFov, s.angle + halfFov);
        lctx.closePath();
        lctx.fill();
      }

      // Small personal goggle-lamp glow around player so player never gets lost in darkness
      if (game.player) {
        const pg = lctx.createRadialGradient(
          game.player.x,
          game.player.y,
          14,
          game.player.x,
          game.player.y,
          105
        );
        pg.addColorStop(0, "rgba(255, 255, 255, 0.85)");
        pg.addColorStop(1, "rgba(255, 255, 255, 0)");
        lctx.fillStyle = pg;
        lctx.beginPath();
        lctx.arc(game.player.x, game.player.y, 105, 0, Math.PI * 2);
        lctx.fill();
      }

      // Completed bobbins emit gentle ceramic seal glow
      for (let i = 0; i < game.bobbins.length; i++) {
        const b = game.bobbins[i];
        if (!b.completed) continue;
        const bg = lctx.createRadialGradient(b.x, b.y, 10, b.x, b.y, 85);
        bg.addColorStop(0, "rgba(255, 255, 255, 0.7)");
        bg.addColorStop(1, "rgba(255, 255, 255, 0)");
        lctx.fillStyle = bg;
        lctx.beginPath();
        lctx.arc(b.x, b.y, 85, 0, Math.PI * 2);
        lctx.fill();
      }

      lctx.restore();

      // Composite darkness layer onto main canvas
      ctx.drawImage(this.lightCanvas, 0, 0);

      // Additive warm spotlight beam tint + brass lamp hub
      for (let i = 0; i < game.spotlights.length; i++) {
        const s = game.spotlights[i];
        const halfFov = s.fov * 0.5;
        ctx.save();
        const beamGrad = ctx.createRadialGradient(s.x, s.y, 10, s.x, s.y, s.range);
        beamGrad.addColorStop(0, s.color);
        beamGrad.addColorStop(1, "rgba(255, 200, 120, 0)");
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.arc(s.x, s.y, s.range, s.angle - halfFov, s.angle + halfFov);
        ctx.closePath();
        ctx.fill();

        // Brass spotlight emitter
        ctx.fillStyle = "#d99b43";
        ctx.strokeStyle = "#fff1c7";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    _drawPostLightGlows(ctx, game) {
      // Keep active/warning thermal cracks faintly visible through darkness for fair dodging
      for (let i = 0; i < game.cracks.length; i++) {
        const c = game.cracks[i];
        if (c.status === "dormant") continue;
        const pts = this._getJaggedLine(c, i);
        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.globalAlpha = c.status === "active" ? 0.72 : 0.35;
        ctx.strokeStyle = c.status === "active" ? "#ff682e" : "#ffaa3b";
        ctx.lineWidth = c.status === "active" ? 5 : 3;
        this._strokePolyline(ctx, pts);
        ctx.restore();
      }

      // Floating score/feedback texts
      for (let i = 0; i < game.floatingTexts.length; i++) {
        const ft = game.floatingTexts[i];
        const alpha = Math.max(0, ft.life / ft.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = "800 13px sans-serif";
        ctx.textAlign = "center";
        ctx.strokeStyle = "rgba(15, 8, 5, 0.9)";
        ctx.lineWidth = 3.5;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }
    }
  }

  CB.KilnRenderer = KilnRenderer;
})(window);
