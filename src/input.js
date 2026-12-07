(function (global) {
  "use strict";

  const CB = (global.CeramicBobbin = global.CeramicBobbin || {});

  class InputManager {
    constructor(options) {
      this.joystickZone = options.joystickZone;
      this.joystickKnob = options.joystickKnob;
      this.btnWind = options.btnWind;
      this.btnInteract = options.btnInteract;
      this.btnPause = options.btnPause;
      this.mobileControls = options.mobileControls;

      this.keysDown = new Set();
      this.joyVector = { x: 0, y: 0 };
      this.joyTouchId = null;
      this.joyOrigin = { x: 0, y: 0 };
      this.joyMaxRadius = 42;

      this.queuedActions = {
        interact: false,
        wind: false,
        pause: false,
      };

      this.isTouchDevice =
        "ontouchstart" in global ||
        (global.navigator && global.navigator.maxTouchPoints > 0) ||
        (global.matchMedia && global.matchMedia("(pointer: coarse)").matches);
      this.forceShowTouch = false;

      this._bindEvents();
      this.updateTouchVisibility(false);
    }

    setForceShowTouch(enabled) {
      this.forceShowTouch = Boolean(enabled);
    }

    updateTouchVisibility(isPlaying) {
      const shouldShow = isPlaying && (this.isTouchDevice || this.forceShowTouch);
      this.mobileControls.classList.toggle("hidden", !shouldShow);
    }

    resetAll() {
      this.keysDown.clear();
      this._resetJoystick();
      this.queuedActions.interact = false;
      this.queuedActions.wind = false;
      this.queuedActions.pause = false;
    }

    consumeAction(name) {
      const val = Boolean(this.queuedActions[name]);
      this.queuedActions[name] = false;
      return val;
    }

    getMoveVector() {
      let kx = 0;
      let ky = 0;
      if (this.keysDown.has("KeyA") || this.keysDown.has("ArrowLeft")) kx -= 1;
      if (this.keysDown.has("KeyD") || this.keysDown.has("ArrowRight")) kx += 1;
      if (this.keysDown.has("KeyW") || this.keysDown.has("ArrowUp")) ky -= 1;
      if (this.keysDown.has("KeyS") || this.keysDown.has("ArrowDown")) ky += 1;

      if (kx !== 0 && ky !== 0) {
        const inv = 1 / Math.SQRT2;
        kx *= inv;
        ky *= inv;
      }

      let x = kx + this.joyVector.x;
      let y = ky + this.joyVector.y;
      const mag = Math.hypot(x, y);
      if (mag > 1) {
        x /= mag;
        y /= mag;
      }
      return { x, y };
    }

    _resetJoystick() {
      this.joyTouchId = null;
      this.joyVector.x = 0;
      this.joyVector.y = 0;
      if (this.joystickKnob) {
        this.joystickKnob.style.transform = "translate(0px, 0px)";
      }
    }

    _updateJoystickFromPoint(clientX, clientY) {
      const dx = clientX - this.joyOrigin.x;
      const dy = clientY - this.joyOrigin.y;
      const dist = Math.hypot(dx, dy);
      const maxR = this.joyMaxRadius;
      const clamped = Math.min(dist, maxR);
      const angle = Math.atan2(dy, dx);
      const nx = dist > 4 ? (clamped / maxR) * Math.cos(angle) : 0;
      const ny = dist > 4 ? (clamped / maxR) * Math.sin(angle) : 0;

      this.joyVector.x = nx;
      this.joyVector.y = ny;
      if (this.joystickKnob) {
        this.joystickKnob.style.transform = `translate(${nx * maxR}px, ${ny * maxR}px)`;
      }
    }

    _bindEvents() {
      global.addEventListener(
        "keydown",
        (e) => {
          if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
            e.preventDefault();
          }
          if (!e.repeat) {
            if (e.code === "KeyE") this.queuedActions.interact = true;
            if (e.code === "Space") this.queuedActions.wind = true;
            if (e.code === "Escape") this.queuedActions.pause = true;
          }
          this.keysDown.add(e.code);
        },
        { passive: false }
      );

      global.addEventListener("keyup", (e) => {
        this.keysDown.delete(e.code);
      });

      global.addEventListener("blur", () => {
        this.resetAll();
      });

      // Virtual Joystick multi-touch handlers
      if (this.joystickZone) {
        this.joystickZone.addEventListener(
          "touchstart",
          (e) => {
            e.preventDefault();
            if (this.joyTouchId !== null) return;
            const touch = e.changedTouches[0];
            if (!touch) return;
            const base = this.joystickZone.querySelector(".joystick-base");
            const rect = (base || this.joystickZone).getBoundingClientRect();
            this.joyOrigin.x = rect.left + rect.width / 2;
            this.joyOrigin.y = rect.top + rect.height / 2;
            this.joyTouchId = touch.identifier;
            this._updateJoystickFromPoint(touch.clientX, touch.clientY);
          },
          { passive: false }
        );

        this.joystickZone.addEventListener(
          "touchmove",
          (e) => {
            e.preventDefault();
            if (this.joyTouchId === null) return;
            for (let i = 0; i < e.changedTouches.length; i++) {
              const t = e.changedTouches[i];
              if (t.identifier === this.joyTouchId) {
                this._updateJoystickFromPoint(t.clientX, t.clientY);
                break;
              }
            }
          },
          { passive: false }
        );

        const endJoy = (e) => {
          e.preventDefault();
          for (let i = 0; i < e.changedTouches.length; i++) {
            if (e.changedTouches[i].identifier === this.joyTouchId) {
              this._resetJoystick();
              break;
            }
          }
        };

        this.joystickZone.addEventListener("touchend", endJoy, { passive: false });
        this.joystickZone.addEventListener("touchcancel", endJoy, { passive: false });

        // Pointer/mouse support for testing on desktop with touch toggle enabled
        let mouseDragging = false;
        this.joystickZone.addEventListener("mousedown", (e) => {
          mouseDragging = true;
          const base = this.joystickZone.querySelector(".joystick-base");
          const rect = (base || this.joystickZone).getBoundingClientRect();
          this.joyOrigin.x = rect.left + rect.width / 2;
          this.joyOrigin.y = rect.top + rect.height / 2;
          this._updateJoystickFromPoint(e.clientX, e.clientY);
        });
        global.addEventListener("mousemove", (e) => {
          if (mouseDragging) this._updateJoystickFromPoint(e.clientX, e.clientY);
        });
        global.addEventListener("mouseup", () => {
          if (mouseDragging) {
            mouseDragging = false;
            this._resetJoystick();
          }
        });
      }

      // Action touch buttons (support simultaneous multi-touch)
      this._bindActionButton(this.btnWind, "wind");
      this._bindActionButton(this.btnInteract, "interact");
      this._bindActionButton(this.btnPause, "pause");
    }

    _bindActionButton(btn, actionName) {
      if (!btn) return;
      const press = (e) => {
        e.preventDefault();
        btn.classList.add("pressed");
        this.queuedActions[actionName] = true;
      };
      const release = (e) => {
        e.preventDefault();
        btn.classList.remove("pressed");
      };
      btn.addEventListener("touchstart", press, { passive: false });
      btn.addEventListener("touchend", release, { passive: false });
      btn.addEventListener("touchcancel", release, { passive: false });
      btn.addEventListener("mousedown", (e) => {
        e.preventDefault();
        btn.classList.add("pressed");
        this.queuedActions[actionName] = true;
      });
      btn.addEventListener("mouseup", () => btn.classList.remove("pressed"));
      btn.addEventListener("mouseleave", () => btn.classList.remove("pressed"));
    }
  }

  CB.InputManager = InputManager;
})(window);
