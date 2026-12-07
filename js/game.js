/**
 * Main Game Controller — 4 GLB Vehicles, Live City Traffic AI & 6 Progressive Missions
 */
(function (global) {
  'use strict';

  var CFG = global.GameConfig;

  // Safe cleanup helper: never dispose shared cached GLB geometries/textures
  global.disposeObject3D = function (root) {
    if (!root) return;
    if (root.parent) root.parent.remove(root);
  };

  function Game() {
    this.save = CFG.StorageManager.load();
    this.state = 'LOADING';
    this.cameraMode = 0; // 0: Chase, 1: First-Person Driver, 2: Far
    this.cameraNames = ['Chase', 'Driver', 'Far'];
    this.currentMissionDef = CFG.MISSIONS[0];
    this.garageCarIndex = 0;
    this.resetConfirmArmed = false;

    this.lastTime = 0;
    this.menuOrbitAngle = 0;
    this.toastTimer = 0;
    this.particles = [];
    this.headlightsEnabled = true;
    this.camHeading = 0;
    this.camAccelOffset = 0;
    this.isTabHidden = false;
    this.needsStaticRender = true;
    this.garageDragging = false;
    this.garageDragLastX = 0;

    this._tmpDesiredPos = new THREE.Vector3();
    this._tmpDesiredLook = new THREE.Vector3();
    this._tmpWorldPos = new THREE.Vector3();
    this._tmpWorldLook = new THREE.Vector3();

    this._initAudio();
    this._initScene();
    this._initGaragePreview();
    this._initInput();
    this._bindUI();

    var self = this;
    var loadText = document.getElementById('loading-text');
    var loadBar = document.getElementById('loading-bar');
    var loadErr = document.getElementById('loading-error-box');

    global.CarFactory.preloadAllAssets(CFG.CARS, CFG.ENV_ASSETS, function (done, total, frac) {
      var pct = Math.max(5, Math.round((frac || (done / Math.max(1, total))) * 100));
      if (loadText) loadText.textContent = 'Loading 3D city, trees & vehicles (' + done + ' / ' + total + ') — ' + pct + '%';
      if (loadBar) loadBar.style.width = pct + '%';
    }).then(function (result) {
      if (!result || !result.ok) {
        var errs = global.CarFactory.getLoadErrors();
        var msg = errs.map(function (e) { return e.message; }).join(' | ') || 'Unknown 3D model loading error.';
        if (loadText) loadText.textContent = '3D Asset Load Failed';
        if (loadErr) {
          loadErr.textContent = msg;
          loadErr.classList.remove('hidden');
        }
        return;
      }

      var effQ = self._getEffectiveQuality();
      var envAssets = {
        city: global.CarFactory.getEnvAsset(CFG.ENV_ASSETS.city),
        tree1: global.CarFactory.getEnvAsset(CFG.ENV_ASSETS.tree1),
        tree2: global.CarFactory.getEnvAsset(CFG.ENV_ASSETS.tree2)
      };
      self.world.build(effQ, envAssets);

      var loadOverlay = document.getElementById('loading-overlay');
      if (loadOverlay) loadOverlay.classList.add('hidden');

      self._initCar();
      self.traffic.spawnTraffic(effQ === 'low' ? 2 : (effQ === 'medium' ? 3 : 4));
      self._applySettings();
      self._updateMenuMeta();
      self.showScreen('MENU');

      self.lastTime = performance.now();
      self._loop(self.lastTime);
    });
  }

  Game.prototype._getEffectiveQuality = function () {
    var q = this.save.settings.quality;
    return (!q || q === 'auto') ? CFG.detectAutoQuality() : q;
  };

  Game.prototype._initAudio = function () {
    global.SoundEngine.setConfig(this.save.settings.soundEnabled, this.save.settings.volume);
  };

  Game.prototype._initScene = function () {
    var canvas = document.getElementById('game-canvas');
    var effQ = this._getEffectiveQuality();

    this.renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: effQ !== 'low',
      powerPreference: 'high-performance'
    });
    this.renderer.outputEncoding = THREE.sRGBEncoding;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.86;
    this.renderer.shadowMap.enabled = effQ !== 'low';
    this.renderer.shadowMap.type = effQ === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.25, 650);

    this._buildEnvironmentMap();

    this.hemiLight = new THREE.HemisphereLight(0xcce2f7, 0x3b4438, 0.45);
    this.scene.add(this.hemiLight);

    var shadowSize = effQ === 'high' ? 2048 : 1024;
    this.sunLight = new THREE.DirectionalLight(0xfff4e0, 1.05);
    this.sunLight.position.set(68, 86, 48);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = shadowSize;
    this.sunLight.shadow.mapSize.height = shadowSize;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 250;
    var d = 64;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.world = new global.WorldBuilder(this.scene);

    this.traffic = new global.TrafficManager(this.scene, this.world);
    this.missions = new global.MissionManager(this.scene);

    this.particleGroup = new THREE.Group();
    this.scene.add(this.particleGroup);
    this._particleGeo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
    this._smokeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.55 });
    this._goldMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.85 });

    this.camPosCurrent = new THREE.Vector3(0, 3.2, -12);
    this.camLookCurrent = new THREE.Vector3(0, 1.1, -28);

    var self = this;
    window.addEventListener('resize', function () {
      self._onResize();
    });

    document.addEventListener('visibilitychange', function () {
      self.isTabHidden = document.hidden;
      if (document.hidden) {
        global.SoundEngine.stopVehicle();
        self.input.clearAll();
      } else {
        self.lastTime = performance.now();
        self.needsStaticRender = true;
      }
    });
  };

  Game.prototype._buildEnvironmentMap = function () {
    if (typeof THREE.PMREMGenerator !== 'function') return;
    var pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    var envScene = new THREE.Scene();

    var skyGeo = new THREE.SphereGeometry(50, 14, 10);
    var skyMat = new THREE.MeshBasicMaterial({ color: 0x769ec4, side: THREE.BackSide });
    envScene.add(new THREE.Mesh(skyGeo, skyMat));

    var groundGeo = new THREE.CircleGeometry(48, 14);
    groundGeo.rotateX(-Math.PI / 2);
    var groundMat = new THREE.MeshBasicMaterial({ color: 0x242a33 });
    var ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.y = -4;
    envScene.add(ground);

    var sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(4, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xfff8dc })
    );
    sunDisc.position.set(26, 30, 18);
    envScene.add(sunDisc);

    var envRT = pmrem.fromScene(envScene, 0.04);
    this.scene.environment = envRT.texture;
    skyGeo.dispose();
    skyMat.dispose();
    groundGeo.dispose();
    groundMat.dispose();
    pmrem.dispose();
  };

  Game.prototype._initCar = function (overrideCarId) {
    var carDef = CFG.getCarById(overrideCarId || this.save.selectedCar);
    var colorPref = CFG.resolveCarColorPref(this.save, carDef);

    if (this.carVisual && this.carVisual.root) {
      this.scene.remove(this.carVisual.root);
    }

    this.carDef = carDef;
    this.carVisual = global.CarFactory.createCarMesh(carDef, colorPref, false);
    if (this.carVisual.error) {
      console.error('Failed to spawn vehicle:', carDef.id, this.carVisual.error);
      this.showToast(this.carVisual.error, 'warn');
    } else {
      this.carVisual.setHeadlights(this.headlightsEnabled);
    }
    this.scene.add(this.carVisual.root);

    if (!this.physics) {
      this.physics = new global.CarPhysics(carDef);
    } else {
      this.physics.setCar(carDef);
    }
    this.physics.reset(0, -20, 0);
    this._syncCarMesh();
  };

  Game.prototype._initGaragePreview = function () {
    var gCanvas = document.getElementById('garage-canvas');
    this.garageRenderer = new THREE.WebGLRenderer({ canvas: gCanvas, antialias: true, alpha: true });
    this.garageRenderer.outputEncoding = THREE.sRGBEncoding;
    this.garageRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.garageRenderer.toneMappingExposure = 1.02;
    this.garageScene = new THREE.Scene();
    if (this.scene.environment) {
      this.garageScene.environment = this.scene.environment;
    }
    this.garageCamera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 100);
    this.garageCamera.position.set(4.6, 2.25, 5.2);
    this.garageCamera.lookAt(0, 0.65, 0);

    var gHemi = new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 0.85);
    var gDir = new THREE.DirectionalLight(0xffffff, 1.15);
    gDir.position.set(5, 8, 6);
    var gRim = new THREE.DirectionalLight(0x38bdf8, 0.55);
    gRim.position.set(-5, 3, -5);
    this.garageScene.add(gHemi, gDir, gRim);

    var disc = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.4, 0.24, 32),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.25 })
    );
    disc.position.y = -0.12;
    var ring = new THREE.Mesh(
      new THREE.RingGeometry(3.02, 3.16, 36),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    this.garageScene.add(disc, ring);

    this.garageCarRoot = null;
    this.garageTurntableAngle = 0.6;

    // Interactive drag-to-rotate inside Garage
    var self = this;
    gCanvas.style.cursor = 'grab';
    gCanvas.addEventListener('pointerdown', function (e) {
      self.garageDragging = true;
      self.garageDragLastX = e.clientX;
      gCanvas.style.cursor = 'grabbing';
      if (gCanvas.setPointerCapture) {
        try { gCanvas.setPointerCapture(e.pointerId); } catch (err) {}
      }
    });
    gCanvas.addEventListener('pointermove', function (e) {
      if (!self.garageDragging) return;
      var dx = e.clientX - self.garageDragLastX;
      self.garageDragLastX = e.clientX;
      self.garageTurntableAngle += dx * 0.012;
    });
    function endDrag() {
      self.garageDragging = false;
      gCanvas.style.cursor = 'grab';
    }
    gCanvas.addEventListener('pointerup', endDrag);
    gCanvas.addEventListener('pointercancel', endDrag);
  };

  Game.prototype._initInput = function () {
    var self = this;
    this.input = new global.InputManager({
      isPlaying: function () { return self.state === 'PLAYING'; },
      onCameraToggle: function () {
        if (self.state === 'PLAYING') self.cycleCamera();
      },
      onHeadlightToggle: function () {
        if (self.state === 'PLAYING') self.toggleHeadlights();
      },
      onResetCar: function () {
        if (self.state === 'PLAYING') self.resetCarPosition();
      },
      onPauseToggle: function () {
        if (self.state === 'PLAYING') self.pauseGame();
        else if (self.state === 'PAUSED') self.resumeGame();
      }
    });

    this.input.bindTouchButton(document.getElementById('touch-left'), 'left');
    this.input.bindTouchButton(document.getElementById('touch-right'), 'right');
    this.input.bindTouchButton(document.getElementById('touch-forward'), 'forward');
    this.input.bindTouchButton(document.getElementById('touch-backward'), 'backward');
    this.input.bindTouchButton(document.getElementById('touch-brake'), 'handbrake');
  };

  Game.prototype._bindUI = function () {
    var self = this;

    function click(id, fn) {
      var el = document.getElementById(id);
      if (el) {
        el.addEventListener('click', function () {
          global.SoundEngine.init();
          global.SoundEngine.playClick();
          fn();
        });
      }
    }

    click('btn-play', function () {
      self.startMission(self._getNextPlayableMission().id);
    });
    click('btn-missions', function () {
      self._renderMissionCards();
      self.showScreen('MISSIONS');
    });
    click('btn-freedrive', function () {
      self.startMission('free_drive');
    });
    click('btn-garage', function () {
      self._openGarage();
    });
    click('btn-settings', function () {
      self._syncSettingsUI();
      self.showScreen('SETTINGS');
    });
    click('btn-about', function () {
      self.showScreen('ABOUT');
    });

    click('btn-missions-back', function () { self.showScreen('MENU'); });
    click('btn-garage-back', function () { self.showScreen('MENU'); });
    click('btn-settings-back', function () { self.showScreen('MENU'); });
    click('btn-about-back', function () { self.showScreen('MENU'); });

    click('btn-hud-lights', function () {
      if (self.state === 'PLAYING') self.toggleHeadlights();
    });
    click('btn-hud-pause', function () {
      if (self.state === 'PLAYING') self.pauseGame();
    });
    click('btn-hud-camera', function () {
      if (self.state === 'PLAYING') self.cycleCamera();
    });
    click('btn-hud-reset', function () {
      if (self.state === 'PLAYING') self.resetCarPosition();
    });

    click('btn-resume', function () { self.resumeGame(); });
    click('btn-restart', function () { self.startMission(self.currentMissionDef.id); });
    click('btn-pause-menu', function () { self.exitToMenu(); });

    click('btn-retry', function () { self.startMission(self.currentMissionDef.id); });
    click('btn-next-mission', function () { self.startNextMission(); });
    click('btn-result-menu', function () { self.exitToMenu(); });

    click('btn-garage-prev', function () {
      self.garageCarIndex = (self.garageCarIndex - 1 + CFG.CARS.length) % CFG.CARS.length;
      self._refreshGarageView();
    });
    click('btn-garage-next', function () {
      self.garageCarIndex = (self.garageCarIndex + 1) % CFG.CARS.length;
      self._refreshGarageView();
    });

    click('btn-garage-action', function () {
      self._handleGaragePrimaryAction();
    });

    click('btn-color-original', function () {
      self._applyGarageColorAction('original');
    });
    click('btn-color-custom', function () {
      self._applyGarageColorAction('custom');
    });
    click('btn-color-reset', function () {
      self._applyGarageColorAction('reset');
    });

    var hexPicker = document.getElementById('garage-hex-picker');
    if (hexPicker) {
      hexPicker.addEventListener('input', function () {
        self._applyGarageColorAction('custom', hexPicker.value, true);
      });
      hexPicker.addEventListener('change', function () {
        self._applyGarageColorAction('custom', hexPicker.value, false);
      });
    }

    var qualitySel = document.getElementById('setting-quality');
    qualitySel.addEventListener('change', function () {
      self.save.settings.quality = qualitySel.value;
      CFG.StorageManager.save(self.save);
      self._applySettings();
    });

    var soundToggle = document.getElementById('setting-sound');
    soundToggle.addEventListener('change', function () {
      self.save.settings.soundEnabled = soundToggle.checked;
      CFG.StorageManager.save(self.save);
      self._applySettings();
    });

    var volSlider = document.getElementById('setting-volume');
    volSlider.addEventListener('input', function () {
      self.save.settings.volume = parseFloat(volSlider.value);
      CFG.StorageManager.save(self.save);
      self._applySettings();
    });

    var ctrlSel = document.getElementById('setting-controls');
    ctrlSel.addEventListener('change', function () {
      self.save.settings.controlMode = ctrlSel.value;
      CFG.StorageManager.save(self.save);
      self._applySettings();
    });

    var mapToggle = document.getElementById('setting-minimap');
    mapToggle.addEventListener('change', function () {
      self.save.settings.showMinimap = mapToggle.checked;
      CFG.StorageManager.save(self.save);
      self._applySettings();
    });

    click('btn-reset-save', function () {
      var btn = document.getElementById('btn-reset-save');
      if (!self.resetConfirmArmed) {
        self.resetConfirmArmed = true;
        btn.textContent = 'Confirm Reset All Data?';
        setTimeout(function () {
          self.resetConfirmArmed = false;
          btn.textContent = 'Reset Progress';
        }, 3500);
      } else {
        self.resetConfirmArmed = false;
        btn.textContent = 'Reset Progress';
        self.save = CFG.StorageManager.reset();
        self._initCar();
        self._applySettings();
        self._syncSettingsUI();
        self._updateMenuMeta();
        self.showToast('Progress reset to defaults', 'info');
      }
    });
  };

  Game.prototype._getNextPlayableMission = function () {
    for (var i = 0; i < CFG.MISSIONS.length; i++) {
      var m = CFG.MISSIONS[i];
      if (CFG.isMissionUnlocked(this.save, m.id) &&
          (!this.save.bestScores[m.id] || !this.save.bestScores[m.id].completed)) {
        return m;
      }
    }
    return CFG.MISSIONS[0];
  };

  Game.prototype._applySettings = function () {
    var s = this.save.settings;
    global.SoundEngine.setConfig(s.soundEnabled, s.volume);

    var effQ = this._getEffectiveQuality();
    var dpr = window.devicePixelRatio || 1;
    if (effQ === 'low') {
      this.renderer.setPixelRatio(Math.min(1.0, dpr));
      this.renderer.shadowMap.enabled = false;
    } else if (effQ === 'medium') {
      this.renderer.setPixelRatio(Math.min(1.25, dpr));
      this.renderer.shadowMap.enabled = true;
    } else {
      this.renderer.setPixelRatio(Math.min(1.75, dpr));
      this.renderer.shadowMap.enabled = true;
    }
    this.renderer.shadowMap.needsUpdate = true;
    this.needsStaticRender = true;

    var touchEl = document.getElementById('touch-controls');
    var hudEl = document.getElementById('hud');
    var showTouch = false;
    if (s.controlMode === 'touch') showTouch = true;
    else if (s.controlMode === 'keyboard') showTouch = false;
    else showTouch = this.input.hasTouchDevice || window.innerWidth <= 900;

    touchEl.classList.toggle('hidden', !showTouch);
    if (hudEl) hudEl.classList.toggle('touch-active', showTouch);

    var minimapWrap = document.getElementById('minimap-wrap');
    minimapWrap.classList.toggle('hidden', !s.showMinimap);
  };

  Game.prototype._syncSettingsUI = function () {
    var s = this.save.settings;
    document.getElementById('setting-quality').value = s.quality || 'auto';
    document.getElementById('setting-sound').checked = !!s.soundEnabled;
    document.getElementById('setting-volume').value = String(s.volume);
    document.getElementById('setting-controls').value = s.controlMode;
    document.getElementById('setting-minimap').checked = !!s.showMinimap;
  };

  Game.prototype._updateMenuMeta = function () {
    var coinsEls = document.querySelectorAll('.bank-coins-val');
    for (var i = 0; i < coinsEls.length; i++) {
      coinsEls[i].textContent = String(this.save.coins);
    }
    var carDef = CFG.getCarById(this.save.selectedCar);
    var carNameEl = document.getElementById('menu-current-car');
    if (carNameEl) carNameEl.textContent = carDef.name;
  };

  Game.prototype.showScreen = function (name) {
    this.state = name;
    this.needsStaticRender = true;

    var screens = {
      MENU: 'screen-menu',
      MISSIONS: 'screen-missions',
      GARAGE: 'screen-garage',
      SETTINGS: 'screen-settings',
      ABOUT: 'screen-about',
      PAUSED: 'screen-pause',
      RESULT: 'screen-result'
    };

    for (var key in screens) {
      var el = document.getElementById(screens[key]);
      if (el) el.classList.toggle('hidden', key !== name);
    }

    var hud = document.getElementById('hud');
    var showHud = (name === 'PLAYING' || name === 'PAUSED');
    hud.classList.toggle('hidden', !showHud);

    if (name !== 'PLAYING') {
      global.SoundEngine.stopVehicle();
      this.input.clearAll();
    }

    if (name === 'GARAGE') {
      this._resizeGarageCanvas();
      var self = this;
      requestAnimationFrame(function () {
        if (self.state === 'GARAGE') self._resizeGarageCanvas();
      });
    }
    this._updateMenuMeta();
  };

  Game.prototype.startMission = function (missionId) {
    if (!CFG.isMissionUnlocked(this.save, missionId)) {
      this.showToast('Complete the previous mission to unlock this challenge!', 'warn');
      return;
    }
    var m = CFG.getMissionById(missionId);
    this.currentMissionDef = m;
    this.cameraMode = 0; // Always begin gameplay in Chase view so player car is clearly visible

    // Spawn required mission car (e.g., Police Car for Police Chase) or player's selected Garage car
    this._initCar(m.requiredCarId || null);
    this.physics.reset(m.spawn.x, m.spawn.z, m.spawn.heading);
    this._syncCarMesh();
    this._snapChaseCamera();

    var effQ = this._getEffectiveQuality();
    var baseTraffic = effQ === 'low' ? 2 : (effQ === 'medium' ? 3 : 4);
    this.traffic.spawnTraffic(m.extraTrafficCount ? (baseTraffic + m.extraTrafficCount) : baseTraffic);

    this.missions.start(m);
    this._clearParticles();
    this._applySettings();

    document.getElementById('hud-mission-title').textContent = m.title;
    document.getElementById('hud-cam-label').textContent = this.cameraNames[this.cameraMode];
    this.showScreen('PLAYING');
    if (m.requiredCarId) {
      this.showToast(m.title + ' — ' + this.carDef.name + ' deployed!', 'accent');
    } else {
      this.showToast(m.title + ' — Go!', 'accent');
    }
  };

  Game.prototype.startNextMission = function () {
    var idx = CFG.MISSIONS.findIndex(function (m) { return m.id === this.currentMissionDef.id; }, this);
    var nextIdx = idx + 1;
    if (nextIdx >= 0 && nextIdx < CFG.MISSIONS.length && CFG.isMissionUnlocked(this.save, CFG.MISSIONS[nextIdx].id)) {
      this.startMission(CFG.MISSIONS[nextIdx].id);
    } else {
      this._renderMissionCards();
      this.showScreen('MISSIONS');
    }
  };

  Game.prototype.pauseGame = function () {
    if (this.state !== 'PLAYING') return;
    this.showScreen('PAUSED');
  };

  Game.prototype.resumeGame = function () {
    if (this.state !== 'PAUSED') return;
    this.lastTime = performance.now();
    this.showScreen('PLAYING');
  };

  Game.prototype.exitToMenu = function () {
    this.missions.clear();
    this._initCar();
    this.physics.reset(0, -20, 0);
    this._syncCarMesh();
    this.showScreen('MENU');
  };

  Game.prototype.resetCarPosition = function () {
    if (!this.currentMissionDef) return;
    var s = this.currentMissionDef.spawn;
    if (this.missions.checkpoints && this.missions.checkpoints.length > 0 && this.missions.checkpointIndex > 0) {
      var prevCp = this.missions.checkpoints[this.missions.checkpointIndex - 1];
      var nextCp = this.missions.checkpoints[this.missions.checkpointIndex];
      var h = nextCp ? Math.atan2(-(nextCp.x - prevCp.x), -(nextCp.z - prevCp.z)) : s.heading;
      this.physics.reset(prevCp.x, prevCp.z, h);
    } else {
      this.physics.reset(s.x, s.z, s.heading);
    }
    this._syncCarMesh();
    this._snapChaseCamera();
    this.showToast('Car Position Reset', 'info');
  };

  Game.prototype.cycleCamera = function () {
    this.cameraMode = (this.cameraMode + 1) % 3;
    document.getElementById('hud-cam-label').textContent = this.cameraNames[this.cameraMode];
    this.showToast('Camera: ' + this.cameraNames[this.cameraMode] + ' View', 'info');
  };

  Game.prototype.toggleHeadlights = function () {
    this.headlightsEnabled = !this.headlightsEnabled;
    if (this.carVisual && this.carVisual.setHeadlights) {
      this.carVisual.setHeadlights(this.headlightsEnabled);
    }
    var btn = document.getElementById('btn-hud-lights');
    if (btn) btn.classList.toggle('hud-btn-lit', this.headlightsEnabled);
    this.showToast('Headlights: ' + (this.headlightsEnabled ? 'ON' : 'OFF'), 'info');
  };

  Game.prototype.showToast = function (text, kind) {
    var toast = document.getElementById('hud-toast');
    toast.textContent = text;
    toast.className = 'hud-toast show ' + (kind || 'info');
    this.toastTimer = 2.0;
  };

  /* ---------------- MISSION SELECT ---------------- */
  Game.prototype._renderMissionCards = function () {
    var grid = document.getElementById('mission-grid');
    grid.innerHTML = '';
    var self = this;

    CFG.MISSIONS.forEach(function (m, idx) {
      var unlocked = CFG.isMissionUnlocked(self.save, m.id);
      var record = self.save.bestScores[m.id];
      var rewardClaimed = !!(self.save.claimedMissionRewards && self.save.claimedMissionRewards[m.id]);
      var completed = !!(record && record.completed);

      var starsHtml = '';
      var stars = record ? (record.stars || 0) : 0;
      for (var s = 0; s < 3; s++) {
        starsHtml += '<span class="star ' + (s < stars ? 'lit' : '') + '">★</span>';
      }

      var badgesHtml = '';
      if (!unlocked) {
        var prevName = idx > 0 ? CFG.MISSIONS[idx - 1].title : 'previous mission';
        badgesHtml += '<span class="mission-lock-tag">🔒 Locked • Beat ' + prevName + '</span>';
      }
      if (m.requiredCarId) {
        var reqCar = CFG.getCarById(m.requiredCarId);
        badgesHtml += '<span class="mission-req-tag">🚔 Uses ' + reqCar.name + '</span>';
      }
      if (rewardClaimed) {
        badgesHtml += '<span class="mission-reward-tag claimed">✓ Reward Claimed</span>';
      }

      var card = document.createElement('div');
      card.className = 'mission-card' + (!unlocked ? ' locked' : (completed ? ' completed' : ''));
      card.innerHTML =
        '<div class="mission-card-top">' +
          '<span class="mission-num">MISSION 0' + (idx + 1) + '</span>' +
          '<span class="badge diff-' + m.difficulty.toLowerCase() + '">' + m.difficulty + '</span>' +
        '</div>' +
        '<h3>' + m.title + '</h3>' +
        '<p class="mission-sub">' + m.subtitle + '</p>' +
        (badgesHtml ? '<div class="mission-badges-row">' + badgesHtml + '</div>' : '') +
        '<p class="mission-desc">' + m.description + '</p>' +
        '<div class="mission-meta">' +
          '<span>' + (m.timeLimit > 0 ? '⏱ ' + m.timeLimit + 's' : '⏱ Unlimited') + '</span>' +
          '<span>🪙 ' + (rewardClaimed ? 'Claimed' : '+' + m.rewardCoins) + '</span>' +
          '<span class="stars">' + starsHtml + '</span>' +
        '</div>' +
        (record && record.bestScore ? '<div class="mission-best">Best Score: ' + record.bestScore + '</div>' : '') +
        '<button class="btn ' + (unlocked ? 'btn-primary' : 'btn-locked') + ' mission-start-btn"' + (unlocked ? '' : ' disabled') + '>' +
          (unlocked ? (completed ? 'Replay Mission' : 'Start Mission') : '🔒 Locked') +
        '</button>';

      if (unlocked) {
        card.querySelector('.mission-start-btn').addEventListener('click', function () {
          global.SoundEngine.init();
          global.SoundEngine.playClick();
          self.startMission(m.id);
        });
      }

      grid.appendChild(card);
    });
  };

  /* ---------------- GARAGE ---------------- */
  Game.prototype._openGarage = function () {
    var idx = CFG.CARS.findIndex(function (c) { return c.id === this.save.selectedCar; }, this);
    this.garageCarIndex = idx >= 0 ? idx : 0;
    this.showScreen('GARAGE');
    this._refreshGarageView();
  };

  Game.prototype._resizeGarageCanvas = function () {
    var canvas = document.getElementById('garage-canvas');
    var parent = canvas.parentElement;
    if (!parent) return;
    var w = Math.max(260, parent.clientWidth);
    var h = Math.max(200, parent.clientHeight);
    this.garageRenderer.setSize(w, h, false);
    this.garageRenderer.setPixelRatio(Math.min(1.75, window.devicePixelRatio || 1));
    this.garageCamera.aspect = w / h;
    this.garageCamera.updateProjectionMatrix();
  };

  Game.prototype._applyGarageColorAction = function (action, hexValue, silent) {
    var carDef = CFG.CARS[this.garageCarIndex];
    if (!carDef || !carDef.allowCustomColor) return;

    if (!silent) {
      global.SoundEngine.init();
      global.SoundEngine.playClick();
    }

    var existing = this.save.carColorPrefs[carDef.id];
    var defaultCss = CFG.formatHexCss(CFG.getColorById(carDef.defaultColor).hex);

    if (action === 'reset') {
      delete this.save.carColorPrefs[carDef.id];
    } else if (action === 'original') {
      this.save.carColorPrefs[carDef.id] = {
        mode: 'original',
        hex: (existing && existing.hex) ? CFG.formatHexCss(existing.hex) : defaultCss
      };
    } else if (action === 'custom') {
      var chosenCss = hexValue
        ? CFG.formatHexCss(hexValue)
        : ((existing && existing.hex) ? CFG.formatHexCss(existing.hex) : defaultCss);
      this.save.carColorPrefs[carDef.id] = {
        mode: 'custom',
        hex: chosenCss
      };
    }

    CFG.StorageManager.save(this.save);
    var resolved = CFG.resolveCarColorPref(this.save, carDef);

    if (this.garageCarVisual && this.garageCarVisual.setColorPref) {
      this.garageCarVisual.setColorPref(resolved);
    }
    if (this.save.selectedCar === carDef.id && this.carVisual && this.carVisual.setColorPref) {
      this.carVisual.setColorPref(resolved);
    }

    this._updateGaragePaintUI();
  };

  Game.prototype._updateGaragePaintUI = function () {
    var carDef = CFG.CARS[this.garageCarIndex];
    var resolved = CFG.resolveCarColorPref(this.save, carDef);
    var savedPref = this.save.carColorPrefs[carDef.id];

    var paintWrap = document.getElementById('garage-paint-wrap');
    var statusPill = document.getElementById('garage-color-status');
    var btnOrig = document.getElementById('btn-color-original');
    var btnCustom = document.getElementById('btn-color-custom');
    var btnReset = document.getElementById('btn-color-reset');
    var customPanel = document.getElementById('garage-custom-panel');
    var swatchWrap = document.getElementById('garage-swatches');
    var hexPicker = document.getElementById('garage-hex-picker');
    var hexLabel = document.getElementById('garage-hex-value');
    if (!paintWrap || !swatchWrap) return;

    paintWrap.classList.remove('hidden');
    swatchWrap.innerHTML = '';

    if (!carDef.allowCustomColor) {
      btnOrig.disabled = true;
      btnCustom.disabled = true;
      btnReset.disabled = true;
      btnOrig.classList.add('active');
      btnCustom.classList.remove('active');
      customPanel.classList.add('dimmed');
      statusPill.textContent = 'Factory Livery';
      statusPill.classList.remove('is-custom');
      if (hexPicker) hexPicker.disabled = true;
      if (hexLabel) hexLabel.textContent = 'Police Paint';
      return;
    }
    if (hexPicker) hexPicker.disabled = false;

    var isCustom = (resolved.mode === 'custom');
    btnOrig.disabled = false;
    btnCustom.disabled = false;
    btnReset.disabled = (!isCustom && !savedPref);

    btnOrig.classList.toggle('active', !isCustom);
    btnCustom.classList.toggle('active', isCustom);
    customPanel.classList.toggle('dimmed', !isCustom);

    statusPill.textContent = isCustom ? 'Custom' : 'Original';
    statusPill.classList.toggle('is-custom', isCustom);

    var activeCss = isCustom
      ? resolved.hex
      : ((savedPref && savedPref.hex) ? CFG.formatHexCss(savedPref.hex) : resolved.hex);
    if (hexPicker) hexPicker.value = activeCss;
    if (hexLabel) hexLabel.textContent = isCustom ? activeCss : 'Factory';

    var self = this;
    CFG.PAINT_COLORS.forEach(function (col) {
      var sw = document.createElement('button');
      sw.type = 'button';
      var isSwatchActive = isCustom && (col.css.toLowerCase() === resolved.hex.toLowerCase());
      sw.className = 'swatch-btn' + (isSwatchActive ? ' selected' : '');
      sw.style.backgroundColor = col.css;
      sw.title = col.name + ' (' + col.css.toUpperCase() + ')';
      sw.setAttribute('aria-label', col.name);
      sw.addEventListener('click', function () {
        self._applyGarageColorAction('custom', col.css, false);
      });
      swatchWrap.appendChild(sw);
    });
  };

  Game.prototype._refreshGarageView = function () {
    var carDef = CFG.CARS[this.garageCarIndex] || CFG.CARS[0];
    var colorPref = CFG.resolveCarColorPref(this.save, carDef);

    if (this.garageCarRoot) {
      this.garageScene.remove(this.garageCarRoot);
    }
    this.garageCarVisual = global.CarFactory.createCarMesh(carDef, colorPref, true);
    this.garageCarRoot = this.garageCarVisual.root;
    this.garageCarRoot.rotation.y = this.garageTurntableAngle;
    this.garageScene.add(this.garageCarRoot);

    var errBanner = document.getElementById('garage-model-error');
    if (errBanner) {
      if (this.garageCarVisual.error) {
        errBanner.textContent = this.garageCarVisual.error;
        errBanner.classList.remove('hidden');
      } else {
        errBanner.classList.add('hidden');
      }
    }

    var idxEl = document.getElementById('garage-car-index');
    if (idxEl) idxEl.textContent = (this.garageCarIndex + 1) + ' / ' + CFG.CARS.length;

    document.getElementById('garage-car-name').textContent = carDef.name;
    document.getElementById('garage-car-cat').textContent = carDef.category;
    document.getElementById('garage-car-desc').textContent = carDef.description;

    document.getElementById('stat-speed').style.width = carDef.stats.speed + '%';
    document.getElementById('stat-accel').style.width = carDef.stats.accel + '%';
    document.getElementById('stat-handling').style.width = carDef.stats.handling + '%';

    this._updateGaragePaintUI();

    var isSelected = (this.save.selectedCar === carDef.id);
    var actionBtn = document.getElementById('btn-garage-action');
    actionBtn.className = isSelected ? 'btn btn-lg btn-success' : 'btn btn-lg btn-primary';
    actionBtn.textContent = isSelected ? 'Selected ✓' : 'Select Vehicle';
    actionBtn.disabled = false;

    this._updateMenuMeta();
  };

  Game.prototype._handleGaragePrimaryAction = function () {
    var carDef = CFG.CARS[this.garageCarIndex] || CFG.CARS[0];
    this.save.selectedCar = carDef.id;
    CFG.StorageManager.save(this.save);
    this._initCar();
    this._updateMenuMeta();

    var actionBtn = document.getElementById('btn-garage-action');
    actionBtn.className = 'btn btn-lg btn-success';
    actionBtn.textContent = 'Selected ✓';
  };

  /* ---------------- PARTICLES ---------------- */
  Game.prototype._spawnParticle = function (x, y, z, vx, vy, vz, isGold, life) {
    if (this.particles.length > 36) return;
    var mesh = new THREE.Mesh(this._particleGeo, isGold ? this._goldMat : this._smokeMat);
    mesh.position.set(x, y, z);
    this.particleGroup.add(mesh);
    this.particles.push({ mesh: mesh, vx: vx, vy: vy, vz: vz, life: life, maxLife: life });
  };

  Game.prototype._clearParticles = function () {
    for (var i = 0; i < this.particles.length; i++) {
      this.particleGroup.remove(this.particles[i].mesh);
    }
    this.particles.length = 0;
  };

  Game.prototype._updateParticles = function (dt) {
    for (var i = this.particles.length - 1; i >= 0; i--) {
      var p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particleGroup.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      var s = 0.6 + (1 - p.life / p.maxLife) * 1.1;
      p.mesh.scale.set(s, s, s);
    }
  };

  /* ---------------- CAMERA & SHADOWS ---------------- */
  Game.prototype._syncCarMesh = function () {
    this.carVisual.root.position.set(this.physics.x, 0, this.physics.z);
    this.carVisual.root.rotation.y = this.physics.heading;
  };

  Game.prototype._snapChaseCamera = function () {
    this.camHeading = this.physics.heading;
    var fx = -Math.sin(this.camHeading);
    var fz = -Math.cos(this.camHeading);
    this.camPosCurrent.set(this.physics.x - fx * 7.6, 3.15, this.physics.z - fz * 7.6);
    this.camLookCurrent.set(this.physics.x + fx * 7.0, 1.05, this.physics.z + fz * 7.0);
    this.camera.position.copy(this.camPosCurrent);
    this.camera.lookAt(this.camLookCurrent);
  };

  Game.prototype._updateGameCamera = function (dt, inputState) {
    var p = this.physics;
    var fx = -Math.sin(p.heading);
    var fz = -Math.cos(p.heading);

    if (this.cameraMode === 1) {
      this.carVisual.hoodCamPos.getWorldPosition(this._tmpWorldPos);
      this.carVisual.hoodCamLook.getWorldPosition(this._tmpWorldLook);
      this.camera.position.copy(this._tmpWorldPos);
      this.camera.lookAt(this._tmpWorldLook);
      return;
    }

    var diff = Math.atan2(Math.sin(p.heading - this.camHeading), Math.cos(p.heading - this.camHeading));
    var turnRate = this.cameraMode === 2 ? 4.5 : 6.4;
    this.camHeading += diff * (1 - Math.exp(-turnRate * dt));
    var cfx = -Math.sin(this.camHeading);
    var cfz = -Math.cos(this.camHeading);

    var targetPull = inputState.forward ? 0.35 : (inputState.backward ? -0.25 : 0);
    this.camAccelOffset += (targetPull - this.camAccelOffset) * (1 - Math.exp(-4.0 * dt));

    var distBack = (this.cameraMode === 2 ? 12.2 : 7.8) + this.camAccelOffset;
    var heightUp = this.cameraMode === 2 ? 5.6 : 3.05;
    var lookAhead = this.cameraMode === 2 ? 5.5 : 7.0;
    var lookY = this.cameraMode === 2 ? 1.15 : 1.05;

    var speedNorm = Math.min(1, Math.abs(p.forwardVel) / this.carDef.physics.maxSpeed);
    var targetFov = (this.cameraMode === 2 ? 56 : 58) + speedNorm * 7;
    if (Math.abs(targetFov - this.camera.fov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-4.0 * dt));
      this.camera.updateProjectionMatrix();
    }

    this._tmpDesiredPos.set(p.x - cfx * distBack, heightUp, p.z - cfz * distBack);
    this._tmpDesiredLook.set(p.x + fx * lookAhead, lookY, p.z + fz * lookAhead);

    var smoothPos = 1 - Math.exp(-9.5 * dt);
    var smoothLook = 1 - Math.exp(-12.5 * dt);
    this.camPosCurrent.lerp(this._tmpDesiredPos, smoothPos);
    this.camLookCurrent.lerp(this._tmpDesiredLook, smoothLook);

    this.camera.position.copy(this.camPosCurrent);
    this.camera.lookAt(this.camLookCurrent);
  };

  Game.prototype._updateShadows = function () {
    if (!this.renderer.shadowMap.enabled) return;
    this.sunLight.position.set(this.physics.x + 68, 86, this.physics.z + 48);
    this.sunLight.target.position.set(this.physics.x, 0, this.physics.z);
    this.sunLight.target.updateMatrixWorld();
  };

  Game.prototype._formatTime = function (sec) {
    var s = Math.max(0, Math.ceil(sec));
    var m = Math.floor(s / 60);
    var rem = s % 60;
    return (m < 10 ? '0' : '') + m + ':' + (rem < 10 ? '0' : '') + rem;
  };

  Game.prototype._updateHUD = function (speedKmh) {
    document.getElementById('hud-speed-val').textContent = String(speedKmh);

    var maxKmh = Math.round(this.carDef.physics.maxSpeed * 3.6);
    var pct = Math.min(1, speedKmh / maxKmh);
    var arc = document.getElementById('hud-speed-arc');
    if (arc) {
      arc.style.strokeDashoffset = String(220 * (1 - pct));
    }

    var gearEl = document.getElementById('hud-gear');
    if (this.physics.isReversing) gearEl.textContent = 'R';
    else if (speedKmh < 1 && this.input.getState().handbrake) gearEl.textContent = 'P';
    else gearEl.textContent = 'D';

    var info = this.missions.getHudInfo(this.physics);
    document.getElementById('hud-objective').textContent = info.objectiveText || '';

    var m = this.currentMissionDef;
    var timerEl = document.getElementById('hud-timer');
    if (m.timeLimit > 0) {
      timerEl.textContent = this._formatTime(this.missions.timeLeft);
      timerEl.classList.toggle('urgent', this.missions.timeLeft <= 12);
    } else {
      timerEl.textContent = this._formatTime(this.missions.elapsed);
      timerEl.classList.remove('urgent');
    }

    document.getElementById('hud-coins').textContent = String(this.save.coins);

    var distEl = document.getElementById('hud-distance');
    if (info.distanceToTarget !== null && info.distanceToTarget !== undefined) {
      distEl.textContent = 'Target: ' + info.distanceToTarget + ' m';
    } else {
      var km = (this.physics.distanceTraveled / 1000).toFixed(2);
      distEl.textContent = 'Driven: ' + km + ' km';
    }

    if (this.save.settings.showMinimap) {
      this._drawMinimap(info.target);
    }
  };

  Game.prototype._drawMinimap = function (target) {
    var canvas = document.getElementById('minimap-canvas');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var w = canvas.width;
    var h = canvas.height;
    var worldSpan = 460;
    var scale = w / worldSpan;

    function toMapX(wx) { return w * 0.5 + wx * scale; }
    function toMapY(wz) { return h * 0.5 + wz * scale; }

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = Math.max(3, 16 * scale);
    var lines = this.world.roadLines;
    for (var i = 0; i < lines.length; i++) {
      var p = toMapX(lines[i]);
      ctx.beginPath();
      ctx.moveTo(toMapX(-208), p);
      ctx.lineTo(toMapX(208), p);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(p, toMapY(-208));
      ctx.lineTo(p, toMapY(208));
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
    ctx.fillRect(toMapX(16), toMapY(16), 88 * scale, 88 * scale);

    ctx.fillStyle = '#475569';
    var blds = this.world.buildingsForMap;
    for (var b = 0; b < blds.length; b++) {
      var bd = blds[b];
      ctx.fillRect(toMapX(bd.x - bd.w * 0.5), toMapY(bd.z - bd.d * 0.5), bd.w * scale, bd.d * scale);
    }

    // AI traffic vehicles on minimap
    ctx.fillStyle = '#94a3b8';
    for (var tv = 0; tv < this.traffic.vehicles.length; tv++) {
      var v = this.traffic.vehicles[tv];
      ctx.fillRect(toMapX(v.x) - 1.5, toMapY(v.z) - 1.5, 3, 3);
    }

    ctx.fillStyle = '#facc15';
    for (var c = 0; c < this.missions.coins.length; c++) {
      var coin = this.missions.coins[c];
      if (!coin.collected) {
        ctx.beginPath();
        ctx.arc(toMapX(coin.x), toMapY(coin.z), 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (target) {
      ctx.fillStyle = this.currentMissionDef && this.currentMissionDef.id === 'police_chase' ? '#ef4444' : '#22c55e';
      ctx.beginPath();
      ctx.arc(toMapX(target.x), toMapY(target.z), 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(toMapX(this.physics.x), toMapY(this.physics.z));
    ctx.rotate(-this.physics.heading);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(4.8, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.8, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  Game.prototype._finishMission = function (outcome) {
    var mId = this.currentMissionDef.id;
    if (!this.save.claimedMissionRewards) this.save.claimedMissionRewards = {};
    var alreadyClaimed = !!this.save.claimedMissionRewards[mId];
    var res = this.missions.computeFinalResult(outcome.status, alreadyClaimed);

    var unlockedNext = null;
    if (res.won) {
      this.save.coins += res.coinsCollected;
      if (!alreadyClaimed && mId !== 'free_drive') {
        this.save.claimedMissionRewards[mId] = true;
      }
      unlockedNext = CFG.unlockNextMission(this.save, mId);

      var prev = this.save.bestScores[mId] || { bestScore: 0, stars: 0, completed: false };
      prev.completed = true;
      if (res.score > prev.bestScore) prev.bestScore = res.score;
      if (res.stars > prev.stars) prev.stars = res.stars;
      if (!prev.bestTime || res.timeTaken < prev.bestTime) prev.bestTime = res.timeTaken;
      this.save.bestScores[mId] = prev;
      global.SoundEngine.playMissionWin();
    } else {
      global.SoundEngine.playMissionFail();
    }
    CFG.StorageManager.save(this.save);

    var titleEl = document.getElementById('result-title');
    titleEl.textContent = res.won ? 'Mission Completed!' : 'Mission Failed';
    titleEl.className = res.won ? 'result-win' : 'result-fail';
    document.getElementById('result-reason').textContent = outcome.reason || '';

    var starsEl = document.getElementById('result-stars');
    starsEl.innerHTML = '';
    for (var i = 0; i < 3; i++) {
      var sp = document.createElement('span');
      sp.className = 'star-big ' + (i < res.stars ? 'lit' : '');
      sp.textContent = '★';
      starsEl.appendChild(sp);
    }

    var noteEl = document.getElementById('result-reward-note');
    if (noteEl) {
      noteEl.className = 'result-reward-note';
      if (!res.won) {
        noteEl.textContent = 'No coins awarded on failure. Try again!';
        noteEl.classList.add('warn');
      } else if (alreadyClaimed && mId !== 'free_drive') {
        noteEl.textContent = 'Mission reward already claimed (+0 Coins on replay)';
      } else if (res.coinsCollected > 0) {
        noteEl.textContent = '+' + res.coinsCollected + ' Coins Awarded!' + (unlockedNext ? (' • Unlocked: ' + unlockedNext.title) : '');
        noteEl.classList.add('success');
      } else {
        noteEl.classList.add('hidden');
      }
    }

    document.getElementById('res-time').textContent = res.timeTaken.toFixed(1) + 's';
    document.getElementById('res-coins').textContent = '+' + res.coinsCollected;
    document.getElementById('res-score').textContent = String(res.score);
    document.getElementById('res-hits').textContent = String(res.collisions);

    var nextBtn = document.getElementById('btn-next-mission');
    if (nextBtn) {
      var mIdx = CFG.MISSIONS.findIndex(function (m) { return m.id === mId; });
      var nextMission = (mIdx >= 0 && mIdx + 1 < CFG.MISSIONS.length) ? CFG.MISSIONS[mIdx + 1] : null;
      var canNext = nextMission && CFG.isMissionUnlocked(this.save, nextMission.id);
      nextBtn.classList.toggle('hidden', !canNext);
      if (canNext) nextBtn.textContent = 'Next: ' + nextMission.title + ' →';
    }

    this.showScreen('RESULT');
  };

  Game.prototype._loop = function (now) {
    var self = this;
    requestAnimationFrame(function (t) { self._loop(t); });

    if (this.isTabHidden) return;

    var dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        document.getElementById('hud-toast').classList.remove('show');
      }
    }

    if (this.state === 'PLAYING') {
      this.traffic.update(dt, this.physics);

      var inputState = this.input.getState();
      var stepRes = this.physics.step(
        dt,
        inputState,
        this.world.staticColliders,
        this.missions.dynamicObstacles,
        this.traffic.getDynamicObstaclesForPhysics(),
        function (tag, impactSpeed) {
          global.SoundEngine.playCollision(Math.min(1, impactSpeed / 18));
          var hitState = self.missions.registerCollision(tag);
          if (hitState === 'max_collisions') {
            self._finishMission({ status: 'failed', reason: 'Too many collisions!' });
          } else {
            self.showToast('Collision! (' + self.missions.collisions + ' hits)', 'warn');
          }
        }
      );

      this._syncCarMesh();
      this.carVisual.updateVisuals(
        this.physics.steerAngle,
        stepRes.forwardStep,
        this.physics.isBraking,
        this.physics.isReversing,
        this.physics.pitch,
        this.physics.roll
      );

      if (this.physics.skidIntensity > 0.35 && Math.abs(this.physics.forwardVel) > 5) {
        var fx = -Math.sin(this.physics.heading);
        var fz = -Math.cos(this.physics.heading);
        this._spawnParticle(
          this.physics.x - fx * 1.4 + (Math.random() - 0.5) * 0.9,
          0.2,
          this.physics.z - fz * 1.4 + (Math.random() - 0.5) * 0.9,
          (Math.random() - 0.5) * 1.2,
          0.8 + Math.random() * 0.8,
          (Math.random() - 0.5) * 1.2,
          false,
          0.42
        );
      }

      global.SoundEngine.updateVehicle(
        Math.abs(this.physics.forwardVel) / this.carDef.physics.maxSpeed,
        inputState.forward || inputState.backward,
        this.physics.skidIntensity,
        true
      );

      if (this.missions.active) {
        var outcome = this.missions.update(dt, this.physics, function (evt, payload) {
          if (evt === 'coin') {
            global.SoundEngine.playCoin();
            self.save.coins += 1;
            CFG.StorageManager.save(self.save);
            self.showToast('+1 Coin!', 'gold');
            for (var p = 0; p < 5; p++) {
              self._spawnParticle(
                payload.x, 1.1, payload.z,
                (Math.random() - 0.5) * 4, 2 + Math.random() * 3, (Math.random() - 0.5) * 4,
                true, 0.42
              );
            }
          } else if (evt === 'checkpoint') {
            global.SoundEngine.playCheckpoint();
            var msg = payload.label || ('Checkpoint ' + payload.index + ' / ' + payload.total + '!');
            self.showToast(msg, 'accent');
          } else if (evt === 'warn') {
            self.showToast(payload, 'warn');
          }
        });
        if (outcome) this._finishMission(outcome);
      }

      this._updateParticles(dt);
      this._updateGameCamera(dt, inputState);
      this._updateShadows();
      this._updateHUD(stepRes.speedKmh);
      this.renderer.render(this.scene, this.camera);
    } else if (this.state === 'GARAGE') {
      if (!this.garageDragging) {
        this.garageTurntableAngle += dt * 0.60;
      }
      if (this.garageCarRoot) {
        this.garageCarRoot.rotation.y = this.garageTurntableAngle;
      }
      this.garageRenderer.render(this.garageScene, this.garageCamera);
    } else if (this.state === 'PAUSED' || this.state === 'RESULT') {
      if (this.needsStaticRender) {
        this.renderer.render(this.scene, this.camera);
        this.needsStaticRender = false;
      }
    } else {
      this.traffic.update(dt, null);
      this.menuOrbitAngle += dt * 0.22;
      var cx = this.physics.x + Math.sin(this.menuOrbitAngle) * 8.8;
      var cz = this.physics.z + Math.cos(this.menuOrbitAngle) * 8.8;
      this.camera.position.set(cx, 3.4, cz);
      this.camera.lookAt(this.physics.x, 1.0, this.physics.z);
      this._updateShadows();
      this.renderer.render(this.scene, this.camera);
    }
  };

  Game.prototype._onResize = function () {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    if (this.state === 'GARAGE') {
      this._resizeGarageCanvas();
    }
    this._applySettings();
  };

  window.addEventListener('DOMContentLoaded', function () {
    global.gameApp = new Game();
  });
})(window);
