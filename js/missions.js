/**
 * City Mission Manager — All 8 Playable Game Modes
 * 1. Free Drive  2. Police Chase  3. Delivery Mission  4. Taxi Mission
 * 5. Racing Challenge (vs AI)  6. Parking Challenge  7. Checkpoint Challenge  8. Coin Collection
 */
(function (global) {
  'use strict';

  var ROAD_LINES = [-200, -120, 0, 120, 200];

  function MissionManager(scene) {
    this.scene = scene;
    this.missionGroup = new THREE.Group();
    this.scene.add(this.missionGroup);

    this.currentMission = null;
    this.active = false;
    this.elapsed = 0;
    this.timeLeft = 0;
    this.sessionCoins = 0;
    this.collisions = 0;
    this.score = 0;

    this.coins = [];
    this.checkpoints = [];
    this.checkpointIndex = 0;
    this.dynamicObstacles = [];
    this.parkingBayMesh = null;
    this.parkingBayOutlineMat = null;
    this.parkHoldTimer = 0;
    this.ambientRespawnQueue = [];

    // Special AI Mission State
    this.suspect = null;
    this.catchTimer = 0;
    this.racers = [];
    this.rivalsFinished = 0;
    this.deliveryStops = [];
    this.deliveryIdx = 0;
    this.deliveryMarker = null;
    this.taxiFares = [];
    this.taxiIdx = 0;
    this.taxiHasPassenger = false;
    this.taxiMarker = null;
  }

  MissionManager.prototype.clear = function () {
    while (this.missionGroup.children.length > 0) {
      var child = this.missionGroup.children[0];
      this.missionGroup.remove(child);
      if (global.disposeObject3D) global.disposeObject3D(child);
    }
    this.coins = [];
    this.checkpoints = [];
    this.checkpointIndex = 0;
    this.dynamicObstacles = [];
    this.parkingBayMesh = null;
    this.parkingBayOutlineMat = null;
    this.parkHoldTimer = 0;
    this.ambientRespawnQueue = [];
    this.suspect = null;
    this.catchTimer = 0;
    this.racers = [];
    this.rivalsFinished = 0;
    this.deliveryStops = [];
    this.deliveryIdx = 0;
    this.deliveryMarker = null;
    this.taxiFares = [];
    this.taxiIdx = 0;
    this.taxiHasPassenger = false;
    this.taxiMarker = null;
  };

  MissionManager.prototype.start = function (missionDef) {
    this.clear();
    this.currentMission = missionDef;
    this.active = true;
    this.elapsed = 0;
    this.timeLeft = missionDef.timeLimit || 0;
    this.sessionCoins = 0;
    this.collisions = 0;
    this.score = 0;
    this.parkHoldTimer = 0;

    var id = missionDef.id;
    if (id === 'free_drive') {
      this._setupFreeDrive();
    } else if (id === 'police_chase') {
      this._setupPoliceChase(missionDef);
    } else if (id === 'delivery') {
      this._setupDelivery(missionDef);
    } else if (id === 'taxi_mission') {
      this._setupTaxi(missionDef);
    } else if (id === 'racing') {
      this._setupRacing(missionDef);
    } else if (id === 'parking') {
      this._setupParking(missionDef.parkingBay);
    } else if (id === 'checkpoint') {
      this._setupCheckpoints(missionDef.checkpoints, missionDef.spawn);
    } else if (id === 'coins') {
      this._setupCoinCollection(missionDef.coinSpots);
    }
  };

  MissionManager.prototype._spawnCoin = function (x, z) {
    var group = new THREE.Group();
    group.position.set(x, 1.15, z);
    var coinMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.55,
      metalness: 0.85,
      roughness: 0.2
    });
    var disc = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.22, 16), coinMat);
    disc.rotation.x = Math.PI / 2;
    var ring = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.22, 18),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.42, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -1.05;
    group.add(disc, ring);
    this.missionGroup.add(group);

    this.coins.push({ x: x, z: z, mesh: group, disc: disc, collected: false, phase: Math.random() * Math.PI * 2 });
  };

  MissionManager.prototype._spawnCone = function (x, z) {
    var group = new THREE.Group();
    group.position.set(x, 0, z);
    var base = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.1, 0.65), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
    base.position.y = 0.05;
    var body = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.82, 10), new THREE.MeshStandardMaterial({ color: 0xf97316 }));
    body.position.y = 0.46;
    var stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.20, 0.22, 10), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
    stripe.position.y = 0.50;
    group.add(base, body, stripe);
    this.missionGroup.add(group);

    this.dynamicObstacles.push({
      type: 'cone', x: x, y: 0, z: z, vx: 0, vy: 0, vz: 0,
      radius: 0.44, knocked: false, countedHit: false, mesh: group
    });
  };

  MissionManager.prototype._spawnBarrier = function (x, z, w, d) {
    var tex = global.TextureFactory.createBarrierTexture();
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.set(Math.max(1, Math.round(Math.max(w, d) / 2.2)), 1);
    var mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 1.25, d), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 }));
    mesh.position.set(x, 0.625, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.missionGroup.add(mesh);

    this.dynamicObstacles.push({
      type: 'barrier',
      minX: x - w * 0.5, maxX: x + w * 0.5,
      minZ: z - d * 0.5, maxZ: z + d * 0.5,
      tag: 'barrier', mesh: mesh
    });
  };

  MissionManager.prototype._createZoneBeacon = function (x, z, radius, colorHex) {
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    var ring = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.65, radius, 28),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    var beam = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.65, radius * 0.82, 16, 18, 1, true),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.y = 8;
    g.add(ring, beam);
    this.missionGroup.add(g);
    return { group: g, ring: ring, beam: beam };
  };

  MissionManager.prototype._createGateMesh = function (x, z, radius, isFinish) {
    var group = new THREE.Group();
    group.position.set(x, 0, z);

    var ringMat = new THREE.MeshBasicMaterial({ color: isFinish ? 0x22c55e : 0x38bdf8, transparent: true, opacity: 0.78, side: THREE.DoubleSide });
    var groundRing = new THREE.Mesh(new THREE.RingGeometry(radius - 0.75, radius, 28), ringMat);
    groundRing.rotation.x = -Math.PI / 2;
    groundRing.position.y = 0.08;

    var beamMat = new THREE.MeshBasicMaterial({ color: isFinish ? 0x4ade80 : 0x38bdf8, transparent: true, opacity: 0.20, side: THREE.DoubleSide, depthWrite: false });
    var beam = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.75, radius * 0.85, 16, 18, 1, true), beamMat);
    beam.position.y = 8;

    var pillarMat = new THREE.MeshStandardMaterial({
      color: isFinish ? 0x16a34a : 0x0284c7,
      emissive: isFinish ? 0x22c55e : 0x0ea5e9,
      emissiveIntensity: 0.42
    });
    var pLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 5.8, 10), pillarMat);
    pLeft.position.set(-radius * 0.85, 2.9, 0);
    var pRight = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 5.8, 10), pillarMat);
    pRight.position.set(radius * 0.85, 2.9, 0);
    var crossbar = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.8, 0.6, 0.6), pillarMat);
    crossbar.position.set(0, 5.9, 0);

    group.add(groundRing, beam, pLeft, pRight, crossbar);
    this.missionGroup.add(group);
    return { group: group, ringMat: ringMat, beamMat: beamMat, beam: beam };
  };

  MissionManager.prototype._setupFreeDrive = function () {
    var spots = [
      [0, -60], [0, -120], [60, -120], [120, -60], [120, 0],
      [60, 0], [-60, 0], [-120, 0], [-120, -60], [-60, -120],
      [60, 45], [75, 75], [0, 75], [-60, 120], [60, 120],
      [-200, 0], [200, 0], [0, -200], [0, 200], [-160, 120]
    ];
    for (var i = 0; i < spots.length; i++) this._spawnCoin(spots[i][0], spots[i][1]);
  };

  MissionManager.prototype._setupPoliceChase = function (missionDef) {
    var redCar = global.GameConfig.getCarById('red_sports');
    var visual = global.CarFactory.createCarMesh(redCar, 0xdc2626, false);
    this.missionGroup.add(visual.root);

    // Flashing red/blue target ring under fleeing suspect
    var marker = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.2, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    marker.position.y = 0.1;
    visual.root.add(marker);

    this.suspect = {
      x: missionDef.suspectSpawn.x,
      z: missionDef.suspectSpawn.z,
      dirIdx: 0, // 0:N, 1:E, 2:S, 3:W
      heading: 0,
      speed: 24,
      lastCross: '',
      visual: visual
    };
    this.catchTimer = 0;
  };

  MissionManager.prototype._setupDelivery = function (missionDef) {
    this.deliveryStops = missionDef.stops;
    this.deliveryIdx = 0;
    var first = this.deliveryStops[0];
    this.deliveryMarker = this._createZoneBeacon(first.x, first.z, 6.0, 0xf59e0b);
  };

  MissionManager.prototype._setupTaxi = function (missionDef) {
    this.taxiFares = missionDef.fares;
    this.taxiIdx = 0;
    this.taxiHasPassenger = false;
    var first = this.taxiFares[0].pickup;
    this.taxiMarker = this._createZoneBeacon(first.x, first.z, 5.8, 0x38bdf8);
  };

  MissionManager.prototype._setupRacing = function (missionDef) {
    this._setupCheckpoints(missionDef.checkpoints, missionDef.spawn);
    var rivalSpecs = [
      { carId: 'white_stripe_sports', offsetX: -4.2, speed: 34.5 },
      { carId: 'red_sports', offsetX: 4.2, speed: 32.5 }
    ];
    for (var i = 0; i < rivalSpecs.length; i++) {
      var spec = rivalSpecs[i];
      var def = global.GameConfig.getCarById(spec.carId);
      var col = global.GameConfig.getColorById(def.defaultColor);
      var visual = global.CarFactory.createCarMesh(def, col.hex, true);
      this.missionGroup.add(visual.root);

      this.racers.push({
        x: missionDef.spawn.x + spec.offsetX,
        z: missionDef.spawn.z,
        heading: missionDef.spawn.heading,
        cpIdx: 0,
        speed: 0,
        maxSpeed: spec.speed,
        finished: false,
        visual: visual
      });
    }
    this.rivalsFinished = 0;
  };

  MissionManager.prototype._setupCheckpoints = function (points, spawn) {
    for (var i = 0; i < points.length; i++) {
      var pt = points[i];
      var prev = i === 0 ? (spawn || { x: 0, z: 0 }) : points[i - 1];
      var isLast = (i === points.length - 1);
      var visual = this._createGateMesh(pt.x, pt.z, 7.0, isLast);
      visual.group.rotation.y = Math.atan2(-(pt.x - prev.x), -(pt.z - prev.z));
      this.checkpoints.push({ x: pt.x, z: pt.z, radius: 7.4, visual: visual, passed: false });
    }
    this._refreshCheckpointVisuals();
  };

  MissionManager.prototype._refreshCheckpointVisuals = function () {
    for (var i = 0; i < this.checkpoints.length; i++) {
      var cp = this.checkpoints[i];
      if (i < this.checkpointIndex) {
        cp.visual.group.visible = false;
      } else if (i === this.checkpointIndex) {
        cp.visual.group.visible = true;
        var isLast = (i === this.checkpoints.length - 1);
        cp.visual.ringMat.color.setHex(isLast ? 0x22c55e : 0xfacc15);
        cp.visual.ringMat.opacity = 0.92;
        cp.visual.beamMat.color.setHex(isLast ? 0x4ade80 : 0xfacc15);
        cp.visual.beamMat.opacity = 0.25;
      } else if (i === this.checkpointIndex + 1) {
        cp.visual.group.visible = true;
        cp.visual.ringMat.color.setHex(0x38bdf8);
        cp.visual.ringMat.opacity = 0.35;
        cp.visual.beamMat.color.setHex(0x38bdf8);
        cp.visual.beamMat.opacity = 0.08;
      } else {
        cp.visual.group.visible = false;
      }
    }
  };

  MissionManager.prototype._setupParking = function (bay) {
    var group = new THREE.Group();
    group.position.set(bay.x, 0.06, bay.z);
    var floorMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.28, side: THREE.DoubleSide });
    var pad = new THREE.Mesh(new THREE.PlaneGeometry(bay.length, bay.width).rotateX(-Math.PI / 2), floorMat);
    var border = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(bay.length, 0.12, bay.width)),
      new THREE.LineBasicMaterial({ color: 0x38bdf8 })
    );
    border.position.y = 0.08;

    var postGeo = new THREE.CylinderGeometry(0.14, 0.14, 1.4, 8);
    var postMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.7 });
    var corners = [
      [-bay.length * 0.5, -bay.width * 0.5],
      [bay.length * 0.5, -bay.width * 0.5],
      [-bay.length * 0.5, bay.width * 0.5],
      [bay.length * 0.5, bay.width * 0.5]
    ];
    for (var i = 0; i < corners.length; i++) {
      var p = new THREE.Mesh(postGeo, postMat);
      p.position.set(corners[i][0], 0.7, corners[i][1]);
      group.add(p);
    }

    group.add(pad, border);
    this.missionGroup.add(group);
    this.parkingBayMesh = group;
    this.parkingBayOutlineMat = floorMat;

    this._spawnBarrier(38, 46, 2.2, 12);
    this._spawnBarrier(56, 74, 14, 2.2);
    this._spawnBarrier(78, 52, 10, 2.0);
    this._spawnBarrier(78, 72, 10, 2.0);

    var cones = [[26, 53], [26, 63], [46, 62], [58, 52], [68, 55], [68, 69], [86, 58], [86, 66]];
    for (var c = 0; c < cones.length; c++) this._spawnCone(cones[c][0], cones[c][1]);
    this._spawnCoin(26, 58);
    this._spawnCoin(52, 58);
  };

  MissionManager.prototype._setupCoinCollection = function (spots) {
    for (var i = 0; i < spots.length; i++) this._spawnCoin(spots[i].x, spots[i].z);
  };

  MissionManager.prototype.registerCollision = function () {
    if (!this.active) return 'hit';
    this.collisions += 1;
    if (this.currentMission && this.currentMission.maxCollisions) {
      if (this.collisions >= this.currentMission.maxCollisions) {
        this.active = false;
        return 'max_collisions';
      }
    }
    return 'hit';
  };

  MissionManager.prototype._updateSuspect = function (dt, carPhysics) {
    var s = this.suspect;
    var dirs = [
      { dx: 0, dz: -1, h: 0 },
      { dx: 1, dz: 0, h: -Math.PI / 2 },
      { dx: 0, dz: 1, h: Math.PI },
      { dx: -1, dz: 0, h: Math.PI / 2 }
    ];
    var d = dirs[s.dirIdx];

    // Check upcoming intersection for turning
    var posAlong = d.dx !== 0 ? s.x : s.z;
    var step = d.dx !== 0 ? d.dx : d.dz;
    for (var r = 0; r < ROAD_LINES.length; r++) {
      var val = ROAD_LINES[r];
      if (Math.abs(posAlong - val) < 3.5) {
        var key = (d.dx !== 0 ? val + '_' + Math.round(s.z / 40) : Math.round(s.x / 40) + '_' + val);
        if (s.lastCross !== key) {
          s.lastCross = key;
          var nextOut = (val + step * 40 < -202 || val + step * 40 > 202);
          if (nextOut || Math.random() < 0.45) {
            var cands = [(s.dirIdx + 1) % 4, (s.dirIdx + 3) % 4].filter(function (nd) {
              var nx = s.x + dirs[nd].dx * 50;
              var nz = s.z + dirs[nd].dz * 50;
              return nx >= -205 && nx <= 205 && nz >= -205 && nz <= 205;
            });
            if (cands.length > 0) {
              s.dirIdx = cands[Math.floor(Math.random() * cands.length)];
              d = dirs[s.dirIdx];
              if (d.dx !== 0) s.z = Math.round(s.z / 40) * 40;
              else s.x = Math.round(s.x / 40) * 40;
            }
          }
        }
      }
    }

    // Rubberband slightly so chase stays exciting
    var distToPlayer = Math.hypot(s.x - carPhysics.x, s.z - carPhysics.z);
    var targetSpd = distToPlayer > 90 ? 22 : (distToPlayer < 18 ? 29 : 26);
    s.speed += (targetSpd - s.speed) * Math.min(1, 3 * dt);
    s.x += d.dx * s.speed * dt;
    s.z += d.dz * s.speed * dt;

    var hDiff = Math.atan2(Math.sin(d.h - s.heading), Math.cos(d.h - s.heading));
    s.heading += hDiff * Math.min(1, 8 * dt);
    s.visual.root.position.set(s.x, 0, s.z);
    s.visual.root.rotation.y = s.heading;
    s.visual.updateVisuals(0, s.speed * dt, false, false, 0, 0);

    // Takedown check
    if (distToPlayer < 6.4) {
      this.catchTimer += dt;
      if (this.catchTimer >= 0.45 || (distToPlayer < 4.5 && Math.abs(carPhysics.forwardVel) > 10)) {
        this.score += 500;
        return true;
      }
    } else {
      this.catchTimer = Math.max(0, this.catchTimer - dt);
    }
    return false;
  };

  MissionManager.prototype._updateRacers = function (dt) {
    for (var i = 0; i < this.racers.length; i++) {
      var r = this.racers[i];
      if (r.finished) continue;
      var targetCp = this.checkpoints[r.cpIdx];
      if (!targetCp) continue;

      var dx = targetCp.x - r.x;
      var dz = targetCp.z - r.z;
      var dist = Math.hypot(dx, dz);
      var desiredH = Math.atan2(-dx, -dz);
      var diff = Math.atan2(Math.sin(desiredH - r.heading), Math.cos(desiredH - r.heading));
      r.heading += diff * Math.min(1, 4.5 * dt);

      var cornerSlow = Math.abs(diff) > 0.5 ? 0.65 : 1.0;
      var targetSpd = r.maxSpeed * cornerSlow;
      r.speed += (targetSpd - r.speed) * Math.min(1, 3.2 * dt);

      var fx = -Math.sin(r.heading);
      var fz = -Math.cos(r.heading);
      r.x += fx * r.speed * dt;
      r.z += fz * r.speed * dt;

      r.visual.root.position.set(r.x, 0, r.z);
      r.visual.root.rotation.y = r.heading;
      r.visual.updateVisuals(0, r.speed * dt, false, false, 0, 0);

      if (dist < 8.5) {
        r.cpIdx++;
        if (r.cpIdx >= this.checkpoints.length) {
          r.finished = true;
          this.rivalsFinished++;
        }
      }
    }
  };

  MissionManager.prototype.update = function (dt, carPhysics, onEvent) {
    if (!this.active || !this.currentMission) return null;

    this.elapsed += dt;
    if (this.currentMission.timeLimit > 0) {
      this.timeLeft = Math.max(0, this.currentMission.timeLimit - this.elapsed);
      if (this.timeLeft <= 0) {
        this.active = false;
        return { status: 'failed', reason: 'Time ran out!' };
      }
    }

    for (var i = 0; i < this.coins.length; i++) {
      var coin = this.coins[i];
      if (coin.collected) continue;
      coin.disc.rotation.z += dt * 3.0;
      coin.mesh.position.y = 1.15 + Math.sin(this.elapsed * 3.2 + coin.phase) * 0.18;

      var dx = carPhysics.x - coin.x;
      var dz = carPhysics.z - coin.z;
      if (dx * dx + dz * dz < 3.1 * 3.1) {
        coin.collected = true;
        coin.mesh.visible = false;
        this.sessionCoins += 1;
        this.score += 50;
        if (onEvent) onEvent('coin', { x: coin.x, z: coin.z, count: this.sessionCoins });

        if (this.currentMission.id === 'free_drive') {
          this.ambientRespawnQueue.push({ coin: coin, timer: 14 });
        } else if (this.currentMission.id === 'coins' && this.sessionCoins >= this.currentMission.targetCoins) {
          this.active = false;
          return { status: 'completed', reason: 'Collected all required coins!' };
        }
      }
    }

    for (var r = this.ambientRespawnQueue.length - 1; r >= 0; r--) {
      this.ambientRespawnQueue[r].timer -= dt;
      if (this.ambientRespawnQueue[r].timer <= 0) {
        var rc = this.ambientRespawnQueue[r].coin;
        rc.collected = false;
        rc.mesh.visible = true;
        this.ambientRespawnQueue.splice(r, 1);
      }
    }

    for (var k = 0; k < this.dynamicObstacles.length; k++) {
      var obs = this.dynamicObstacles[k];
      if (obs.type === 'cone' && obs.knocked) {
        obs.vy -= 18 * dt;
        obs.x += obs.vx * dt;
        obs.y += obs.vy * dt;
        obs.z += obs.vz * dt;
        if (obs.y <= 0.22) {
          obs.y = 0.22;
          obs.vy = 0;
          obs.vx *= Math.exp(-5 * dt);
          obs.vz *= Math.exp(-5 * dt);
        }
        obs.mesh.position.set(obs.x, obs.y, obs.z);
        obs.mesh.rotation.x = Math.min(Math.PI / 2, obs.mesh.rotation.x + dt * 7);
        obs.mesh.rotation.z += dt * 4;
      }
    }

    var mId = this.currentMission.id;

    if (mId === 'police_chase' && this.suspect) {
      if (this._updateSuspect(dt, carPhysics)) {
        this.active = false;
        return { status: 'completed', reason: 'Suspect intercepted and busted!' };
      }
    } else if (mId === 'delivery') {
      var stop = this.deliveryStops[this.deliveryIdx];
      if (stop && this.deliveryMarker) {
        this.deliveryMarker.beam.rotation.y += dt * 1.4;
        var ddx = carPhysics.x - stop.x;
        var ddz = carPhysics.z - stop.z;
        if (ddx * ddx + ddz * ddz < 6.4 * 6.4) {
          this.score += 180;
          this.deliveryIdx++;
          if (this.deliveryIdx >= this.deliveryStops.length) {
            this.active = false;
            return { status: 'completed', reason: 'All cargo packages delivered!' };
          } else {
            var nextStop = this.deliveryStops[this.deliveryIdx];
            this.deliveryMarker.group.position.set(nextStop.x, 0, nextStop.z);
            if (onEvent) onEvent('checkpoint', { index: this.deliveryIdx, total: this.deliveryStops.length, label: 'Package Delivered!' });
          }
        }
      }
    } else if (mId === 'taxi_mission') {
      var fare = this.taxiFares[this.taxiIdx];
      if (fare && this.taxiMarker) {
        this.taxiMarker.beam.rotation.y += dt * 1.4;
        var targetPt = this.taxiHasPassenger ? fare.dropoff : fare.pickup;
        var tdx = carPhysics.x - targetPt.x;
        var tdz = carPhysics.z - targetPt.z;
        if (tdx * tdx + tdz * tdz < 6.2 * 6.2) {
          if (!this.taxiHasPassenger) {
            this.taxiHasPassenger = true;
            this.taxiMarker.group.position.set(fare.dropoff.x, 0, fare.dropoff.z);
            this.taxiMarker.ring.material.color.setHex(0xfacc15);
            this.taxiMarker.beam.material.color.setHex(0xfacc15);
            if (onEvent) onEvent('checkpoint', { index: this.taxiIdx + 1, total: this.taxiFares.length, label: 'Passenger Boarded! Drive to Drop-off' });
          } else {
            this.score += 220;
            this.taxiIdx++;
            this.taxiHasPassenger = false;
            if (this.taxiIdx >= this.taxiFares.length) {
              this.active = false;
              return { status: 'completed', reason: 'All taxi passengers dropped off!' };
            } else {
              var nextPickup = this.taxiFares[this.taxiIdx].pickup;
              this.taxiMarker.group.position.set(nextPickup.x, 0, nextPickup.z);
              this.taxiMarker.ring.material.color.setHex(0x38bdf8);
              this.taxiMarker.beam.material.color.setHex(0x38bdf8);
              if (onEvent) onEvent('checkpoint', { index: this.taxiIdx, total: this.taxiFares.length, label: 'Fare Complete! Next Pickup' });
            }
          }
        }
      }
    } else if (mId === 'checkpoint' || mId === 'racing') {
      if (mId === 'racing') this._updateRacers(dt);
      var cp = this.checkpoints[this.checkpointIndex];
      if (cp) {
        cp.visual.beam.rotation.y += dt * 1.4;
        var cdx = carPhysics.x - cp.x;
        var cdz = carPhysics.z - cp.z;
        if (cdx * cdx + cdz * cdz < cp.radius * cp.radius) {
          cp.passed = true;
          this.score += 150;
          this.checkpointIndex += 1;
          if (this.checkpointIndex >= this.checkpoints.length) {
            this.active = false;
            if (mId === 'racing') {
              var place = this.rivalsFinished + 1;
              if (place === 1) this.score += 500;
              else if (place === 2) this.score += 250;
              return {
                status: 'completed',
                reason: place === 1 ? '1st Place Victory!' : ('Finished ' + (place === 2 ? '2nd' : '3rd') + ' Place!')
              };
            }
            return { status: 'completed', reason: 'All checkpoints cleared!' };
          } else {
            this._refreshCheckpointVisuals();
            if (onEvent) onEvent('checkpoint', { index: this.checkpointIndex, total: this.checkpoints.length });
          }
        }
      }
    } else if (mId === 'parking') {
      var bay = this.currentMission.parkingBay;
      var pdx = Math.abs(carPhysics.x - bay.x);
      var pdz = Math.abs(carPhysics.z - bay.z);
      var inside = pdx < 2.35 && pdz < 1.5;
      var aligned = Math.abs(Math.sin(carPhysics.heading)) > 0.85;
      var slow = Math.abs(carPhysics.forwardVel) < 1.7;

      if (inside && aligned && slow) {
        this.parkHoldTimer += dt;
        this.parkingBayOutlineMat.color.setHex(0x22c55e);
        this.parkingBayOutlineMat.opacity = 0.55 + Math.sin(this.elapsed * 12) * 0.15;
        if (this.parkHoldTimer >= 1.1) {
          this.active = false;
          this.score += 300;
          return { status: 'completed', reason: 'Cleanly parked inside the bay!' };
        }
      } else {
        this.parkHoldTimer = Math.max(0, this.parkHoldTimer - dt * 2.5);
        this.parkingBayOutlineMat.color.setHex(inside ? 0xfacc15 : 0x38bdf8);
        this.parkingBayOutlineMat.opacity = 0.32;
      }
    }

    return null;
  };

  MissionManager.prototype.getHudInfo = function (carPhysics) {
    if (!this.currentMission) return {};
    var mId = this.currentMission.id;
    var objectiveText = '';
    var target = null;
    var distanceToTarget = null;

    if (mId === 'free_drive') {
      objectiveText = 'Explore the city freely';
    } else if (mId === 'police_chase' && this.suspect) {
      objectiveText = 'Intercept Fleeing Suspect';
      target = this.suspect;
    } else if (mId === 'delivery') {
      objectiveText = 'Delivery ' + (this.deliveryIdx + 1) + ' / ' + this.deliveryStops.length;
      target = this.deliveryStops[this.deliveryIdx];
    } else if (mId === 'taxi_mission') {
      var fare = this.taxiFares[this.taxiIdx];
      objectiveText = (this.taxiHasPassenger ? 'Drop off Fare ' : 'Pick up Fare ') + (this.taxiIdx + 1) + ' / ' + this.taxiFares.length;
      target = fare ? (this.taxiHasPassenger ? fare.dropoff : fare.pickup) : null;
    } else if (mId === 'racing') {
      var pos = 1;
      for (var r = 0; r < this.racers.length; r++) {
        if (this.racers[r].finished || this.racers[r].cpIdx > this.checkpointIndex) pos++;
      }
      objectiveText = 'Pos ' + pos + '/3 • Gate ' + (this.checkpointIndex + 1) + '/' + this.checkpoints.length;
      target = this.checkpoints[this.checkpointIndex];
    } else if (mId === 'checkpoint') {
      objectiveText = 'Checkpoint ' + (this.checkpointIndex + 1) + ' / ' + this.checkpoints.length;
      target = this.checkpoints[this.checkpointIndex];
    } else if (mId === 'parking') {
      objectiveText = this.parkHoldTimer > 0.05
        ? 'Holding Park... ' + Math.min(100, Math.round((this.parkHoldTimer / 1.1) * 100)) + '%'
        : 'Park in Bay (Hits ' + this.collisions + '/' + this.currentMission.maxCollisions + ')';
      target = this.currentMission.parkingBay;
    } else if (mId === 'coins') {
      objectiveText = 'Coins ' + this.sessionCoins + ' / ' + this.currentMission.targetCoins;
    }

    if (target && carPhysics) {
      distanceToTarget = Math.round(Math.hypot(target.x - carPhysics.x, target.z - carPhysics.z));
    }

    return {
      objectiveText: objectiveText,
      target: target,
      distanceToTarget: distanceToTarget
    };
  };

  MissionManager.prototype.computeFinalResult = function (status) {
    var m = this.currentMission;
    var won = status === 'completed';
    var timeBonus = won && m.timeLimit > 0 ? Math.round(this.timeLeft * 12) : 0;
    var cleanBonus = won ? Math.max(0, 200 - this.collisions * 40) : 0;
    var totalScore = won ? (this.score + timeBonus + cleanBonus + 300) : this.score;
    var coinsEarned = won ? (m.rewardCoins + this.sessionCoins) : Math.floor(this.sessionCoins * 0.5);

    var stars = 0;
    if (won) {
      stars = 1;
      if (m.id === 'racing') {
        stars = this.rivalsFinished === 0 ? 3 : (this.rivalsFinished === 1 ? 2 : 1);
      } else if (m.timeLimit > 0) {
        if (this.timeLeft >= m.timeLimit * 0.25 && this.collisions <= 2) stars = 2;
        if (this.timeLeft >= m.timeLimit * 0.42 && this.collisions === 0) stars = 3;
      } else {
        stars = 3;
      }
    }

    return {
      won: won,
      timeTaken: this.elapsed,
      coinsCollected: coinsEarned,
      sessionCoins: this.sessionCoins,
      collisions: this.collisions,
      score: totalScore,
      stars: stars
    };
  };

  global.MissionManager = MissionManager;
})(window);
