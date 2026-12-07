/**
 * City Mission Manager — 6 Progressive Missions + Free Drive
 * 1. City Speed Challenge  2. Traffic Racer  3. Police Chase
 * 4. Parking Master        5. Delivery Challenge  6. Highway Speed Run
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

    // Suspect chase state
    this.suspect = null;
    this.catchTimer = 0;

    // Delivery state
    this.deliveryStops = [];
    this.deliveryIdx = 0;
    this.deliveryMarker = null;

    // Highway speed run state
    this.peakSpeedKmh = 0;
    this.targetSpeedReached = false;
    this.speedWarnCooldown = 0;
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
    this.deliveryStops = [];
    this.deliveryIdx = 0;
    this.deliveryMarker = null;
    this.peakSpeedKmh = 0;
    this.targetSpeedReached = false;
    this.speedWarnCooldown = 0;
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
    this.peakSpeedKmh = 0;
    this.targetSpeedReached = false;
    this.speedWarnCooldown = 0;

    var id = missionDef.id;
    if (id === 'free_drive') {
      this._setupFreeDrive();
    } else if (id === 'city_speed' || id === 'traffic_racer' || id === 'highway_speed_run') {
      this._setupCheckpoints(missionDef.checkpoints, missionDef.spawn);
    } else if (id === 'police_chase') {
      this._setupPoliceChase(missionDef);
    } else if (id === 'parking_master') {
      this._setupParking(missionDef.parkingBay);
    } else if (id === 'delivery_challenge') {
      this._setupDelivery(missionDef);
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
    this._setupCheckpoints(missionDef.checkpoints, missionDef.spawn);

    // Suspect drives the Lamborghini or BMW away along the pursuit corridor
    var suspectDef = global.GameConfig.getCarById('lamborghini');
    var visual = global.CarFactory.createCarMesh(suspectDef, null, false);
    this.missionGroup.add(visual.root);

    var marker = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.3, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.88, side: THREE.DoubleSide })
    );
    marker.position.y = 0.12;
    visual.root.add(marker);

    this.suspect = {
      x: missionDef.suspectSpawn.x,
      z: missionDef.suspectSpawn.z,
      heading: 0,
      speed: 24,
      wpIdx: 0,
      waypoints: [
        { x: 0, z: -120 },
        { x: 120, z: -120 },
        { x: 120, z: 0 },
        { x: 0, z: 0 },
        { x: -120, z: 0 },
        { x: -120, z: -120 }
      ],
      visual: visual,
      marker: marker
    };
    this.catchTimer = 0;
  };

  MissionManager.prototype._setupDelivery = function (missionDef) {
    this.deliveryStops = missionDef.stops;
    this.deliveryIdx = 0;
    var first = this.deliveryStops[0];
    this.deliveryMarker = this._createZoneBeacon(first.x, first.z, 6.2, 0xf59e0b);
  };

  MissionManager.prototype._setupCheckpoints = function (points, spawn) {
    for (var i = 0; i < points.length; i++) {
      var pt = points[i];
      var prev = i === 0 ? (spawn || { x: 0, z: 0 }) : points[i - 1];
      var isLast = (i === points.length - 1);
      var visual = this._createGateMesh(pt.x, pt.z, 7.2, isLast);
      visual.group.rotation.y = Math.atan2(-(pt.x - prev.x), -(pt.z - prev.z));
      this.checkpoints.push({ x: pt.x, z: pt.z, radius: 7.6, visual: visual, passed: false });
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
    if (!s) return false;

    var wp = s.waypoints[s.wpIdx % s.waypoints.length];
    var dx = wp.x - s.x;
    var dz = wp.z - s.z;
    var wpDist = Math.hypot(dx, dz);
    if (wpDist < 6.0) {
      s.wpIdx = (s.wpIdx + 1) % s.waypoints.length;
      wp = s.waypoints[s.wpIdx];
      dx = wp.x - s.x;
      dz = wp.z - s.z;
    }

    var desiredH = Math.atan2(-dx, -dz);
    var hDiff = Math.atan2(Math.sin(desiredH - s.heading), Math.cos(desiredH - s.heading));
    s.heading += hDiff * Math.min(1, 6.5 * dt);

    var distToPlayer = Math.hypot(s.x - carPhysics.x, s.z - carPhysics.z);
    // Keep pursuit engaging and catchable in the Police Car
    var targetSpd = distToPlayer > 75 ? 18 : (distToPlayer < 22 ? 27 : 23.5);
    if (Math.abs(hDiff) > 0.5) targetSpd *= 0.72;
    s.speed += (targetSpd - s.speed) * Math.min(1, 3.0 * dt);

    var fx = -Math.sin(s.heading);
    var fz = -Math.cos(s.heading);
    s.x += fx * s.speed * dt;
    s.z += fz * s.speed * dt;

    s.visual.root.position.set(s.x, 0, s.z);
    s.visual.root.rotation.y = s.heading;
    s.visual.updateVisuals(0, s.speed * dt, false, false, 0, 0);
    if (s.marker) {
      s.marker.material.opacity = 0.55 + Math.sin(this.elapsed * 10) * 0.35;
    }

    // Intercept condition: catch up within 6.4m (faster on direct ram)
    if (distToPlayer < 6.8) {
      this.catchTimer += dt;
      if (this.catchTimer >= 0.35 || (distToPlayer < 4.8 && Math.abs(carPhysics.forwardVel) > 8)) {
        this.score += 500;
        return true;
      }
    } else {
      this.catchTimer = Math.max(0, this.catchTimer - dt);
    }
    return false;
  };

  MissionManager.prototype.update = function (dt, carPhysics, onEvent) {
    if (!this.active || !this.currentMission) return null;

    this.elapsed += dt;
    if (this.speedWarnCooldown > 0) this.speedWarnCooldown -= dt;

    if (this.currentMission.timeLimit > 0) {
      this.timeLeft = Math.max(0, this.currentMission.timeLimit - this.elapsed);
      if (this.timeLeft <= 0) {
        this.active = false;
        return { status: 'failed', reason: 'Time ran out!' };
      }
    }

    // Update speed tracking for Highway Speed Run
    var currentKmh = Math.round(Math.abs(carPhysics.forwardVel) * 3.6);
    if (currentKmh > this.peakSpeedKmh) this.peakSpeedKmh = currentKmh;
    if (this.currentMission.targetSpeedKmh && this.peakSpeedKmh >= this.currentMission.targetSpeedKmh) {
      if (!this.targetSpeedReached) {
        this.targetSpeedReached = true;
        if (onEvent) onEvent('checkpoint', { label: 'Target Speed ' + this.currentMission.targetSpeedKmh + ' KM/H Reached!' });
      }
    }

    // Ambient Free Drive coins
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

    // Dynamic cones physics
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

    if (mId === 'police_chase') {
      // Advance pursuit checkpoints along the chase corridor
      var pCp = this.checkpoints[this.checkpointIndex];
      if (pCp) {
        pCp.visual.beam.rotation.y += dt * 1.4;
        var pcdx = carPhysics.x - pCp.x;
        var pcdz = carPhysics.z - pCp.z;
        if (pcdx * pcdx + pcdz * pcdz < pCp.radius * pCp.radius) {
          pCp.passed = true;
          this.score += 180;
          this.checkpointIndex += 1;
          this._refreshCheckpointVisuals();
          if (onEvent) onEvent('checkpoint', { index: this.checkpointIndex, total: this.checkpoints.length, label: 'Pursuit Checkpoint ' + this.checkpointIndex + '/' + this.checkpoints.length });
        }
      }
      if (this._updateSuspect(dt, carPhysics)) {
        this.active = false;
        return { status: 'completed', reason: 'Suspect vehicle intercepted in the Police Car!' };
      }
    } else if (mId === 'delivery_challenge') {
      var stop = this.deliveryStops[this.deliveryIdx];
      if (stop && this.deliveryMarker) {
        this.deliveryMarker.beam.rotation.y += dt * 1.4;
        var ddx = carPhysics.x - stop.x;
        var ddz = carPhysics.z - stop.z;
        if (ddx * ddx + ddz * ddz < 6.6 * 6.6) {
          this.score += 180;
          this.deliveryIdx++;
          if (this.deliveryIdx >= this.deliveryStops.length) {
            this.active = false;
            return { status: 'completed', reason: 'All 4 priority deliveries completed!' };
          } else {
            var nextStop = this.deliveryStops[this.deliveryIdx];
            this.deliveryMarker.group.position.set(nextStop.x, 0, nextStop.z);
            if (onEvent) onEvent('checkpoint', { index: this.deliveryIdx, total: this.deliveryStops.length, label: 'Delivery ' + this.deliveryIdx + ' / ' + this.deliveryStops.length + ' Complete!' });
          }
        }
      }
    } else if (mId === 'city_speed' || mId === 'traffic_racer' || mId === 'highway_speed_run') {
      var cp = this.checkpoints[this.checkpointIndex];
      if (cp) {
        cp.visual.beam.rotation.y += dt * 1.4;
        var cdx = carPhysics.x - cp.x;
        var cdz = carPhysics.z - cp.z;
        if (cdx * cdx + cdz * cdz < cp.radius * cp.radius) {
          var isFinal = (this.checkpointIndex === this.checkpoints.length - 1);
          if (mId === 'highway_speed_run' && isFinal && !this.targetSpeedReached) {
            if (this.speedWarnCooldown <= 0) {
              this.speedWarnCooldown = 2.0;
              if (onEvent) onEvent('warn', 'Reach ' + this.currentMission.targetSpeedKmh + ' KM/H before finishing!');
            }
          } else {
            cp.passed = true;
            this.score += 160;
            this.checkpointIndex += 1;
            if (this.checkpointIndex >= this.checkpoints.length) {
              this.active = false;
              var doneMsg = mId === 'traffic_racer'
                ? 'Crossed the finish line through city traffic!'
                : (mId === 'highway_speed_run'
                  ? ('Hit ' + this.peakSpeedKmh + ' KM/H and finished the Highway Speed Run!')
                  : 'All City Speed Challenge checkpoints cleared!');
              return { status: 'completed', reason: doneMsg };
            } else {
              this._refreshCheckpointVisuals();
              if (onEvent) onEvent('checkpoint', { index: this.checkpointIndex, total: this.checkpoints.length });
            }
          }
        }
      }
    } else if (mId === 'parking_master') {
      var bay = this.currentMission.parkingBay;
      var pdx = Math.abs(carPhysics.x - bay.x);
      var pdz = Math.abs(carPhysics.z - bay.z);
      var inside = pdx < 2.6 && pdz < 1.65;
      var aligned = Math.abs(Math.sin(carPhysics.heading)) > 0.80;
      var slow = Math.abs(carPhysics.forwardVel) < 1.85;

      if (inside && aligned && slow) {
        this.parkHoldTimer += dt;
        this.parkingBayOutlineMat.color.setHex(0x22c55e);
        this.parkingBayOutlineMat.opacity = 0.55 + Math.sin(this.elapsed * 12) * 0.15;
        if (this.parkHoldTimer >= 1.0) {
          this.active = false;
          this.score += 300;
          return { status: 'completed', reason: 'Vehicle cleanly parked inside the bay!' };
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
    var m = this.currentMission;
    var mId = m.id;
    var objectiveText = '';
    var target = null;
    var distanceToTarget = null;

    if (mId === 'free_drive') {
      objectiveText = 'Explore the city freely';
    } else if (mId === 'city_speed') {
      objectiveText = 'Checkpoint ' + (this.checkpointIndex + 1) + ' / ' + this.checkpoints.length;
      target = this.checkpoints[this.checkpointIndex];
    } else if (mId === 'traffic_racer') {
      objectiveText = 'Gate ' + (this.checkpointIndex + 1) + '/' + this.checkpoints.length + ' • Hits ' + this.collisions + '/' + m.maxCollisions;
      target = this.checkpoints[this.checkpointIndex];
    } else if (mId === 'police_chase') {
      var cpText = this.checkpointIndex < this.checkpoints.length
        ? ('CP ' + (this.checkpointIndex + 1) + '/' + this.checkpoints.length + ' • ')
        : '';
      objectiveText = cpText + 'Intercept Suspect';
      target = this.suspect;
    } else if (mId === 'parking_master') {
      objectiveText = this.parkHoldTimer > 0.05
        ? 'Holding Park... ' + Math.min(100, Math.round((this.parkHoldTimer / 1.0) * 100)) + '%'
        : 'Park in Bay (Hits ' + this.collisions + '/' + m.maxCollisions + ')';
      target = m.parkingBay;
    } else if (mId === 'delivery_challenge') {
      objectiveText = 'Delivery ' + (this.deliveryIdx + 1) + ' / ' + this.deliveryStops.length;
      target = this.deliveryStops[this.deliveryIdx];
    } else if (mId === 'highway_speed_run') {
      var spdStr = this.targetSpeedReached
        ? (m.targetSpeedKmh + '+ KM/H ✓')
        : ('Peak ' + this.peakSpeedKmh + '/' + m.targetSpeedKmh + ' KM/H');
      objectiveText = spdStr + ' • Gate ' + (this.checkpointIndex + 1) + '/' + this.checkpoints.length;
      target = this.checkpoints[this.checkpointIndex];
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

  MissionManager.prototype.computeFinalResult = function (status, rewardAlreadyClaimed) {
    var m = this.currentMission;
    var won = status === 'completed';
    var timeBonus = won && m.timeLimit > 0 ? Math.round(this.timeLeft * 12) : 0;
    var cleanBonus = won ? Math.max(0, 200 - this.collisions * 40) : 0;
    var totalScore = won ? (this.score + timeBonus + cleanBonus + 300) : this.score;

    // Award coins ONLY on successful completion, and NEVER twice for the same mission reward
    var coinsEarned = 0;
    if (won) {
      if (m.id === 'free_drive') {
        coinsEarned = this.sessionCoins;
      } else if (!rewardAlreadyClaimed) {
        coinsEarned = m.rewardCoins;
      }
    }

    var stars = 0;
    if (won) {
      stars = 1;
      if (m.timeLimit > 0) {
        if (this.timeLeft >= m.timeLimit * 0.22 && this.collisions <= 2) stars = 2;
        if (this.timeLeft >= m.timeLimit * 0.40 && this.collisions === 0) stars = 3;
      } else {
        stars = 3;
      }
    }

    return {
      won: won,
      rewardAlreadyClaimed: !!rewardAlreadyClaimed,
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
