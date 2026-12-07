/**
 * Game Configuration — 4 GLB Vehicles, 6 City Missions & Free Drive
 * Vehicles:
 * - BMW E46 M3 GTR (models/Cars models/BMW.glb)
 * - New Sports Car (models/Cars models/carss.glb)
 * - Lamborghini (models/Cars models/lamborgini..glb)
 * - Police Car (models/Cars models/policecar.glb)
 * Environment:
 * - models/City models/city.glb
 * - models/Tree models/tree1.glb, tree2.glb
 */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'apex_drive_city_v7';

  var PAINT_COLORS = [
    { id: 'red', name: 'Red', hex: 0xdc2626, css: '#dc2626' },
    { id: 'blue', name: 'Blue', hex: 0x2563eb, css: '#2563eb' },
    { id: 'green', name: 'Green', hex: 0x16a34a, css: '#16a34a' },
    { id: 'yellow', name: 'Yellow', hex: 0xf59e0b, css: '#f59e0b' },
    { id: 'black', name: 'Black', hex: 0x1e242b, css: '#1e242b' },
    { id: 'white', name: 'White', hex: 0xf1f5f9, css: '#f1f5f9' },
    { id: 'orange', name: 'Orange', hex: 0xf97316, css: '#f97316' },
    { id: 'purple', name: 'Purple', hex: 0x7c3aed, css: '#7c3aed' },
    { id: 'pink', name: 'Pink', hex: 0xec4899, css: '#ec4899' },
    { id: 'silver', name: 'Silver', hex: 0xcbd5e1, css: '#cbd5e1' },
    { id: 'grey', name: 'Grey', hex: 0x64748b, css: '#64748b' }
  ];

  var ENV_ASSETS = {
    city: 'models/City models/city.glb',
    tree1: 'models/Tree models/tree1.glb',
    tree2: 'models/Tree models/tree2.glb'
  };

  // All 4 Playable Vehicles
  var CARS = [
    {
      id: 'bmw_m3_gtr',
      name: 'BMW E46 M3 GTR',
      category: 'Track Coupe',
      glb: 'models/Cars models/BMW.glb',
      scale: 1.0,
      rotY: Math.PI, // Raw front +Z -> -Z forward
      wheelMode: 'split',
      defaultColor: 'grey',
      allowCustomColor: true,
      price: 0,
      description: 'Authentic BMW E46 M3 GTR widebody coupe with vented hood, carbon GT wing, and gold-lip racing wheels.',
      stats: { speed: 94, accel: 92, handling: 95 },
      physics: {
        maxSpeed: 45,
        reverseSpeed: 16,
        accel: 28,
        brakeForce: 43,
        handbrakeDrag: 2.4,
        turnSpeed: 2.75,
        grip: 9.8,
        driftGrip: 3.4,
        halfWidth: 1.06,
        halfLength: 2.35
      }
    },
    {
      id: 'new_sports_car',
      name: 'New Sports Car',
      category: 'Widebody Sports',
      glb: 'models/Cars models/carss.glb',
      scale: 0.42, // Raw length 10.97 -> ~4.61m normalized
      rotY: Math.PI,
      wheelMode: 'split_zones',
      wheelZones: {
        frontZ: -3.698,
        rearZ: -8.958,
        flX: [-2.88, -2.20],
        frX: [1.48, 2.16],
        rlX: [-2.94, -2.10],
        rrX: [1.38, 2.22],
        cy: 0.59,
        r: 0.61
      },
      defaultColor: 'white',
      allowCustomColor: true,
      price: 0,
      description: 'Futuristic white-and-carbon widebody sports coupe engineered for razor-sharp city cornering and rapid sprints.',
      stats: { speed: 92, accel: 94, handling: 97 },
      physics: {
        maxSpeed: 44,
        reverseSpeed: 16,
        accel: 29.5,
        brakeForce: 44,
        handbrakeDrag: 2.3,
        turnSpeed: 2.9,
        grip: 10.2,
        driftGrip: 3.5,
        halfWidth: 1.08,
        halfLength: 2.30
      }
    },
    {
      id: 'lamborghini',
      name: 'Lamborghini',
      category: 'V12 Supercar',
      glb: 'models/Cars models/lamborgini..glb',
      scale: 0.78, // Raw length 5.99 -> ~4.67m normalized
      rotY: Math.PI,
      wheelMode: 'split_zones',
      wheelZones: {
        frontZ: 3.705,
        rearZ: 1.153,
        flX: [-2.63, -2.22],
        frX: [-0.59, -0.18],
        rlX: [-2.72, -2.22],
        rrX: [-0.59, -0.09],
        cy: 0.34,
        r: 0.36
      },
      defaultColor: 'yellow',
      customColorMode: 'tint_emissive',
      allowCustomColor: true,
      price: 0,
      description: 'Low-slung yellow V12 supercar featuring carbon rear wing, aggressive aero splitter, and blistering top speed.',
      stats: { speed: 99, accel: 97, handling: 91 },
      physics: {
        maxSpeed: 49,
        reverseSpeed: 17,
        accel: 31,
        brakeForce: 45,
        handbrakeDrag: 2.4,
        turnSpeed: 2.68,
        grip: 9.6,
        driftGrip: 3.3,
        halfWidth: 1.09,
        halfLength: 2.34
      }
    },
    {
      id: 'police_car',
      name: 'Police Car',
      category: 'Pursuit Interceptor',
      glb: 'models/Cars models/policecar.glb',
      scale: 0.70, // Raw length 7.16 -> ~5.01m normalized
      rotY: Math.PI,
      wheelMode: 'split_zones',
      wheelZones: {
        frontZ: -7.878,
        rearZ: -12.074,
        flX: [3.62, 4.02],
        frX: [5.88, 6.28],
        rlX: [3.62, 4.02],
        rrX: [5.88, 6.28],
        cy: 0.47,
        r: 0.48
      },
      defaultColor: 'black',
      allowCustomColor: false, // Preserve authentic black & white POLICE livery
      price: 0,
      description: 'Heavy-duty city pursuit cruiser with reinforced pushbar, roof lightbar, and high-torque pursuit suspension.',
      stats: { speed: 94, accel: 91, handling: 90 },
      physics: {
        maxSpeed: 46,
        reverseSpeed: 17,
        accel: 27.5,
        brakeForce: 46,
        handbrakeDrag: 2.2,
        turnSpeed: 2.62,
        grip: 9.8,
        driftGrip: 3.5,
        halfWidth: 1.02,
        halfLength: 2.48
      }
    }
  ];

  // Free Drive Mode (launched via Free Drive button or quick link)
  var FREE_DRIVE_MISSION = {
    id: 'free_drive',
    title: 'Free Drive',
    subtitle: 'Open City Roam',
    difficulty: 'Relaxed',
    description: 'Explore the city freely in any vehicle, weave through traffic, and collect respawning coins.',
    timeLimit: 0,
    rewardCoins: 0,
    spawn: { x: 0, z: -20, heading: 0 }
  };

  // All 6 Sequential City Missions
  var MISSIONS = [
    {
      id: 'city_speed',
      title: 'City Speed Challenge',
      subtitle: 'Timed Checkpoint Route',
      difficulty: 'Easy',
      description: 'Drive through all 7 glowing city checkpoints at full pace before the countdown hits zero.',
      timeLimit: 75,
      rewardCoins: 150,
      spawn: { x: 0, z: 40, heading: 0 },
      checkpoints: [
        { x: 0, z: -20 },
        { x: 0, z: -95 },
        { x: 0, z: -120 },
        { x: 95, z: -120 },
        { x: 120, z: -60 },
        { x: 120, z: 0 },
        { x: 40, z: 0 }
      ]
    },
    {
      id: 'traffic_racer',
      title: 'Traffic Racer',
      subtitle: 'Dodge Traffic to Finish',
      difficulty: 'Medium',
      description: 'Thread cleanly through dense city traffic to reach the finish gate without exceeding 4 collisions.',
      timeLimit: 80,
      rewardCoins: 200,
      maxCollisions: 4,
      extraTrafficCount: 6,
      spawn: { x: -120, z: 160, heading: 0 },
      checkpoints: [
        { x: -120, z: 80 },
        { x: -120, z: 0 },
        { x: -120, z: -120 },
        { x: 0, z: -120 },
        { x: 120, z: -120 }
      ]
    },
    {
      id: 'police_chase',
      title: 'Police Chase',
      subtitle: 'Intercept Suspect in Police Car',
      difficulty: 'Hard',
      requiredCarId: 'police_car',
      description: 'Commandeer the Police Car, follow the pursuit checkpoints through downtown, and intercept the fleeing suspect.',
      timeLimit: 85,
      rewardCoins: 250,
      spawn: { x: 0, z: 60, heading: 0 },
      suspectSpawn: { x: 0, z: 10, heading: 0 },
      checkpoints: [
        { x: 0, z: -40 },
        { x: 0, z: -120 },
        { x: 120, z: -120 },
        { x: 120, z: 0 }
      ]
    },
    {
      id: 'parking_master',
      title: 'Parking Master',
      subtitle: 'Precision Plaza Parking',
      difficulty: 'Medium',
      description: 'Steer your selected vehicle around cones and barriers and park cleanly inside the marked bay.',
      timeLimit: 80,
      rewardCoins: 120,
      maxCollisions: 5,
      spawn: { x: 0, z: 58, heading: -Math.PI / 2 },
      parkingBay: { x: 78, z: 62, width: 4.8, length: 8.2, heading: Math.PI / 2 }
    },
    {
      id: 'delivery_challenge',
      title: 'Delivery Challenge',
      subtitle: '4 Priority City Drop-offs',
      difficulty: 'Medium',
      description: 'Deliver priority cargo across 4 distinct city delivery checkpoints before the deadline expires.',
      timeLimit: 95,
      rewardCoins: 180,
      spawn: { x: -120, z: 120, heading: 0 },
      stops: [
        { x: -120, z: 0 },
        { x: 0, z: -120 },
        { x: 120, z: 0 },
        { x: 0, z: 120 }
      ]
    },
    {
      id: 'highway_speed_run',
      title: 'Highway Speed Run',
      subtitle: 'Hit 125+ KM/H & Finish Route',
      difficulty: 'Hard',
      description: 'Blast down the perimeter highway, reach at least 125 KM/H, maintain control, and clear all 5 gates.',
      timeLimit: 75,
      rewardCoins: 220,
      targetSpeedKmh: 125,
      maxCollisions: 5,
      spawn: { x: -160, z: -200, heading: -Math.PI / 2 },
      checkpoints: [
        { x: -60, z: -200 },
        { x: 60, z: -200 },
        { x: 180, z: -200 },
        { x: 200, z: -80 },
        { x: 200, z: 80 }
      ]
    }
  ];

  function detectAutoQuality() {
    var isMobile = ('ontouchstart' in global) || (navigator.maxTouchPoints > 0) || global.innerWidth <= 900;
    var cores = navigator.hardwareConcurrency || 4;
    if (isMobile && cores <= 4) return 'low';
    if (isMobile || cores <= 4) return 'medium';
    return 'high';
  }

  var ALL_CAR_IDS = CARS.map(function (c) { return c.id; });
  var ALL_MISSION_IDS = MISSIONS.map(function (m) { return m.id; });

  var DEFAULT_SAVE = {
    coins: 120,
    unlockedCars: ALL_CAR_IDS.slice(),
    selectedCar: CARS[0].id,
    carColorPrefs: {},
    unlockedMissions: [MISSIONS[0].id], // Mission 1 unlocked initially; Missions 2-6 unlock progressively
    claimedMissionRewards: {},          // { [missionId]: true } — prevents duplicate mission reward claims
    bestScores: {},
    settings: {
      quality: 'auto',
      soundEnabled: true,
      volume: 0.65,
      controlMode: 'auto',
      showMinimap: true
    }
  };

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  var StorageManager = {
    load: function () {
      try {
        var raw = global.localStorage.getItem(STORAGE_KEY);
        if (!raw) return clone(DEFAULT_SAVE);
        var parsed = JSON.parse(raw);
        var merged = clone(DEFAULT_SAVE);
        if (typeof parsed.coins === 'number') merged.coins = Math.max(0, Math.floor(parsed.coins));
        merged.unlockedCars = ALL_CAR_IDS.slice();
        if (parsed.selectedCar && ALL_CAR_IDS.indexOf(parsed.selectedCar) !== -1) {
          merged.selectedCar = parsed.selectedCar;
        }
        if (parsed.carColorPrefs && typeof parsed.carColorPrefs === 'object') {
          Object.assign(merged.carColorPrefs, parsed.carColorPrefs);
        }
        if (Array.isArray(parsed.unlockedMissions)) {
          var validUnlocked = parsed.unlockedMissions.filter(function (id) {
            return ALL_MISSION_IDS.indexOf(id) !== -1;
          });
          if (validUnlocked.indexOf(MISSIONS[0].id) === -1) validUnlocked.unshift(MISSIONS[0].id);
          merged.unlockedMissions = validUnlocked;
        }
        if (parsed.claimedMissionRewards && typeof parsed.claimedMissionRewards === 'object') {
          Object.assign(merged.claimedMissionRewards, parsed.claimedMissionRewards);
        }
        if (parsed.bestScores && typeof parsed.bestScores === 'object') {
          merged.bestScores = parsed.bestScores;
        }
        if (parsed.settings && typeof parsed.settings === 'object') {
          Object.assign(merged.settings, parsed.settings);
        }
        return merged;
      } catch (e) {
        return clone(DEFAULT_SAVE);
      }
    },
    save: function (data) {
      try {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      } catch (e) {}
    },
    reset: function () {
      var fresh = clone(DEFAULT_SAVE);
      this.save(fresh);
      return fresh;
    }
  };

  function getCarById(id) {
    return CARS.find(function (c) { return c.id === id; }) || CARS[0];
  }

  function getColorById(id) {
    return PAINT_COLORS.find(function (c) { return c.id === id; }) || PAINT_COLORS[0];
  }

  function parseHexNumber(hexInput) {
    if (typeof hexInput === 'number' && isFinite(hexInput)) return hexInput >>> 0;
    if (typeof hexInput === 'string') {
      var clean = hexInput.trim().replace(/^#/, '');
      if (/^[0-9a-fA-F]{6}$/.test(clean)) return parseInt(clean, 16);
    }
    return null;
  }

  function formatHexCss(hexInput) {
    if (typeof hexInput === 'string') {
      var clean = hexInput.trim().replace(/^#/, '');
      if (/^[0-9a-fA-F]{6}$/.test(clean)) return '#' + clean.toLowerCase();
    }
    if (typeof hexInput === 'number' && isFinite(hexInput)) {
      return '#' + ('000000' + (hexInput >>> 0).toString(16)).slice(-6);
    }
    return '#dc2626';
  }

  function resolveCarColorPref(save, carDef) {
    var pref = (save && save.carColorPrefs && save.carColorPrefs[carDef.id]) || null;
    var defaultCol = getColorById(carDef.defaultColor);
    var defaultCss = defaultCol ? defaultCol.css : '#dc2626';
    if (!carDef.allowCustomColor || !pref || pref.mode !== 'custom') {
      return { mode: 'original', hex: defaultCss, hexInt: null };
    }
    var hexCss = formatHexCss(pref.hex || defaultCss);
    return {
      mode: 'custom',
      hex: hexCss,
      hexInt: parseHexNumber(hexCss)
    };
  }

  function getMissionById(id) {
    if (id === FREE_DRIVE_MISSION.id) return FREE_DRIVE_MISSION;
    return MISSIONS.find(function (m) { return m.id === id; }) || MISSIONS[0];
  }

  function isMissionUnlocked(save, missionId) {
    if (missionId === FREE_DRIVE_MISSION.id) return true;
    var list = (save && save.unlockedMissions) || [MISSIONS[0].id];
    return list.indexOf(missionId) !== -1;
  }

  function unlockNextMission(save, completedMissionId) {
    var idx = MISSIONS.findIndex(function (m) { return m.id === completedMissionId; });
    if (idx >= 0 && idx + 1 < MISSIONS.length) {
      var nextId = MISSIONS[idx + 1].id;
      if (!save.unlockedMissions) save.unlockedMissions = [MISSIONS[0].id];
      if (save.unlockedMissions.indexOf(nextId) === -1) {
        save.unlockedMissions.push(nextId);
        return MISSIONS[idx + 1];
      }
    }
    return null;
  }

  global.GameConfig = {
    PAINT_COLORS: PAINT_COLORS,
    ENV_ASSETS: ENV_ASSETS,
    CARS: CARS,
    MISSIONS: MISSIONS,
    FREE_DRIVE_MISSION: FREE_DRIVE_MISSION,
    StorageManager: StorageManager,
    detectAutoQuality: detectAutoQuality,
    getCarById: getCarById,
    getColorById: getColorById,
    getMissionById: getMissionById,
    isMissionUnlocked: isMissionUnlocked,
    unlockNextMission: unlockNextMission,
    parseHexNumber: parseHexNumber,
    formatHexCss: formatHexCss,
    resolveCarColorPref: resolveCarColorPref
  };
})(window);
