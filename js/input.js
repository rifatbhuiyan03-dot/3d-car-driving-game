/**
 * Unified Input Manager (Keyboard + Multi-Touch Hold Controls)
 */
(function (global) {
  'use strict';

  function InputManager(callbacks) {
    this.callbacks = callbacks || {};
    this.keys = {};
    this.touchState = {
      forward: false,
      backward: false,
      left: false,
      right: false,
      handbrake: false
    };
    this.activePointers = {}; // pointerId -> actionName
    this.hasTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    this._bindKeyboard();
  }

  InputManager.prototype._bindKeyboard = function () {
    var self = this;

    window.addEventListener('keydown', function (e) {
      var code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(code) !== -1) {
        if (self.callbacks.isPlaying && self.callbacks.isPlaying()) {
          e.preventDefault();
        }
      }

      if (!e.repeat) {
        if (code === 'KeyC' && self.callbacks.onCameraToggle) {
          self.callbacks.onCameraToggle();
        } else if (code === 'KeyL' && self.callbacks.onHeadlightToggle) {
          self.callbacks.onHeadlightToggle();
        } else if (code === 'KeyR' && self.callbacks.onResetCar) {
          self.callbacks.onResetCar();
        } else if (code === 'Escape' && self.callbacks.onPauseToggle) {
          self.callbacks.onPauseToggle();
        }
      }

      self.keys[code] = true;
    });

    window.addEventListener('keyup', function (e) {
      self.keys[e.code] = false;
    });

    window.addEventListener('blur', function () {
      self.clearAll();
    });
  };

  InputManager.prototype.bindTouchButton = function (el, actionName) {
    if (!el) return;
    var self = this;

    function press(e) {
      e.preventDefault();
      if (global.SoundEngine) global.SoundEngine.init();
      if (el.setPointerCapture && e.pointerId !== undefined) {
        try { el.setPointerCapture(e.pointerId); } catch (err) {}
      }
      if (e.pointerId !== undefined) {
        self.activePointers[e.pointerId] = actionName;
      }
      self.touchState[actionName] = true;
      el.classList.add('active');
    }

    function release(e) {
      e.preventDefault();
      if (e.pointerId !== undefined && self.activePointers[e.pointerId]) {
        delete self.activePointers[e.pointerId];
      }
      // Re-evaluate if another pointer still holds this action
      var stillHeld = false;
      for (var pid in self.activePointers) {
        if (self.activePointers[pid] === actionName) {
          stillHeld = true;
          break;
        }
      }
      self.touchState[actionName] = stillHeld;
      if (!stillHeld) el.classList.remove('active');
    }

    el.addEventListener('pointerdown', press, { passive: false });
    el.addEventListener('pointerup', release, { passive: false });
    el.addEventListener('pointercancel', release, { passive: false });
    el.addEventListener('lostpointercapture', release, { passive: false });
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  };

  InputManager.prototype.clearAll = function () {
    this.keys = {};
    this.activePointers = {};
    for (var k in this.touchState) {
      this.touchState[k] = false;
    }
    var activeBtns = document.querySelectorAll('.touch-btn.active');
    for (var i = 0; i < activeBtns.length; i++) {
      activeBtns[i].classList.remove('active');
    }
  };

  InputManager.prototype.getState = function () {
    var k = this.keys;
    var t = this.touchState;
    return {
      forward: !!(k.KeyW || k.ArrowUp || t.forward),
      backward: !!(k.KeyS || k.ArrowDown || t.backward),
      left: !!(k.KeyA || k.ArrowLeft || t.left),
      right: !!(k.KeyD || k.ArrowRight || t.right),
      handbrake: !!(k.Space || t.handbrake)
    };
  };

  global.InputManager = InputManager;
})(window);
