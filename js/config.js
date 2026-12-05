/**
 * Game Configuration — Restored City Map Missions, BMW M4 Fleet & Auto-Quality Settings
 */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'apex_drive_city_save_v3';

  var PAINT_COLORS = [
    { id: 'brg', name: 'British Racing Green', hex: 0x0b4f35, css: '#0b4f35' },
    { id: 'isle_green', name: 'Isle of Man Green', hex: 0x116b4b, css: '#116b4b' },
    { id: 'crimson', name: 'Toronto Red', hex: 0xc81d25, css: '#c81d25' },
    { id: 'electric', name: 'Portimao Blue', hex: 0x1d4ed8, css: '#1d4ed8' },
    { id: 'solar', name: 'Sao Paulo Yellow', hex: 0xd97706, css: '#d97706' },
    { id: 'violet', name: 'Twilight Purple', hex: 0x6d28d9, css: '#6d28d9' },
    { id: 'pearl', name: 'Alpine White', hex: 0xf1f5f9, css: '#f1f5f9' },
    { id: 'obsidian', name: 'Sapphire Black', hex: 0x181b20, css: '#181b20' }
  ];

  var CARS = [
    {
      id: 'bmw_m4',
      name: 'BMW M4 Competition',
      category: 'M Performance Sports Sedan',
      description: '4-door M Competition sports sedan in metallic British Racing Green with twin-kidney grille, carbon roof & forged M wheels.',
      price: 0,
      defaultColor: 'brg',
      stats: { speed: 90, accel: 88, handling: 91 },
      physics: {
        maxSpeed: 42,
        reverseSpeed: 15,
        accel: 24,
        brakeForce: 37,
        handbrakeDrag: 2.3,
        turnSpeed: 2.65,
        grip: 8.2,
        driftGrip: 2.9,
        mass: 1.0,
        halfWidth: 1.04,
        halfLength: 2.32
      },
      dimensions: { width: 2.04, height: 1.38, length: 4.68, wheelRadius: 0.36, wheelWidth: 0.27 }
    },
    {
      id: 'urban_hatch',
      name: 'Urban RS Hatch',
      category: 'Compact Rally',
      description: 'Agile city hatchback with tight turning radius. Ideal for Parking and Obstacle courses.',
      price: 60,
      defaultColor: 'electric',
      stats: { speed: 76, accel: 86, handling: 96 },
      physics: {
        maxSpeed: 36,
        reverseSpeed: 15,
        accel: 25,
        brakeForce: 38,
        handbrakeDrag: 2.6,
        turnSpeed: 3.15,
        grip: 9.2,
        driftGrip: 3.5,
        mass: 0.86,
        halfWidth: 0.96,
        halfLength: 1.98
      },
      dimensions: { width: 1.90, height: 1.42, length: 3.98, wheelRadius: 0.34, wheelWidth: 0.25 }
    },
    {
      id: 'titan_suv',
      name: 'Titan X5 SUV',
      category: 'Heavy Cruiser',
      description: 'Sturdy luxury city SUV with commanding visibility and balanced torque.',
      price: 120,
      defaultColor: 'obsidian',
      stats: { speed: 79, accel: 78, handling: 75 },
      physics: {
        maxSpeed: 38,
        reverseSpeed: 13,
        accel: 22,
        brakeForce: 33,
        handbrakeDrag: 2.0,
        turnSpeed: 2.30,
        grip: 7.4,
        driftGrip: 2.7,
        mass: 1.32,
        halfWidth: 1.12,
        halfLength: 2.40
      },
      dimensions: { width: 2.18, height: 1.70, length: 4.76, wheelRadius: 0.42, wheelWidth: 0.30 }
    },
    {
      id: 'hyperion_v12',
      name: 'Hyperion GT-R',
      category: 'Track Supercar',
      description: 'Aero-sculpted carbon wing track coupe built for blistering top speeds and Time Trials.',
      price: 220,
      defaultColor: 'crimson',
      stats: { speed: 98, accel: 95, handling: 89 },
      physics: {
        maxSpeed: 48,
        reverseSpeed: 16,
        accel: 29,
        brakeForce: 43,
        handbrakeDrag: 2.5,
        turnSpeed: 2.80,
        grip: 8.5,
        driftGrip: 2.6,
        mass: 0.95,
        halfWidth: 1.06,
        halfLength: 2.34
      },
      dimensions: { width: 2.10, height: 1.18, length: 4.64, wheelRadius: 0.37, wheelWidth: 0.28 }
    }
  ];

  // Restored Exact Original 6 City Missions & Coordinates
  var MISSIONS = [
    {
      id: 'free_drive',
      title: 'Free Drive',
      subtitle: 'Open City Exploration',
      difficulty: 'Relaxed',
      description: 'Roam the city freely, practice drifts, test camera angles, and collect respawning bonus coins.',
      timeLimit: 0,
      rewardCoins: 0,
      spawn: { x: 0, z: -20, heading: 0 }
    },
    {
      id: 'checkpoint',
      title: 'Checkpoint Challenge',
      subtitle: 'Sequential City Run',
      difficulty: 'Medium',
      description: 'Pass through all 8 glowing checkpoints in exact order across Downtown and Park Boulevard before time runs out.',
      timeLimit: 95,
      rewardCoins: 60,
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
      id: 'parking',
      title: 'Parking Challenge',
      subtitle: 'Precision Bay Park',
      difficulty: 'Medium',
      description: 'Navigate into the Parking Plaza, avoid cones and barriers, and park cleanly inside the glowing bay.',
      timeLimit: 80,
      rewardCoins: 70,
      maxCollisions: 5,
      spawn: { x: 0, z: 58, heading: -Math.PI / 2 },
      parkingBay: {
        x: 78,
        z: 62,
        width: 4.4,
        length: 7.4,
        heading: Math.PI / 2
      }
    },
    {
      id: 'coins',
      title: 'Coin Collection',
      subtitle: 'City Treasure Hunt',
      difficulty: 'Easy',
      description: 'Collect at least 15 golden coins scattered through the city avenues and plazas before the clock hits zero.',
      timeLimit: 95,
      targetCoins: 15,
      rewardCoins: 50,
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
    },
    {
      id: 'obstacle',
      title: 'Obstacle Challenge',
      subtitle: 'Proving Ground Slalom',
      difficulty: 'Hard',
      description: 'Thread through barriers and traffic cone chicanes on the Southern Proving Course. Max 5 collisions allowed!',
      timeLimit: 80,
      maxCollisions: 5,
      rewardCoins: 85,
      spawn: { x: -120, z: 120, heading: -Math.PI / 2 },
      finishGate: { x: 120, z: 120, radius: 7 }
    },
    {
      id: 'time_trial',
      title: 'Time Trial',
      subtitle: 'Grand City Sprint',
      difficulty: 'Hard',
      description: 'Floor it across the city perimeter loop to reach the Finish Arch before the timer expires.',
      timeLimit: 62,
      rewardCoins: 100,
      spawn: { x: -200, z: 110, heading: 0 },
      waypoints: [
        { x: -200, z: -120 },
        { x: -60, z: -200 },
        { x: 140, z: -200 },
        { x: 200, z: -40 }
      ],
      finishGate: { x: 200, z: 110, radius: 8 }
    }
  ];

  function detectAutoQuality() {
    var isMobile = ('ontouchstart' in global) || (navigator.maxTouchPoints > 0) || global.innerWidth <= 900;
    var cores = navigator.hardwareConcurrency || 4;
    if (isMobile && cores <= 4) return 'low';
    if (isMobile || cores <= 4) return 'medium';
    return 'high';
  }

  var DEFAULT_SAVE = {
    coins: 80,
    unlockedCars: ['bmw_m4'],
    selectedCar: 'bmw_m4',
    carColors: {
      bmw_m4: 'brg',
      urban_hatch: 'electric',
      titan_suv: 'obsidian',
      hyperion_v12: 'crimson'
    },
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
        if (Array.isArray(parsed.unlockedCars) && parsed.unlockedCars.length > 0) {
          merged.unlockedCars = Array.from(new Set(['bmw_m4'].concat(parsed.unlockedCars)));
        }
        if (parsed.selectedCar && merged.unlockedCars.includes(parsed.selectedCar)) {
          merged.selectedCar = parsed.selectedCar;
        }
        if (parsed.carColors && typeof parsed.carColors === 'object') {
          Object.assign(merged.carColors, parsed.carColors);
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

  function getMissionById(id) {
    return MISSIONS.find(function (m) { return m.id === id; }) || MISSIONS[0];
  }

  global.GameConfig = {
    PAINT_COLORS: PAINT_COLORS,
    CARS: CARS,
    MISSIONS: MISSIONS,
    StorageManager: StorageManager,
    detectAutoQuality: detectAutoQuality,
    getCarById: getCarById,
    getColorById: getColorById,
    getMissionById: getMissionById
  };
})(window);
