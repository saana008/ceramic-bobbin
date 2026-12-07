(function (global) {
  "use strict";

  const CB = (global.CeramicBobbin = global.CeramicBobbin || {});

  function byId(id) {
    return document.getElementById(id);
  }

  function createStatBox(label, value) {
    const box = document.createElement("div");
    box.className = "stat-box";
    const lbl = document.createElement("span");
    lbl.className = "stat-box-label";
    lbl.textContent = label;
    const val = document.createElement("span");
    val.className = "stat-box-value";
    val.textContent = value;
    box.appendChild(lbl);
    box.appendChild(val);
    return box;
  }

  class UIController {
    constructor() {
      this.hud = byId("hud");
      this.hudLevel = byId("hud-level");
      this.hudHearts = byId("hud-hearts");
      this.hudBobbins = byId("hud-bobbins");
      this.spoolPanel = byId("spool-panel");
      this.spoolCore = byId("spool-core");
      this.hudSpoolPct = byId("hud-spool-pct");
      this.hudSpoolBar = byId("hud-spool-bar");
      this.lowThreadBanner = byId("low-thread-banner");
      this.hudScore = byId("hud-score");
      this.hudCombo = byId("hud-combo");
      this.muteIcon = byId("mute-icon");

      this.windingHud = byId("winding-hud");
      this.windingName = byId("winding-bobbin-name");
      this.windingPattern = byId("winding-pattern-name");
      this.rhythmCursor = byId("rhythm-cursor");
      this.tensionFill = byId("tension-fill");
      this.windingProgressText = byId("winding-progress-text");

      this.contextToast = byId("context-toast");
      this.ratingPopup = byId("rating-popup");

      this.screens = {
        title: byId("screen-title"),
        levels: byId("screen-levels"),
        intro: byId("screen-intro"),
        pause: byId("screen-pause"),
        win: byId("screen-win"),
        lose: byId("screen-lose"),
        escape: byId("screen-escape"),
      };
    }

    buildLevelGrid(onSelect) {
      const grid = byId("level-grid");
      grid.innerHTML = "";
      CB.LEVELS.forEach((lvl, idx) => {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "level-card";
        card.innerHTML = `
          <span class="level-card-num">CHAMBER ${lvl.id}</span>
          <span class="level-card-title">${lvl.name}</span>
          <span class="level-card-meta">${lvl.bobbins.length} Bobbins • ${lvl.cracks.length} Cracks</span>
        `;
        card.addEventListener("click", () => onSelect(idx));
        grid.appendChild(card);
      });
    }

    updateScreens(game) {
      const mode = game.mode;
      const showHud = mode !== "title" && mode !== "levels";
      this.hud.classList.toggle("hidden", !showHud);

      Object.keys(this.screens).forEach((key) => {
        const shouldShow =
          (key === "title" && mode === "title") ||
          (key === "levels" && mode === "levels") ||
          (key === "intro" && mode === "intro") ||
          (key === "pause" && mode === "paused") ||
          (key === "win" && mode === "win") ||
          (key === "lose" && mode === "lose") ||
          (key === "escape" && mode === "escape");
        this.screens[key].classList.toggle("hidden", !shouldShow);
      });

      if (mode !== "playing") {
        this.windingHud.classList.add("hidden");
        this.hideToast();
        this.hideRating();
      }

      if (mode === "intro") this._populateIntro(game);
      if (mode === "win") this._populateWin(game);
      if (mode === "lose") this._populateLose(game);
      if (mode === "escape") this._populateEscape(game);
    }

    syncLevelHUD(game) {
      this.hudLevel.textContent = `${game.level.id} / ${CB.LEVELS.length}`;
      this.updateLiveHUD(game);
    }

    updateLiveHUD(game) {
      const p = game.player;
      if (!p) return;

      // Hearts
      if (this.hudHearts.childElementCount !== p.maxHp) {
        this.hudHearts.innerHTML = "";
        for (let i = 0; i < p.maxHp; i++) {
          const pip = document.createElement("span");
          pip.className = "heart-pip";
          this.hudHearts.appendChild(pip);
        }
      }
      const pips = this.hudHearts.children;
      for (let i = 0; i < pips.length; i++) {
        pips[i].classList.toggle("lost", i >= p.hp);
      }

      // Bobbins count
      const doneCount = game.bobbins.filter((b) => b.completed).length;
      this.hudBobbins.textContent = `${doneCount} / ${game.bobbins.length}`;

      // Spool meter & 20% warning
      const pct = Math.max(0, Math.min(100, (game.spool / game.spoolMax) * 100));
      const pctRounded = Math.ceil(pct);
      this.hudSpoolPct.textContent = `${pctRounded}%`;
      this.hudSpoolBar.style.width = `${pct.toFixed(1)}%`;
      this.spoolCore.style.width = `${Math.max(4, Math.round((pct / 100) * 14))}px`;

      const isLow = pct <= 20;
      this.hudSpoolBar.classList.toggle("low", isLow);
      this.spoolPanel.classList.toggle("warning", isLow);
      this.lowThreadBanner.classList.toggle("hidden", !isLow);

      // Score & Combo
      this.hudScore.textContent = String(game.score);
      this.hudCombo.textContent = `x${game.combo}`;

      // Active Winding HUD
      const mounted = p.mountedBobbinId ? game._getBobbinById(p.mountedBobbinId) : null;
      if (mounted && !mounted.completed && game.mode === "playing") {
        this.windingHud.classList.remove("hidden");
        this.windingName.textContent = mounted.name.toUpperCase();
        this.windingPattern.textContent = mounted.patternName;
        this.rhythmCursor.style.left = `${(mounted.rhythmPos * 100).toFixed(2)}%`;
        this.tensionFill.style.width = `${Math.round(mounted.tension)}%`;
        this.windingProgressText.textContent = `${mounted.stepIndex} / ${mounted.sequence.length - 1}`;
      } else {
        this.windingHud.classList.add("hidden");
      }
    }

    showToast(text) {
      this.contextToast.textContent = text;
      this.contextToast.classList.remove("hidden");
    }

    hideToast() {
      this.contextToast.classList.add("hidden");
    }

    showRating(text, type) {
      this.ratingPopup.textContent = text;
      this.ratingPopup.className = `rating-popup ${type}`;
    }

    hideRating() {
      this.ratingPopup.classList.add("hidden");
    }

    _populateIntro(game) {
      const lvl = game.level;
      byId("intro-eyebrow").textContent = `CHAMBER ${lvl.id} OF ${CB.LEVELS.length}`;
      byId("intro-title").textContent = lvl.name;
      byId("intro-desc").textContent = lvl.description;
      const stats = byId("intro-stats");
      stats.innerHTML = "";
      stats.appendChild(createStatBox("BOBBIN ASSEMBLIES", String(lvl.bobbins.length)));
      stats.appendChild(createStatBox("THREAD SPOOL", `${lvl.spoolMax}m`));
      stats.appendChild(createStatBox("THERMAL CRACKS", String(lvl.cracks.length)));
      stats.appendChild(createStatBox("SPOTLIGHT BEAMS", String(lvl.spotlights.length)));
    }

    _populateWin(game) {
      const pctLeft = Math.round((game.spool / game.spoolMax) * 100);
      byId("win-eyebrow").textContent = `CHAMBER ${game.level.id} SEALED`;
      byId("win-title").textContent = `${game.level.name} CLEARED!`;
      const stats = byId("win-stats");
      stats.innerHTML = "";
      stats.appendChild(createStatBox("CHAMBER SCORE", String(game.score)));
      stats.appendChild(createStatBox("THREAD LEFT", `${pctLeft}%`));
      stats.appendChild(createStatBox("PERFECT WINDS", String(game.perfectHits)));
      stats.appendChild(createStatBox("MAX COMBO", `x${game.maxCombo}`));
    }

    _populateLose(game) {
      const titleEl = byId("lose-title");
      titleEl.textContent = game.spool <= 0 ? "SPOOL DEPLETED" : "HEAT SHIELD SHATTERED";
      byId("lose-reason").textContent = game.loseReason;
      const stats = byId("lose-stats");
      stats.innerHTML = "";
      const done = game.bobbins.filter((b) => b.completed).length;
      stats.appendChild(createStatBox("BOBBINS SEALED", `${done} / ${game.bobbins.length}`));
      stats.appendChild(createStatBox("SCORE", String(game.score)));
      stats.appendChild(createStatBox("PERFECT WINDS", String(game.perfectHits)));
      stats.appendChild(createStatBox("MISSED TIMINGS", String(game.missHits)));
    }

    _populateEscape(game) {
      const stats = byId("escape-stats");
      stats.innerHTML = "";
      stats.appendChild(createStatBox("FINAL CHAMBER SCORE", String(game.score)));
      stats.appendChild(createStatBox("TOTAL ESCAPE SCORE", String(game.totalRunScore)));
      stats.appendChild(createStatBox("PERFECT WINDS", String(game.perfectHits)));
      stats.appendChild(createStatBox("MAX COMBO", `x${game.maxCombo}`));
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    const audio = new CB.SoundEngine();
    const ui = new UIController();

    const input = new CB.InputManager({
      joystickZone: byId("joystick-zone"),
      joystickKnob: byId("joystick-knob"),
      btnWind: byId("btn-touch-wind"),
      btnInteract: byId("btn-touch-interact"),
      btnPause: byId("btn-touch-pause"),
      mobileControls: byId("mobile-controls"),
    });

    const canvas = byId("game-canvas");
    const renderer = new CB.KilnRenderer(canvas);

    const game = new CB.CeramicBobbinGame({
      canvas,
      audio,
      input,
      renderer,
      ui,
    });

    // Load Level 1 behind title screen for atmospheric background preview
    game.loadLevel(0, false);
    game.setMode("title");

    // Touch controls manual toggle sync
    const chkTitle = byId("chk-force-touch");
    const chkPause = byId("chk-force-touch-pause");
    chkTitle.checked = input.isTouchDevice;
    chkPause.checked = input.isTouchDevice;
    input.setForceShowTouch(input.isTouchDevice);

    function syncTouchToggle(checked) {
      chkTitle.checked = checked;
      chkPause.checked = checked;
      input.setForceShowTouch(checked);
      input.updateTouchVisibility(game.mode === "playing");
    }

    chkTitle.addEventListener("change", (e) => syncTouchToggle(e.target.checked));
    chkPause.addEventListener("change", (e) => syncTouchToggle(e.target.checked));

    // Level select grid
    ui.buildLevelGrid((idx) => {
      audio.ensureContext();
      game.startNewCampaign(idx);
    });

    // Button bindings
    byId("btn-play").addEventListener("click", () => {
      audio.ensureContext();
      game.startNewCampaign(0);
    });

    byId("btn-level-select").addEventListener("click", () => {
      game.setMode("levels");
    });

    byId("btn-levels-back").addEventListener("click", () => {
      game.setMode("title");
    });

    byId("btn-start-chamber").addEventListener("click", () => {
      audio.ensureContext();
      game.setMode("playing");
    });

    byId("btn-pause-hud").addEventListener("click", () => {
      game.togglePause();
    });

    byId("btn-resume").addEventListener("click", () => {
      game.togglePause();
    });

    byId("btn-restart-pause").addEventListener("click", () => {
      game.loadLevel(game.levelIndex, false);
    });

    byId("btn-quit-menu").addEventListener("click", () => {
      game.loadLevel(0, false);
      game.setMode("title");
    });

    byId("btn-next-level").addEventListener("click", () => {
      game.loadLevel(game.levelIndex + 1, true);
    });

    byId("btn-replay-win").addEventListener("click", () => {
      game.loadLevel(game.levelIndex, false);
    });

    byId("btn-retry-lose").addEventListener("click", () => {
      game.loadLevel(game.levelIndex, false);
    });

    byId("btn-lose-menu").addEventListener("click", () => {
      game.loadLevel(0, false);
      game.setMode("title");
    });

    byId("btn-play-again").addEventListener("click", () => {
      game.startNewCampaign(0);
    });

    byId("btn-escape-menu").addEventListener("click", () => {
      game.loadLevel(0, false);
      game.setMode("title");
    });

    byId("btn-mute").addEventListener("click", () => {
      const muted = audio.toggleMute();
      ui.muteIcon.textContent = muted ? "🔇" : "🔊";
    });
  });
})(window);
