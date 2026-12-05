/**
 * Game Configuration, Car Catalog, Missions, and Persistent Storage
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'apex_drive_3d_save_v1';

  const PAINT_COLORS = [
    { id: 'crimson', name: 'Crimson Red', hex: 0xe63946, css: '#e63946' },
    { id: 'electric', name: 'Electric Blue', hex: 0x2563eb, css: '#2563eb' },
    { id: 'solar', name: 'Solar Yellow', hex: 0xf59e0b, css: '#f59e0b' },
    { id: 'emerald', name: 'Emerald Green', hex: 0x10b981, css: '#10b981' },
    { id: 'sunset', name: 'Sunset Orange', hex: 0xf97316, css: '#f97316' },
    { id: 'violet', name: 'Violet Pulse', hex: 0x8b5cf6, css: '#8b5cf6' },
    { id: 'pearl', name: 'Pearl White', hex: 0xf1f5f9, css: '#f1f5f9' },
    { id: 'obsidian', name: 'Obsidian Black', hex: 0x1e293b, css: '#1e293b' }
  ];

  const CARS = [
    {
      id: 'apex_gt',
      name: 'Apex GT',
      category: 'Sports Sedan',
      description: 'Sleek 4-door modern sports sedan with balanced power, crisp handling, and responsive cornering.',
      price: 0,
      defaultColor: 'crimson',
      stats: { speed: 82, accel: 80, handling: 84 },
      physics: {
        maxSpeed: 39,        // m/s (~140 km/h display scaled nicely)
        reverseSpeed: 14,
        accel: 22,
        brakeForce: 34,
        handbrakeDrag: 2.2,
        turnSpeed: 2.55,
        grip: 7.5,
        driftGrip: 2.8,
        mass: 1.0,
        halfWidth: 1.05,
        halfLength: 2.25
      },
      dimensions: { width: 2.05, height: 1.28, length: 4.45, wheelRadius: 0.36, wheelWidth: 0.26 }
    },
    {
      id: 'urban_hatch',
      name: 'Urban Hatch',
      category: 'Compact Rally',
      description: 'Agile city hatchback with tight turning radius. Ideal for Parking and Obstacle courses.',
      price: 60,
      defaultColor: 'electric',
      stats: { speed: 74, accel: 85, handling: 96 },
      physics: {
        maxSpeed: 35,
        reverseSpeed: 15,
        accel: 25,
        brakeForce: 38,
        handbrakeDrag: 2.6,
        turnSpeed: 3.15,
        grip: 9.2,
        driftGrip: 3.5,
        mass: 0.85,
        halfWidth: 0.96,
        halfLength: 1.95
      },
      dimensions: { width: 1.88, height: 1.40, length: 3.85, wheelRadius: 0.34, wheelWidth: 0.24 }
    },
    {
      id: 'titan_suv',
      name: 'Titan SUV',
      category: 'Heavy Cruiser',
      description: 'Sturdy all-terrain cruiser with high torque and commanding visibility.',
      price: 120,
      defaultColor: 'emerald',
      stats: { speed: 78, accel: 76, handling: 74 },
      physics: {
        maxSpeed: 37,
        reverseSpeed: 13,
        accel: 21,
        brakeForce: 32,
        handbrakeDrag: 2.0,
        turnSpeed: 2.25,
        grip: 7.0,
        driftGrip: 2.6,
        mass: 1.35,
        halfWidth: 1.15,
        halfLength: 2.40
      },
      dimensions: { width: 2.22, height: 1.72, length: 4.75, wheelRadius: 0.43, wheelWidth: 0.30 }
    },
    {
      id: 'hyperion_v12',
      name: 'Hyperion V12',
      category: 'Supercar',
      description: 'Track-bred mid-engine hypercar built for blistering top speeds and Time Trials.',
      price: 220,
      defaultColor: 'solar',
      stats: { speed: 98, accel: 94, handling: 88 },
      physics: {
        maxSpeed: 48,
        reverseSpeed: 16,
        accel: 28,
        brakeForce: 42,
        handbrakeDrag: 2.4,
        turnSpeed: 2.75,
        grip: 8.2,
        driftGrip: 2.5,
        mass: 0.95,
        halfWidth: 1.08,
        halfLength: 2.32
      },
      dimensions: { width: 2.12, height: 1.14, length: 4.60, wheelRadius: 0.37, wheelWidth: 0.28 }
    }
  ];

  const MISSIONS = [
    {
      id: 'free_drive',
      title: 'Free Drive',
      subtitle: 'Open City Exploration',
      difficulty: 'Relaxed',
      description: 'Roam the city freely, practice drifts, test camera angles, and collect respawning bonus coins.',
      timeLimit: 0, // unlimited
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
      spawn: { x: 0, z: 10, heading: 0 }, // facing -Z toward Downtown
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
      spawn: { x: 0, z: 58, heading: -Math.PI / 2 }, // on avenue x=0 facing +X toward Parking Plaza
      parkingBay: {
        x: 78,
        z: 62,
        width: 4.4,
        length: 7.4,
        heading: Math.PI / 2 // aligned East-West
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
      spawn: { x: -120, z: 0, heading: -Math.PI / 2 }, // facing +X down main boulevard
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
      spawn: { x: -120, z: 120, heading: -Math.PI / 2 }, // at West end of z=120 facing +X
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
      spawn: { x: -200, z: 110, heading: 0 }, // West Ring Road heading North (-Z)
      waypoints: [
        { x: -200, z: -120 },
        { x: -60, z: -200 },
        { x: 140, z: -200 },
        { x: 200, z: -40 }
      ],
      finishGate: { x: 200, z: 110, radius: 8 }
    }
  ];

  const DEFAULT_SAVE = {
    coins: 80, // enough to test unlocking Urban Hatch right away or save for bigger cars
    unlockedCars: ['apex_gt'],
    selectedCar: 'apex_gt',
    carColors: {
      apex_gt: 'crimson',
      urban_hatch: 'electric',
      titan_suv: 'emerald',
      hyperion_v12: 'solar'
    },
    bestScores: {},
    settings: {
      quality: 'high',       // 'low' | 'medium' | 'high'
      soundEnabled: true,
      volume: 0.65,
      controlMode: 'auto',   // 'auto' | 'touch' | 'keyboard'
      showMinimap: true
    }
  };

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  const StorageManager = {
    load: function () {
      try {
        const raw = global.localStorage.getItem(STORAGE_KEY);
        if (!raw) return clone(DEFAULT_SAVE);
        const parsed = JSON.parse(raw);
        const merged = clone(DEFAULT_SAVE);
        if (typeof parsed.coins === 'number') merged.coins = Math.max(0, Math.floor(parsed.coins));
        if (Array.isArray(parsed.unlockedCars) && parsed.unlockedCars.length > 0) {
          merged.unlockedCars = Array.from(new Set(['apex_gt'].concat(parsed.unlockedCars)));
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
      } catch (e) {
        // Ignore storage quota / privacy mode errors gracefully
      }
    },
    reset: function () {
      const fresh = clone(DEFAULT_SAVE);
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
    getCarById: getCarById,
    getColorById: getColorById,
    getMissionById: getMissionById
  };
})(window);
