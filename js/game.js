/**
 * Main Game Controller — Performance-Optimized City Driving Simulator
 * Features zero-allocation render loop, GPU disposal, visibility auto-pause,
 * auto graphics quality, PBR reflections, smooth chase camera, and city minimap.
 */
(function (global) {
  'use strict';

  var CFG = global.GameConfig;

  global.disposeObject3D = function (root) {
    if (!root) return;
    root.traverse(function (obj) {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) {
          for (var i = 0; i < obj.material.length; i++) obj.material[i].dispose();
        } else {
          obj.material.dispose();
        }
      }
    });
  };

  function Game() {
    this.save = CFG.StorageManager.load();
    this.state = 'MENU';
    this.cameraMode = 0; // 0: Chase, 1: First-Person Driver, 2: Far
    this.cameraNames = ['Chase', 'Driver', 'Far'];
    this.currentMissionDef = CFG.getMissionById('checkpoint');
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

    this._tmpDesiredPos = new THREE.Vector3();
    this._tmpDesiredLook = new THREE.Vector3();
    this._tmpWorldPos = new THREE.Vector3();
    this._tmpWorldLook = new THREE.Vector3();

    this._initAudio();
    this._initScene();
    this._initCar();
    this._initGaragePreview();
    this._initInput();
    this._bindUI();
    this._applySettings();
    this._updateMenuMeta();

    this.showScreen('MENU');
    this.lastTime = performance.now();
    this._loop(this.lastTime);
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
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.shadowMap.enabled = effQ !== 'low';
    this.renderer.shadowMap.type = effQ === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.25, 650);

    this._buildEnvironmentMap();

    // Realistic Daylight Sky & Ground Bounce + Sun Shadows
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x384336, 0.56);
    this.scene.add(this.hemiLight);

    var shadowSize = effQ === 'high' ? 2048 : 1024;
    this.sunLight = new THREE.DirectionalLight(0xfff5e4, 1.24);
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

    // Restored Realistic City World
    this.world = new global.WorldBuilder(this.scene);
    this.world.build(effQ);

    this.missions = new global.MissionManager(this.scene);

    // Shared particle pool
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
    var skyMat = new THREE.MeshBasicMaterial({ color: 0x8db8dc, side: THREE.BackSide });
    envScene.add(new THREE.Mesh(skyGeo, skyMat));

    var groundGeo = new THREE.CircleGeometry(48, 14);
    groundGeo.rotateX(-Math.PI / 2);
    var groundMat = new THREE.MeshBasicMaterial({ color: 0x2b313b });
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

  Game.prototype._initCar = function () {
    var carDef = CFG.getCarById(this.save.selectedCar);
    var colorId = this.save.carColors[carDef.id] || carDef.defaultColor;
    var colorDef = CFG.getColorById(colorId);

    if (this.carVisual && this.carVisual.root) {
      this.scene.remove(this.carVisual.root);
      global.disposeObject3D(this.carVisual.root);
    }
    this.carDef = carDef;
    this.carVisual = global.CarFactory.createCarMesh(carDef, colorDef.hex);
    this.carVisual.setHeadlights(this.headlightsEnabled);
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
    this.garageCamera.position.set(4.6, 2.05, 5.1);
    this.garageCamera.lookAt(0, 0.62, 0);

    var gHemi = new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 0.8);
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
      new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    this.garageScene.add(disc, ring);

    this.garageCarRoot = null;
    this.garageTurntableAngle = 0.6;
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
    for (var i = 1; i < CFG.MISSIONS.length; i++) {
      var m = CFG.MISSIONS[i];
      if (!this.save.bestScores[m.id] || !this.save.bestScores[m.id].completed) {
        return m;
      }
    }
    return CFG.MISSIONS[1];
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
    var m = CFG.getMissionById(missionId);
    this.currentMissionDef = m;
    this._initCar();
    this.physics.reset(m.spawn.x, m.spawn.z, m.spawn.heading);
    this._syncCarMesh();
    this._snapChaseCamera();

    this.missions.start(m);
    this._clearParticles();
    this._applySettings();

    document.getElementById('hud-mission-title').textContent = m.title;
    document.getElementById('hud-cam-label').textContent = this.cameraNames[this.cameraMode];
    this.showScreen('PLAYING');
    this.showToast(m.title + ' — Go!', 'accent');
  };

  Game.prototype.startNextMission = function () {
    var idx = CFG.MISSIONS.findIndex(function (m) { return m.id === this.currentMissionDef.id; }, this);
    var nextIdx = (idx + 1) % CFG.MISSIONS.length;
    if (nextIdx === 0) nextIdx = 1;
    this.startMission(CFG.MISSIONS[nextIdx].id);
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
    this.physics.reset(0, -20, 0);
    this._syncCarMesh();
    this.showScreen('MENU');
  };

  Game.prototype.resetCarPosition = function () {
    if (!this.currentMissionDef) return;
    var s = this.currentMissionDef.spawn;
    if ((this.currentMissionDef.id === 'checkpoint' || this.currentMissionDef.id === 'time_trial') &&
      this.missions.checkpointIndex > 0) {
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
      var record = self.save.bestScores[m.id];
      var starsHtml = '';
      var stars = record ? (record.stars || 0) : 0;
      for (var s = 0; s < 3; s++) {
        starsHtml += '<span class="star ' + (s < stars ? 'lit' : '') + '">★</span>';
      }

      var card = document.createElement('div');
      card.className = 'mission-card';
      card.innerHTML =
        '<div class="mission-card-top">' +
          '<span class="mission-num">0' + (idx + 1) + '</span>' +
          '<span class="badge diff-' + m.difficulty.toLowerCase() + '">' + m.difficulty + '</span>' +
        '</div>' +
        '<h3>' + m.title + '</h3>' +
        '<p class="mission-sub">' + m.subtitle + '</p>' +
        '<p class="mission-desc">' + m.description + '</p>' +
        '<div class="mission-meta">' +
          '<span>' + (m.timeLimit > 0 ? '⏱ ' + m.timeLimit + 's' : '⏱ Unlimited') + '</span>' +
          '<span>🪙 +' + m.rewardCoins + '</span>' +
          '<span class="stars">' + starsHtml + '</span>' +
        '</div>' +
        (record && record.bestScore ? '<div class="mission-best">Best Score: ' + record.bestScore + '</div>' : '') +
        '<button class="btn btn-primary mission-start-btn">Start Mission</button>';

      card.querySelector('.mission-start-btn').addEventListener('click', function () {
        global.SoundEngine.init();
        global.SoundEngine.playClick();
        self.startMission(m.id);
      });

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

  Game.prototype._refreshGarageView = function () {
    var carDef = CFG.CARS[this.garageCarIndex];
    var isUnlocked = this.save.unlockedCars.includes(carDef.id);
    var isSelected = this.save.selectedCar === carDef.id;
    var colorId = this.save.carColors[carDef.id] || carDef.defaultColor;
    var colorDef = CFG.getColorById(colorId);

    if (this.garageCarRoot) {
      this.garageScene.remove(this.garageCarRoot);
      global.disposeObject3D(this.garageCarRoot);
    }
    this.garageCarVisual = global.CarFactory.createCarMesh(carDef, colorDef.hex);
    this.garageCarRoot = this.garageCarVisual.root;
    this.garageCarRoot.rotation.y = this.garageTurntableAngle;
    this.garageScene.add(this.garageCarRoot);

    document.getElementById('garage-car-name').textContent = carDef.name;
    document.getElementById('garage-car-cat').textContent = carDef.category;
    document.getElementById('garage-car-desc').textContent = carDef.description;

    document.getElementById('stat-speed').style.width = carDef.stats.speed + '%';
    document.getElementById('stat-accel').style.width = carDef.stats.accel + '%';
    document.getElementById('stat-handling').style.width = carDef.stats.handling + '%';

    var swatchWrap = document.getElementById('garage-swatches');
    swatchWrap.innerHTML = '';
    var self = this;
    CFG.PAINT_COLORS.forEach(function (col) {
      var sw = document.createElement('button');
      sw.className = 'swatch-btn' + (col.id === colorId ? ' selected' : '');
      sw.style.backgroundColor = col.css;
      sw.title = col.name;
      sw.addEventListener('click', function () {
        global.SoundEngine.init();
        global.SoundEngine.playClick();
        self.save.carColors[carDef.id] = col.id;
        CFG.StorageManager.save(self.save);
        self.garageCarVisual.setColor(col.hex);
        if (self.save.selectedCar === carDef.id) {
          self._initCar();
        }
        self._refreshGarageView();
      });
      swatchWrap.appendChild(sw);
    });

    var actionBtn = document.getElementById('btn-garage-action');
    actionBtn.className = 'btn btn-lg';
    if (isSelected) {
      actionBtn.textContent = 'Equipped ✓';
      actionBtn.classList.add('btn-success');
      actionBtn.disabled = true;
    } else if (isUnlocked) {
      actionBtn.textContent = 'Select Car';
      actionBtn.classList.add('btn-primary');
      actionBtn.disabled = false;
    } else {
      actionBtn.textContent = 'Unlock Car (🪙 ' + carDef.price + ')';
      actionBtn.classList.add(this.save.coins >= carDef.price ? 'btn-accent' : 'btn-locked');
      actionBtn.disabled = false;
    }

    this._updateMenuMeta();
  };

  Game.prototype._handleGaragePrimaryAction = function () {
    var carDef = CFG.CARS[this.garageCarIndex];
    var isUnlocked = this.save.unlockedCars.includes(carDef.id);

    if (isUnlocked) {
      this.save.selectedCar = carDef.id;
      CFG.StorageManager.save(this.save);
      this._initCar();
      this._refreshGarageView();
      return;
    }

    if (this.save.coins >= carDef.price) {
      this.save.coins -= carDef.price;
      this.save.unlockedCars.push(carDef.id);
      this.save.selectedCar = carDef.id;
      CFG.StorageManager.save(this.save);
      global.SoundEngine.playMissionWin();
      this._initCar();
      this._refreshGarageView();
    } else {
      var needed = carDef.price - this.save.coins;
      global.SoundEngine.playCollision(0.4);
      var actionBtn = document.getElementById('btn-garage-action');
      actionBtn.textContent = 'Need ' + needed + ' more coins!';
      var self = this;
      setTimeout(function () {
        if (self.state === 'GARAGE') self._refreshGarageView();
      }, 1500);
    }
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
    this.camPosCurrent.set(this.physics.x - fx * 7.6, 3.05, this.physics.z - fz * 7.6);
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
    var turnRate = this.cameraMode === 2 ? 4.8 : 7.0;
    this.camHeading += diff * (1 - Math.exp(-turnRate * dt));
    var cfx = -Math.sin(this.camHeading);
    var cfz = -Math.cos(this.camHeading);

    var targetPull = inputState.forward ? 0.55 : (inputState.backward ? -0.35 : 0);
    this.camAccelOffset += (targetPull - this.camAccelOffset) * Math.min(1, 5.5 * dt);

    var distBack = (this.cameraMode === 2 ? 11.8 : 7.5) + this.camAccelOffset;
    var heightUp = this.cameraMode === 2 ? 5.6 : 3.0;
    var lookAhead = this.cameraMode === 2 ? 5.5 : 7.2;
    var lookY = this.cameraMode === 2 ? 1.15 : 1.05;

    var speedNorm = Math.min(1, Math.abs(p.forwardVel) / this.carDef.physics.maxSpeed);
    var targetFov = (this.cameraMode === 2 ? 56 : 58) + speedNorm * 10;
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, 6 * dt);
    this.camera.updateProjectionMatrix();

    this._tmpDesiredPos.set(p.x - cfx * distBack, heightUp, p.z - cfz * distBack);
    this._tmpDesiredLook.set(p.x + fx * lookAhead, lookY, p.z + fz * lookAhead);

    var smoothPos = 1 - Math.exp(-10.5 * dt);
    var smoothLook = 1 - Math.exp(-14.0 * dt);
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

    document.getElementById('hud-coins').textContent = String(this.save.coins + this.missions.sessionCoins);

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
      ctx.fillStyle = '#22c55e';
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
    var res = this.missions.computeFinalResult(outcome.status);
    this.save.coins += res.coinsCollected;
    var mId = this.currentMissionDef.id;
    var prev = this.save.bestScores[mId] || { bestScore: 0, stars: 0, completed: false };
    if (res.won) {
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

    document.getElementById('res-time').textContent = res.timeTaken.toFixed(1) + 's';
    document.getElementById('res-coins').textContent = '+' + res.coinsCollected;
    document.getElementById('res-score').textContent = String(res.score);
    document.getElementById('res-hits').textContent = String(res.collisions);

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
      var inputState = this.input.getState();
      var stepRes = this.physics.step(
        dt,
        inputState,
        this.world.staticColliders,
        this.missions.dynamicObstacles,
        function (tag, impactSpeed) {
          global.SoundEngine.playCollision(Math.min(1, impactSpeed / 18));
          var hitState = self.missions.registerCollision(tag);
          if (hitState === 'max_collisions') {
            self._finishMission({ status: 'failed', reason: 'Too many obstacle collisions!' });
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
            self.showToast('Checkpoint ' + payload.index + ' / ' + payload.total + '!', 'accent');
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
      this.garageTurntableAngle += dt * 0.65;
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
      this.menuOrbitAngle += dt * 0.22;
      var cx = this.physics.x + Math.sin(this.menuOrbitAngle) * 9.5;
      var cz = this.physics.z + Math.cos(this.menuOrbitAngle) * 9.5;
      this.camera.position.set(cx, 3.6, cz);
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
