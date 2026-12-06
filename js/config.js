/**
 * Game Configuration — 15 Kenney CC0 Low-Poly Vehicles, 8 City Game Modes & Settings
 */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'apex_drive_lowpoly_city_v4';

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

  // All 15 requested vehicles matching Kenney Car Kit (CC0 1.0) GLB models
  var CARS = [
    {
      id: 'blue_sports',
      name: 'Blue Sports Car',
      category: 'Sports Car',
      glb: 'models/cars/sports-car.glb',
      scale: 1.88,
      swatch: [6, 1],
      defaultColor: 'blue',
      factoryHex: 0x2563eb,
      allowCustomColor: true,
      price: 0,
      description: 'Sleek rear-wing low-poly sports coupe tuned for high-speed corners and agile drifting.',
      stats: { speed: 92, accel: 90, handling: 92 },
      physics: { maxSpeed: 43, reverseSpeed: 15, accel: 26, brakeForce: 38, handbrakeDrag: 2.3, turnSpeed: 2.85, grip: 8.6, driftGrip: 2.9, halfWidth: 0.98, halfLength: 2.05 }
    },
    {
      id: 'red_sports',
      name: 'Red Sports Car',
      category: 'Sports Car',
      glb: 'models/cars/sports-car.glb',
      scale: 1.88,
      swatch: [6, 1],
      defaultColor: 'red',
      factoryHex: null,
      allowCustomColor: true,
      price: 40,
      description: 'Classic crimson red track coupe with crisp throttle response and tight cornering grip.',
      stats: { speed: 93, accel: 91, handling: 91 },
      physics: { maxSpeed: 44, reverseSpeed: 15, accel: 27, brakeForce: 39, handbrakeDrag: 2.3, turnSpeed: 2.85, grip: 8.5, driftGrip: 2.9, halfWidth: 0.98, halfLength: 2.05 }
    },
    {
      id: 'white_stripe_sports',
      name: 'White Striped Sports Car',
      category: 'Track Edition',
      glb: 'models/cars/sports-car.glb',
      scale: 1.90,
      swatch: [6, 1],
      defaultColor: 'white',
      factoryHex: 0xf1f5f9,
      racingStripes: true,
      allowCustomColor: true,
      price: 150,
      description: 'Lightweight white racing-stripe edition engineered for Racing Challenges and top speeds.',
      stats: { speed: 97, accel: 95, handling: 93 },
      physics: { maxSpeed: 47, reverseSpeed: 16, accel: 29, brakeForce: 42, handbrakeDrag: 2.4, turnSpeed: 2.95, grip: 8.8, driftGrip: 2.8, halfWidth: 0.98, halfLength: 2.05 }
    },
    {
      id: 'police_car',
      name: 'Police Cruiser',
      category: 'Emergency / Interceptor',
      glb: 'models/cars/police-car.glb',
      scale: 1.90,
      swatch: null, // preserve authentic black & white livery + lightbar
      defaultColor: 'black',
      factoryHex: null,
      allowCustomColor: false,
      price: 50,
      description: 'Black-and-white city patrol interceptor equipped with roof lightbar and high-torque pursuit tuning.',
      stats: { speed: 91, accel: 89, handling: 88 },
      physics: { maxSpeed: 43, reverseSpeed: 15, accel: 26, brakeForce: 40, handbrakeDrag: 2.4, turnSpeed: 2.75, grip: 8.6, driftGrip: 3.0, halfWidth: 1.00, halfLength: 2.22 }
    },
    {
      id: 'taxi',
      name: 'Yellow City Taxi',
      category: 'Commercial Sedan',
      glb: 'models/cars/taxi.glb',
      scale: 1.88,
      swatch: [4, 1], // yellow taxi body only (windows/bumpers/roof sign untouched)
      defaultColor: 'yellow',
      factoryHex: null, // uses exact untouched GLB in Original Color mode
      allowCustomColor: true,
      price: 45,
      description: 'Iconic yellow city cab with roof sign and smooth urban suspension for Taxi Missions.',
      stats: { speed: 78, accel: 80, handling: 86 },
      physics: { maxSpeed: 37, reverseSpeed: 14, accel: 22, brakeForce: 35, handbrakeDrag: 2.2, turnSpeed: 2.70, grip: 8.2, driftGrip: 3.2, halfWidth: 0.98, halfLength: 2.15 }
    },
    {
      id: 'white_sedan',
      name: 'White Sedan',
      category: 'City Sedan',
      glb: 'models/cars/sedan.glb',
      scale: 1.88,
      swatch: [6, 1],
      defaultColor: 'white',
      factoryHex: 0xf1f5f9,
      allowCustomColor: true,
      price: 0,
      description: 'Clean white everyday 4-door city sedan with balanced acceleration and predictable steering.',
      stats: { speed: 77, accel: 78, handling: 84 },
      physics: { maxSpeed: 36, reverseSpeed: 14, accel: 21, brakeForce: 34, handbrakeDrag: 2.1, turnSpeed: 2.60, grip: 8.0, driftGrip: 3.1, halfWidth: 0.96, halfLength: 2.02 }
    },
    {
      id: 'black_sedan',
      name: 'Black Sedan',
      category: 'Executive Sedan',
      glb: 'models/cars/sedan.glb',
      scale: 1.88,
      swatch: [6, 1],
      defaultColor: 'black',
      factoryHex: 0x1e242b,
      allowCustomColor: true,
      price: 55,
      description: 'Sleek obsidian black sedan with refined highway cruising stability.',
      stats: { speed: 80, accel: 80, handling: 85 },
      physics: { maxSpeed: 38, reverseSpeed: 14, accel: 22, brakeForce: 35, handbrakeDrag: 2.1, turnSpeed: 2.65, grip: 8.2, driftGrip: 3.1, halfWidth: 0.96, halfLength: 2.02 }
    },
    {
      id: 'green_pickup',
      name: 'Green Pickup Truck',
      category: 'Utility Pickup',
      glb: 'models/cars/pickup.glb',
      scale: 1.92,
      swatch: [3, 1],
      defaultColor: 'green',
      factoryHex: null,
      allowCustomColor: true,
      price: 65,
      description: 'Rugged forest-green utility pickup with strong low-end torque and sturdy frame.',
      stats: { speed: 74, accel: 76, handling: 76 },
      physics: { maxSpeed: 35, reverseSpeed: 13, accel: 21, brakeForce: 32, handbrakeDrag: 2.0, turnSpeed: 2.30, grip: 7.4, driftGrip: 2.8, halfWidth: 1.02, halfLength: 2.25 }
    },
    {
      id: 'blue_pickup',
      name: 'Blue Pickup Truck',
      category: 'Sport Pickup',
      glb: 'models/cars/pickup.glb',
      scale: 1.92,
      swatch: [3, 1],
      defaultColor: 'blue',
      factoryHex: 0x2563eb,
      allowCustomColor: true,
      price: 75,
      description: 'Cobalt-blue workhorse pickup built for city hauling and confident cornering.',
      stats: { speed: 76, accel: 78, handling: 77 },
      physics: { maxSpeed: 36, reverseSpeed: 13, accel: 22, brakeForce: 33, handbrakeDrag: 2.0, turnSpeed: 2.35, grip: 7.5, driftGrip: 2.8, halfWidth: 1.02, halfLength: 2.25 }
    },
    {
      id: 'black_suv',
      name: 'Black SUV',
      category: 'Urban SUV',
      glb: 'models/cars/suv.glb',
      scale: 1.92,
      swatch: [4, 1],
      defaultColor: 'black',
      factoryHex: 0x1e242b,
      allowCustomColor: true,
      price: 90,
      description: 'Full-size obsidian black SUV offering high seating posture and smooth cruise control.',
      stats: { speed: 78, accel: 75, handling: 74 },
      physics: { maxSpeed: 37, reverseSpeed: 13, accel: 20, brakeForce: 32, handbrakeDrag: 2.0, turnSpeed: 2.20, grip: 7.5, driftGrip: 2.7, halfWidth: 1.04, halfLength: 2.18 }
    },
    {
      id: 'brown_suv',
      name: 'Brown SUV',
      category: 'Touring SUV',
      glb: 'models/cars/suv.glb',
      scale: 1.92,
      swatch: [4, 1],
      defaultColor: 'brown',
      factoryHex: 0x7c4a2d,
      allowCustomColor: true,
      price: 95,
      description: 'Chestnut-brown all-purpose SUV with comfortable suspension and steady road grip.',
      stats: { speed: 77, accel: 76, handling: 75 },
      physics: { maxSpeed: 37, reverseSpeed: 13, accel: 20, brakeForce: 32, handbrakeDrag: 2.0, turnSpeed: 2.22, grip: 7.6, driftGrip: 2.7, halfWidth: 1.04, halfLength: 2.18 }
    },
    {
      id: 'yellow_delivery',
      name: 'Yellow Delivery Truck',
      category: 'Cargo / Delivery',
      glb: 'models/cars/delivery-truck.glb',
      scale: 1.96,
      swatch: [3, 1],
      defaultColor: 'yellow',
      factoryHex: 0xf59e0b,
      allowCustomColor: true,
      price: 70,
      description: 'High-capacity yellow box delivery truck built for City Delivery Missions.',
      stats: { speed: 68, accel: 68, handling: 66 },
      physics: { maxSpeed: 32, reverseSpeed: 12, accel: 17, brakeForce: 29, handbrakeDrag: 1.8, turnSpeed: 1.95, grip: 6.8, driftGrip: 2.4, halfWidth: 1.08, halfLength: 2.48 }
    },
    {
      id: 'blue_bus',
      name: 'Blue City Bus',
      category: 'Public Transit',
      glb: 'models/cars/bus.glb',
      scale: 2.05,
      scaleZ: 1.28, // bus-length proportion
      swatch: [7, 1],
      defaultColor: 'blue',
      factoryHex: null,
      allowCustomColor: true,
      price: 110,
      description: 'Long-wheelbase blue city transit bus with wide turning radius and heavy momentum.',
      stats: { speed: 64, accel: 60, handling: 60 },
      physics: { maxSpeed: 30, reverseSpeed: 11, accel: 15, brakeForce: 27, handbrakeDrag: 1.7, turnSpeed: 1.75, grip: 6.6, driftGrip: 2.2, halfWidth: 1.08, halfLength: 2.65 }
    },
    {
      id: 'ambulance',
      name: 'White Ambulance',
      category: 'Emergency Medical',
      glb: 'models/cars/ambulance.glb',
      scale: 1.96,
      swatch: null, // preserve authentic white/red emergency markings
      defaultColor: 'white',
      factoryHex: null,
      allowCustomColor: false,
      price: 130,
      description: 'Emergency rescue ambulance with roof beacons and responsive heavy-chassis suspension.',
      stats: { speed: 76, accel: 74, handling: 72 },
      physics: { maxSpeed: 36, reverseSpeed: 13, accel: 20, brakeForce: 33, handbrakeDrag: 2.0, turnSpeed: 2.15, grip: 7.4, driftGrip: 2.7, halfWidth: 1.06, halfLength: 2.46 }
    },
    {
      id: 'fire_truck',
      name: 'Red Fire Truck',
      category: 'Heavy Emergency',
      glb: 'models/cars/fire-truck.glb',
      scale: 2.02,
      swatch: [6, 1], // red fire engine body only (equipment, lights, grille, tires untouched)
      defaultColor: 'red',
      factoryHex: null, // exact untouched GLB in Original Color mode
      allowCustomColor: true,
      price: 180,
      description: 'Heavy-duty red fire engine with massive road presence, long wheelbase, and high momentum.',
      stats: { speed: 70, accel: 66, handling: 62 },
      physics: { maxSpeed: 33, reverseSpeed: 12, accel: 17, brakeForce: 30, handbrakeDrag: 1.8, turnSpeed: 1.85, grip: 6.8, driftGrip: 2.4, halfWidth: 1.12, halfLength: 2.55 }
    }
  ];

  // All 8 Requested Game Modes on the Original City Grid
  var MISSIONS = [
    {
      id: 'free_drive',
      title: 'Free Drive',
      subtitle: 'Open City Roam',
      difficulty: 'Relaxed',
      description: 'Explore the city freely with any selected vehicle, weave through live traffic, and collect respawning coins.',
      timeLimit: 0,
      rewardCoins: 0,
      spawn: { x: 0, z: -20, heading: 0 }
    },
    {
      id: 'police_chase',
      title: 'Police Chase',
      subtitle: 'Intercept Suspect',
      difficulty: 'Hard',
      description: 'Drive the Police Cruiser and pursue the fleeing sports car across city streets. Catch up close to bust them!',
      timeLimit: 85,
      rewardCoins: 95,
      forcedCar: 'police_car',
      spawn: { x: 0, z: 40, heading: 0 },
      suspectSpawn: { x: 0, z: -10, heading: 0 }
    },
    {
      id: 'delivery',
      title: 'Delivery Mission',
      subtitle: 'Express City Cargo',
      difficulty: 'Medium',
      description: 'Pilot the Yellow Delivery Truck to 4 commercial drop-off zones around the city before the deadline.',
      timeLimit: 95,
      rewardCoins: 80,
      forcedCar: 'yellow_delivery',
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
      title: 'Taxi Mission',
      subtitle: 'Passenger Pickup & Drop',
      difficulty: 'Easy',
      description: 'Drive the Yellow City Taxi to pick up 3 passengers and deliver each safely to their marked destination.',
      timeLimit: 100,
      rewardCoins: 75,
      forcedCar: 'taxi',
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
      description: 'Battle 2 AI-controlled sports cars around a 6-checkpoint downtown circuit and cross the finish first!',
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
      description: 'Park your selected vehicle cleanly inside the marked Parking Plaza bay while avoiding cones and barriers.',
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
    unlockedCars: ['blue_sports', 'white_sedan'],
    selectedCar: 'blue_sports',
    carColorPrefs: {}, // { [carId]: { mode: 'original' | 'custom', hex: '#2563eb' } }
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
          merged.unlockedCars = Array.from(new Set(['blue_sports', 'white_sedan'].concat(parsed.unlockedCars)));
        }
        if (parsed.selectedCar && merged.unlockedCars.includes(parsed.selectedCar)) {
          merged.selectedCar = parsed.selectedCar;
        }
        if (parsed.carColorPrefs && typeof parsed.carColorPrefs === 'object') {
          Object.assign(merged.carColorPrefs, parsed.carColorPrefs);
        }
        if (parsed.carColors && typeof parsed.carColors === 'object') {
          Object.keys(parsed.carColors).forEach(function (cid) {
            if (!merged.carColorPrefs[cid]) {
              var legacyCol = getColorById(parsed.carColors[cid]);
              merged.carColorPrefs[cid] = { mode: 'custom', hex: legacyCol.css };
            }
          });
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
    if (typeof hexInput === 'number' && isFinite(hexInput)) return hexInput;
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
    if (!carDef.allowCustomColor || !carDef.swatch) {
      return { mode: 'original', hex: defaultCss, hexInt: null };
    }
    if (!pref || pref.mode !== 'custom') {
      return {
        mode: 'original',
        hex: carDef.factoryHex != null ? formatHexCss(carDef.factoryHex) : defaultCss,
        hexInt: carDef.factoryHex != null ? carDef.factoryHex : null
      };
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
