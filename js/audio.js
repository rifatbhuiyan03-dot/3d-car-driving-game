/**
 * Procedural Web Audio API Sound Engine
 * Zero external audio assets required; handles browser autoplay policies gracefully.
 */
(function (global) {
  'use strict';

  function SoundEngine() {
    this.ctx = null;
    this.masterGain = null;
    this.engineOsc = null;
    this.engineSubOsc = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.skidGain = null;
    this.skidFilter = null;
    this.enabled = true;
    this.volume = 0.65;
    this.initialized = false;
    this.engineRunning = false;
  }

  SoundEngine.prototype.init = function () {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(function () {});
      }
      return;
    }
    var AudioCtx = global.AudioContext || global.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? this.volume : 0;
      this.masterGain.connect(this.ctx.destination);

      // Engine synthesizer
      this.engineOsc = this.ctx.createOscillator();
      this.engineSubOsc = this.ctx.createOscillator();
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineGain = this.ctx.createGain();

      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 55;
      this.engineSubOsc.type = 'triangle';
      this.engineSubOsc.frequency.value = 27.5;

      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 220;
      this.engineFilter.Q.value = 2.5;

      this.engineGain.gain.value = 0;

      this.engineOsc.connect(this.engineFilter);
      this.engineSubOsc.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      this.engineOsc.start();
      this.engineSubOsc.start();

      // Tire skid white-noise generator
      var bufferSize = this.ctx.sampleRate * 1.5;
      var noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      var output = noiseBuffer.getChannelData(0);
      for (var i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }
      var noise = this.ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;

      this.skidFilter = this.ctx.createBiquadFilter();
      this.skidFilter.type = 'bandpass';
      this.skidFilter.frequency.value = 1250;
      this.skidFilter.Q.value = 4.2;

      this.skidGain = this.ctx.createGain();
      this.skidGain.gain.value = 0;

      noise.connect(this.skidFilter);
      this.skidFilter.connect(this.skidGain);
      this.skidGain.connect(this.masterGain);
      noise.start();

      this.initialized = true;
    } catch (e) {
      // AudioContext blocked or unavailable
    }
  };

  SoundEngine.prototype.setConfig = function (enabled, volume) {
    this.enabled = !!enabled;
    if (typeof volume === 'number') this.volume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.enabled ? this.volume : 0,
        this.ctx.currentTime,
        0.04
      );
    }
  };

  SoundEngine.prototype.updateVehicle = function (speedRatio, throttleActive, skidAmount, active) {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    var now = this.ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.skidGain.gain.setTargetAtTime(0, now, 0.05);
      return;
    }

    var clampedSpeed = Math.max(0, Math.min(1.2, speedRatio));
    var baseFreq = 46 + clampedSpeed * 115 + (throttleActive ? 14 : 0);
    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.06);
    this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.06);
    this.engineFilter.frequency.setTargetAtTime(190 + clampedSpeed * 520 + (throttleActive ? 140 : 0), now, 0.06);
    this.engineGain.gain.setTargetAtTime(0.055 + clampedSpeed * 0.045 + (throttleActive ? 0.025 : 0), now, 0.08);

    var skid = Math.max(0, Math.min(1, skidAmount));
    this.skidGain.gain.setTargetAtTime(skid * 0.08, now, 0.04);
    this.skidFilter.frequency.setTargetAtTime(1050 + skid * 600, now, 0.05);
  };

  SoundEngine.prototype.stopVehicle = function () {
    this.updateVehicle(0, false, 0, false);
  };

  SoundEngine.prototype.playTone = function (freq, duration, type, gainVal, slideTo) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx || !this.masterGain) return;
    var now = this.ctx.currentTime;
    var osc = this.ctx.createOscillator();
    var gain = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(gainVal || 0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  };

  SoundEngine.prototype.playClick = function () {
    this.playTone(620, 0.06, 'triangle', 0.12, 820);
  };

  SoundEngine.prototype.playCoin = function () {
    this.playTone(988, 0.09, 'sine', 0.16, 1318);
    var self = this;
    setTimeout(function () {
      self.playTone(1318, 0.14, 'sine', 0.14);
    }, 60);
  };

  SoundEngine.prototype.playCheckpoint = function () {
    this.playTone(523.25, 0.1, 'triangle', 0.18);
    var self = this;
    setTimeout(function () { self.playTone(659.25, 0.1, 'triangle', 0.18); }, 70);
    setTimeout(function () { self.playTone(783.99, 0.18, 'triangle', 0.2); }, 140);
  };

  SoundEngine.prototype.playCollision = function (intensity) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx || !this.masterGain) return;
    var strength = Math.max(0.2, Math.min(1, intensity || 0.5));
    this.playTone(115, 0.16, 'sawtooth', 0.22 * strength, 38);
    this.playTone(75, 0.22, 'triangle', 0.25 * strength, 30);
  };

  SoundEngine.prototype.playMissionWin = function () {
    var notes = [523.25, 659.25, 783.99, 1046.5];
    var self = this;
    notes.forEach(function (n, idx) {
      setTimeout(function () {
        self.playTone(n, idx === notes.length - 1 ? 0.38 : 0.14, 'triangle', 0.2);
      }, idx * 95);
    });
  };

  SoundEngine.prototype.playMissionFail = function () {
    var notes = [392.0, 349.23, 311.13, 261.63];
    var self = this;
    notes.forEach(function (n, idx) {
      setTimeout(function () {
        self.playTone(n, idx === notes.length - 1 ? 0.4 : 0.15, 'sawtooth', 0.14);
      }, idx * 120);
    });
  };

  global.SoundEngine = new SoundEngine();
})(window);
