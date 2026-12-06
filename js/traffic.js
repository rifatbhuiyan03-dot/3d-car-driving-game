/**
 * Computer-Controlled Traffic AI & Intersection Signal Controller
 * Manages multi-type ambient city traffic following right-hand lanes,
 * obeying synchronized traffic lights, avoiding collisions, and turning at intersections.
 */
(function (global) {
  'use strict';

  var ROAD_LINES = [-200, -120, 0, 120, 200];
  var LANE_OFFSET = 3.6;

  // 4 cardinal directions: 0: North (-Z), 1: East (+X), 2: South (+Z), 3: West (-X)
  var DIRS = [
    { dx: 0, dz: -1, heading: 0, axis: 'NS', laneX: LANE_OFFSET, laneZ: 0 },
    { dx: 1, dz: 0, heading: -Math.PI / 2, axis: 'EW', laneX: 0, laneZ: LANE_OFFSET },
    { dx: 0, dz: 1, heading: Math.PI, axis: 'NS', laneX: -LANE_OFFSET, laneZ: 0 },
    { dx: -1, dz: 0, heading: Math.PI / 2, axis: 'EW', laneX: 0, laneZ: -LANE_OFFSET }
  ];

  function TrafficManager(scene, world) {
    this.scene = scene;
    this.world = world;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.vehicles = [];
    this.signalTimer = 0;
    this.phase = 'NS_GREEN';
  }

  TrafficManager.prototype.clear = function () {
    for (var i = 0; i < this.vehicles.length; i++) {
      this.group.remove(this.vehicles[i].visual.root);
    }
    this.vehicles.length = 0;
  };

  TrafficManager.prototype.spawnTraffic = function (count) {
    this.clear();
    var trafficPool = [
      'white_sedan', 'black_sedan', 'taxi', 'green_pickup', 'blue_pickup',
      'black_suv', 'brown_suv', 'blue_bus', 'yellow_delivery', 'blue_sports', 'police_car'
    ];

    var spawns = [
      { ix: 1, iz: 2, dir: 0 },
      { ix: 2, iz: 1, dir: 1 },
      { ix: 3, iz: 2, dir: 2 },
      { ix: 2, iz: 3, dir: 3 },
      { ix: 0, iz: 2, dir: 0 },
      { ix: 4, iz: 1, dir: 2 },
      { ix: 1, iz: 0, dir: 1 },
      { ix: 3, iz: 4, dir: 3 },
      { ix: 1, iz: 3, dir: 1 },
      { ix: 3, iz: 1, dir: 3 },
      { ix: 0, iz: 4, dir: 0 },
      { ix: 4, iz: 0, dir: 2 }
    ];

    var total = Math.min(count || 10, spawns.length);
    for (var i = 0; i < total; i++) {
      var sp = spawns[i];
      var carId = trafficPool[i % trafficPool.length];
      var carDef = global.GameConfig.getCarById(carId);
      var colorDef = global.GameConfig.getColorById(carDef.defaultColor);
      var visual = global.CarFactory.createCarMesh(carDef, colorDef.hex, true);
      this.group.add(visual.root);

      var d = DIRS[sp.dir];
      var baseX = ROAD_LINES[sp.ix] + d.laneX + d.dx * 28;
      var baseZ = ROAD_LINES[sp.iz] + d.laneZ + d.dz * 28;

      this.vehicles.push({
        carDef: carDef,
        visual: visual,
        x: baseX,
        z: baseZ,
        dir: sp.dir,
        heading: d.heading,
        speed: 0,
        maxSpeed: 10 + (i % 4) * 2.2,
        lastCrossKey: '',
        bumpTimer: 0,
        halfLen: carDef.physics.halfLength,
        halfWid: carDef.physics.halfWidth
      });
    }
  };

  TrafficManager.prototype._updateSignals = function (dt) {
    this.signalTimer += dt;
    var cycle = this.signalTimer % 19.0; // 8s NS_GREEN, 1.5s NS_AMBER, 8s EW_GREEN, 1.5s EW_AMBER
    var nextPhase = 'NS_GREEN';
    if (cycle < 8.0) nextPhase = 'NS_GREEN';
    else if (cycle < 9.5) nextPhase = 'NS_AMBER';
    else if (cycle < 17.5) nextPhase = 'EW_GREEN';
    else nextPhase = 'EW_AMBER';

    if (nextPhase !== this.phase) {
      this.phase = nextPhase;
      if (this.world && this.world.updateTrafficSignals) {
        this.world.updateTrafficSignals(this.phase);
      }
    }
  };

  TrafficManager.prototype.update = function (dt, playerPhysics) {
    this._updateSignals(dt);

    for (var i = 0; i < this.vehicles.length; i++) {
      var v = this.vehicles[i];
      if (v.bumpTimer > 0) {
        v.bumpTimer -= dt;
      }

      var d = DIRS[v.dir];
      var targetSpeed = v.maxSpeed;

      // 1) Check nearest upcoming intersection along travel axis
      var nextRoadVal = null;
      var distToInter = Infinity;
      var posAlong = d.dx !== 0 ? v.x : v.z;
      var stepDir = d.dx !== 0 ? d.dx : d.dz;

      for (var r = 0; r < ROAD_LINES.length; r++) {
        var delta = (ROAD_LINES[r] - posAlong) * stepDir;
        if (delta > -4 && delta < distToInter) {
          distToInter = delta;
          nextRoadVal = ROAD_LINES[r];
        }
      }

      // Stop smoothly for Amber/Red lights between 10m and 22m before intersection center
      var isGreen = (d.axis === 'NS' && this.phase === 'NS_GREEN') || (d.axis === 'EW' && this.phase === 'EW_GREEN');
      if (!isGreen && distToInter > 10.5 && distToInter < 23.0) {
        targetSpeed = 0;
      }

      // 2) Collision avoidance: check player and other traffic vehicles ahead in corridor
      if (playerPhysics) {
        var pdx = playerPhysics.x - v.x;
        var pdz = playerPhysics.z - v.z;
        var pFwd = pdx * d.dx + pdz * d.dz;
        var pLat = Math.abs(pdx * (-d.dz) + pdz * d.dx);
        if (pFwd > 0 && pFwd < 14.5 && pLat < 3.0) {
          targetSpeed = 0;
        }
      }

      for (var j = 0; j < this.vehicles.length; j++) {
        if (i === j) continue;
        var other = this.vehicles[j];
        var odx = other.x - v.x;
        var odz = other.z - v.z;
        var oFwd = odx * d.dx + odz * d.dz;
        var oLat = Math.abs(odx * (-d.dz) + odz * d.dx);
        if (oFwd > 0 && oFwd < 13.5 && oLat < 2.8) {
          targetSpeed = Math.min(targetSpeed, Math.max(0, (oFwd - 6.5) * 2.0));
        }
      }

      if (v.bumpTimer > 0) targetSpeed = 0;

      // Smooth speed integration
      var accelRate = targetSpeed > v.speed ? 6.5 : 14.0;
      v.speed += (targetSpeed - v.speed) * Math.min(1, accelRate * dt);
      if (v.speed < 0.05 && targetSpeed === 0) v.speed = 0;

      v.x += d.dx * v.speed * dt;
      v.z += d.dz * v.speed * dt;

      // 3) Intersection turning / perimeter boundary keep-in
      if (nextRoadVal !== null && Math.abs(distToInter) < 2.6) {
        var crossKey = (d.dx !== 0 ? nextRoadVal + '_' + Math.round(v.z / 40) : Math.round(v.x / 40) + '_' + nextRoadVal);
        if (v.lastCrossKey !== crossKey) {
          v.lastCrossKey = crossKey;
          // Check if heading off outer ring (-200..200) -> force turn!
          var nextPos = nextRoadVal + stepDir * 40;
          var mustTurn = (nextPos < -205 || nextPos > 205);
          if (mustTurn || Math.random() < 0.35) {
            var turnChoices = [(v.dir + 1) % 4, (v.dir + 3) % 4];
            var validChoices = turnChoices.filter(function (nd) {
              var ndObj = DIRS[nd];
              var nx = v.x + ndObj.dx * 40;
              var nz = v.z + ndObj.dz * 40;
              return nx >= -210 && nx <= 210 && nz >= -210 && nz <= 210;
            });
            if (validChoices.length > 0) {
              v.dir = validChoices[Math.floor(Math.random() * validChoices.length)];
              var newD = DIRS[v.dir];
              // Snap neatly onto the nearest road lane coordinate
              if (newD.dx !== 0) {
                var snapZ = Math.round(v.z / 40) * 40;
                // Find closest roadLine for Z
                var bestZ = ROAD_LINES[0];
                for (var rz = 1; rz < ROAD_LINES.length; rz++) {
                  if (Math.abs(v.z - ROAD_LINES[rz]) < Math.abs(v.z - bestZ)) bestZ = ROAD_LINES[rz];
                }
                v.z = bestZ + newD.laneZ;
              } else {
                var bestX = ROAD_LINES[0];
                for (var rx = 1; rx < ROAD_LINES.length; rx++) {
                  if (Math.abs(v.x - ROAD_LINES[rx]) < Math.abs(v.x - bestX)) bestX = ROAD_LINES[rx];
                }
                v.x = bestX + newD.laneX;
              }
            }
          }
        }
      }

      // Smooth visual heading rotation & wheel spin
      var targetH = DIRS[v.dir].heading;
      var hDiff = Math.atan2(Math.sin(targetH - v.heading), Math.cos(targetH - v.heading));
      v.heading += hDiff * Math.min(1, 8 * dt);

      v.visual.root.position.set(v.x, 0, v.z);
      v.visual.root.rotation.y = v.heading;
      v.visual.updateVisuals(0, v.speed * dt, v.speed < 0.5 && targetSpeed === 0, false, 0, 0);
    }
  };

  TrafficManager.prototype.getDynamicObstaclesForPhysics = function () {
    // Returns lightweight AABB/circle representation for player-vs-traffic collisions
    return this.vehicles;
  };

  global.TrafficManager = TrafficManager;
})(window);
