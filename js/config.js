/**
 * Game Configuration — Integrated Models from:
 * - models/Cars models/ (BMW.glb, Cars.glb, cars3.glb, carss.glb)
 * - models/City models/ (city.glb)
 * - models/Tree models/ (tree1.glb, tree2.glb)
 */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'apex_drive_city_v6';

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

  // All 4 distinct vehicle models inspected from models/Cars models/
  var CARS = [
    {
      id: 'bmw_m3_gtr',
      name: 'BMW E46 M3 GTR',
      category: 'Track Coupe',
      glb: 'models/Cars models/BMW.glb',
      scale: 1.0,
      rotY: Math.PI, // Raw model front faces +Z; rotate 180 deg to align with -Z forward
      wheelMode: 'split',
      defaultColor: 'grey',
      allowCustomColor: true,
      price: 0,
      description: 'Authentic BMW E46 M3 GTR widebody coupe with vented hood, carbon GT wing, and gold-lip racing wheels.',
      stats: { speed: 95, accel: 93, handling: 94 },
      physics: {
        maxSpeed: 45,
        reverseSpeed: 16,
        accel: 28,
        brakeForce: 42,
        handbrakeDrag: 2.4,
        turnSpeed: 2.75,
        grip: 9.8,
        driftGrip: 3.4,
        halfWidth: 1.06,
        halfLength: 2.35
      }
    },
    {
      id: 'chevy_nova',
      name: 'Classic Muscle SS',
      category: 'Muscle Coupe',
      glb: 'models/Cars models/Cars.glb',
      scale: 1.08,
      rotY: 0, // Raw model front already faces -Z
      wheelMode: 'split_with_rims',
      defaultColor: 'red',
      allowCustomColor: true,
      price: 0,
      description: 'Deep-red vintage Super Sport muscle coupe with chrome trim, tan interior, and deep-dish white wheels.',
      stats: { speed: 88, accel: 90, handling: 84 },
      physics: {
        maxSpeed: 42,
        reverseSpeed: 15,
        accel: 27,
        brakeForce: 39,
        handbrakeDrag: 2.3,
        turnSpeed: 2.55,
        grip: 9.2,
        driftGrip: 3.1,
        halfWidth: 0.96,
        halfLength: 2.38
      }
    },
    {
      id: 'shelby_gt500',
      name: 'V8 Muscle Eleanor',
      category: 'Custom Fastback',
      glb: 'models/Cars models/cars3.glb',
      scale: 0.24,
      rotY: Math.PI, // Raw model front faces +Z
      wheelMode: 'combined',
      defaultColor: 'black',
      allowCustomColor: true,
      price: 0,
      description: 'Matte-black custom fastback featuring an exposed red V8 supercharger, side exhausts, and red sport interior.',
      stats: { speed: 92, accel: 95, handling: 86 },
      physics: {
        maxSpeed: 44,
        reverseSpeed: 15,
        accel: 30,
        brakeForce: 40,
        handbrakeDrag: 2.35,
        turnSpeed: 2.60,
        grip: 9.4,
        driftGrip: 3.2,
        halfWidth: 1.08,
        halfLength: 2.38
      }
    },
    {
      id: 'apex_hypercar',
      name: 'Apex GT Hypercar',
      category: 'Exotic Supercar',
      glb: 'models/Cars models/carss.glb',
      scale: 0.42,
      rotY: Math.PI, // Raw model front faces +Z
      wheelMode: 'combined',
      defaultColor: 'white',
      allowCustomColor: true,
      price: 0,
      description: 'Widebody pearl-white exotic track hypercar with sculpted aero splitter, side intakes, and ultra-low stance.',
      stats: { speed: 98, accel: 96, handling: 96 },
      physics: {
        maxSpeed: 48,
        reverseSpeed: 17,
        accel: 31,
        brakeForce: 45,
        handbrakeDrag: 2.5,
        turnSpeed: 2.85,
        grip: 10.4,
        driftGrip: 3.6,
        halfWidth: 1.12,
        halfLength: 2.30
      }
    }
  ];

  // All 8 Playable Game Modes on the City Grid
  var MISSIONS = [
    {
      id: 'free_drive',
      title: 'Free Drive',
      subtitle: 'Open City Roam',
      difficulty: 'Relaxed',
      description: 'Explore the city freely with any selected car, weave through live traffic, and collect respawning coins.',
      timeLimit: 0,
      rewardCoins: 0,
      spawn: { x: 0, z: -20, heading: 0 }
    },
    {
      id: 'police_chase',
      title: 'Highway Pursuit',
      subtitle: 'Intercept Suspect',
      difficulty: 'Hard',
      description: 'Pursue the fleeing street racer across city streets in your chosen car. Catch up close to intercept!',
      timeLimit: 85,
      rewardCoins: 95,
      spawn: { x: 0, z: 40, heading: 0 },
      suspectSpawn: { x: 0, z: -10, heading: 0 }
    },
    {
      id: 'delivery',
      title: 'Delivery Mission',
      subtitle: 'Express City Cargo',
      difficulty: 'Medium',
      description: 'Deliver priority packages to 4 commercial drop-off zones around the city before the deadline.',
      timeLimit: 95,
      rewardCoins: 80,
      spawn: { x: -120, z: 120, heading: -Math.PI / 2 },
      stops: [
        { x: -120, z: 0 },
        { x: 0, z: -120 },
        { x: 120, z: 0 },
        { x: 60, z: 60 }
      ]
    },
    {
      id: 'taxi_mission',
      title: 'Express Transfer',
      subtitle: 'Passenger Pickup & Drop',
      difficulty: 'Easy',
      description: 'Pick up 3 VIP passengers across downtown avenues and deliver each safely to their destination.',
      timeLimit: 100,
      rewardCoins: 75,
      spawn: { x: 0, z: 20, heading: 0 },
      fares: [
        { pickup: { x: 0, z: -70 }, dropoff: { x: 120, z: -120 } },
        { pickup: { x: 120, z: -30 }, dropoff: { x: -120, z: 0 } },
        { pickup: { x: -120, z: 75 }, dropoff: { x: 60, z: 60 } }
      ]
    },
    {
      id: 'racing',
      title: 'Racing Challenge',
      subtitle: 'City Circuit vs AI',
      difficulty: 'Hard',
      description: 'Battle 2 AI rivals around a 6-checkpoint downtown circuit and cross the finish first!',
      timeLimit: 90,
      rewardCoins: 110,
      spawn: { x: -120, z: 30, heading: 0 },
      checkpoints: [
        { x: -120, z: -120 },
        { x: 0, z: -120 },
        { x: 120, z: -120 },
        { x: 120, z: 0 },
        { x: 0, z: 0 },
        { x: -120, z: 0 }
      ]
    },
    {
      id: 'parking',
      title: 'Parking Challenge',
      subtitle: 'Precision Bay Park',
      difficulty: 'Medium',
      description: 'Park your vehicle cleanly inside the marked Parking Plaza bay while avoiding cones and barriers.',
      timeLimit: 80,
      rewardCoins: 70,
      maxCollisions: 5,
      spawn: { x: 0, z: 58, heading: -Math.PI / 2 },
      parkingBay: { x: 78, z: 62, width: 4.6, length: 7.8, heading: Math.PI / 2 }
    },
    {
      id: 'checkpoint',
      title: 'Checkpoint Challenge',
      subtitle: 'Timed City Run',
      difficulty: 'Medium',
      description: 'Reach all 8 glowing checkpoints in exact order across Downtown and Park Boulevard before time runs out.',
      timeLimit: 95,
      rewardCoins: 65,
      spawn: { x: 0, z: 10, heading: 0 },
      checkpoints: [
        { x: 0, z: -45 },
        { x: 0, z: -120 },
        { x: 75, z: -120 },
        { x: 120, z: -60 },
        { x: 120, z: 0 },
        { x: 40, z: 0 },
        { x: -75, z: 0 },
        { x: -120, z: -80 }
      ]
    },
    {
      id: 'coins',
      title: 'Coin Collection',
      subtitle: 'City Treasure Hunt',
      difficulty: 'Easy',
      description: 'Collect at least 15 golden coins scattered around the city avenues and plazas before the timer expires.',
      timeLimit: 95,
      targetCoins: 15,
      rewardCoins: 55,
      spawn: { x: -120, z: 0, heading: -Math.PI / 2 },
      coinSpots: [
        { x: -90, z: 0 }, { x: -55, z: 0 }, { x: -20, z: 0 },
        { x: 25, z: 0 }, { x: 65, z: 0 }, { x: 110, z: 0 },
        { x: 120, z: -40 }, { x: 120, z: -90 }, { x: 90, z: -120 },
        { x: 45, z: -120 }, { x: 0, z: -90 }, { x: 0, z: -45 },
        { x: -45, z: -120 }, { x: -95, z: -120 }, { x: -120, z: -70 },
        { x: 60, z: 45 }, { x: 60, z: 75 }, { x: 0, z: 70 },
        { x: -60, z: 120 }, { x: 60, z: 120 }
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

  var DEFAULT_SAVE = {
    coins: 120,
    unlockedCars: ALL_CAR_IDS.slice(),
    selectedCar: CARS[0].id,
    carColorPrefs: {}, // { [carId]: { mode: 'original' | 'custom', hex: '#...' } }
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
    return MISSIONS.find(function (m) { return m.id === id; }) || MISSIONS[0];
  }

  global.GameConfig = {
    PAINT_COLORS: PAINT_COLORS,
    ENV_ASSETS: ENV_ASSETS,
    CARS: CARS,
    MISSIONS: MISSIONS,
    StorageManager: StorageManager,
    detectAutoQuality: detectAutoQuality,
    getCarById: getCarById,
    getColorById: getColorById,
    getMissionById: getMissionById,
    parseHexNumber: parseHexNumber,
    formatHexCss: formatHexCss,
    resolveCarColorPref: resolveCarColorPref
  };
})(window);
