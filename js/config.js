/**
 * Game Configuration — Uses ONLY Provided 3D Model(s) from models/Cars models/
 */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'apex_drive_bmw_city_v5';

  // Only vehicle model(s) present in C:\Users\rifat\OneDrive\Desktop\Car game\models\Cars models\
  var CARS = [
    {
      id: 'bmw_m3_gtr',
      name: 'BMW E46 M3 GTR',
      category: 'Track Coupe',
      glb: 'models/Cars models/BMW.glb',
      scale: 1.0,
      price: 0,
      description: 'Authentic BMW E46 M3 GTR widebody coupe loaded directly from models/Cars models/BMW.glb with original factory materials, decals, glass, and gold-lip wheels preserved.',
      stats: { speed: 96, accel: 94, handling: 93 },
      physics: {
        maxSpeed: 46,
        reverseSpeed: 16,
        accel: 28,
        brakeForce: 40,
        handbrakeDrag: 2.35,
        turnSpeed: 2.85,
        grip: 8.6,
        driftGrip: 2.9,
        halfWidth: 1.06,
        halfLength: 2.35
      }
    }
  ];

  // All 8 Playable Game Modes on the Original City Grid
  var MISSIONS = [
    {
      id: 'free_drive',
      title: 'Free Drive',
      subtitle: 'Open City Roam',
      difficulty: 'Relaxed',
      description: 'Explore the city freely with your BMW M3 GTR, weave through live traffic, and collect respawning coins.',
      timeLimit: 0,
      rewardCoins: 0,
      spawn: { x: 0, z: -20, heading: 0 }
    },
    {
      id: 'police_chase',
      title: 'Highway Pursuit',
      subtitle: 'Intercept Suspect',
      difficulty: 'Hard',
      description: 'Pursue the fleeing street racer across city streets in your BMW M3 GTR. Catch up close to intercept!',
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

  var DEFAULT_SAVE = {
    coins: 120,
    unlockedCars: [CARS[0].id],
    selectedCar: CARS[0].id,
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
        var validIds = CARS.map(function (c) { return c.id; });
        if (typeof parsed.coins === 'number') merged.coins = Math.max(0, Math.floor(parsed.coins));
        if (Array.isArray(parsed.unlockedCars)) {
          var filtered = parsed.unlockedCars.filter(function (id) { return validIds.indexOf(id) !== -1; });
          merged.unlockedCars = Array.from(new Set([CARS[0].id].concat(filtered)));
        }
        if (parsed.selectedCar && merged.unlockedCars.indexOf(parsed.selectedCar) !== -1) {
          merged.selectedCar = parsed.selectedCar;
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

  function getMissionById(id) {
    return MISSIONS.find(function (m) { return m.id === id; }) || MISSIONS[0];
  }

  global.GameConfig = {
    CARS: CARS,
    MISSIONS: MISSIONS,
    StorageManager: StorageManager,
    detectAutoQuality: detectAutoQuality,
    getCarById: getCarById,
    getMissionById: getMissionById
  };
})(window);
