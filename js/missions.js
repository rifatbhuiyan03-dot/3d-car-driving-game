/**
 * Mission & Objective Manager
 * Handles all 6 driving modes, 3D markers (checkpoints, coins, parking bay, obstacles,
 * finish gates), dynamic cone physics, directional guide arrow, and win/fail logic.
 */
(function (global) {
  'use strict';

  function MissionManager(scene) {
    this.scene = scene;
    this.missionGroup = new THREE.Group();
    this.scene.add(this.missionGroup);

    this.guideArrow = this._createGuideArrow();
    this.scene.add(this.guideArrow);
    this.guideArrow.visible = false;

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
    this.dynamicObstacles = []; // { type: 'cone'|'barrier', ... }
    this.parkingBayMesh = null;
    this.parkingBayOutlineMat = null;
    this.parkHoldTimer = 0;
    this.finishGateMesh = null;
    this.finishTarget = null;
    this.ambientRespawnQueue = [];
  }

  MissionManager.prototype._createGuideArrow = function () {
    var group = new THREE.Group();
    var mat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.9,
      roughness: 0.25
    });
    var shaft = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.9), mat);
    shaft.position.z = 0.25;
    var head = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.7, 4), mat);
    head.rotation.x = -Math.PI / 2;
    head.rotation.y = Math.PI / 4;
    head.position.z = -0.5;
    group.add(shaft, head);
    return group;
  };

  MissionManager.prototype.clear = function () {
    while (this.missionGroup.children.length > 0) {
      this.missionGroup.remove(this.missionGroup.children[0]);
    }
    this.coins = [];
    this.checkpoints = [];
    this.checkpointIndex = 0;
    this.dynamicObstacles = [];
    this.parkingBayMesh = null;
    this.parkingBayOutlineMat = null;
    this.parkHoldTimer = 0;
    this.finishGateMesh = null;
    this.finishTarget = null;
    this.ambientRespawnQueue = [];
    this.guideArrow.visible = false;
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

    if (missionDef.id === 'free_drive') {
      this._setupFreeDrive();
    } else if (missionDef.id === 'checkpoint') {
      this._setupCheckpoints(missionDef.checkpoints, false, missionDef.spawn);
    } else if (missionDef.id === 'parking') {
      this._setupParking(missionDef.parkingBay);
    } else if (missionDef.id === 'coins') {
      this._setupCoinCollection(missionDef.coinSpots);
    } else if (missionDef.id === 'obstacle') {
      this._setupObstacleCourse(missionDef.finishGate, missionDef.spawn);
    } else if (missionDef.id === 'time_trial') {
      var seq = missionDef.waypoints.concat([missionDef.finishGate]);
      this._setupCheckpoints(seq, true, missionDef.spawn);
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
    var disc = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.22, 18), coinMat);
    disc.rotation.x = Math.PI / 2;
    disc.castShadow = true;

    var ringMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide
    });
    var ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.22, 20), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -1.05;

    group.add(disc, ring);
    this.missionGroup.add(group);

    this.coins.push({
      x: x,
      z: z,
      mesh: group,
      disc: disc,
      collected: false,
      phase: Math.random() * Math.PI * 2
    });
  };

  MissionManager.prototype._spawnCone = function (x, z) {
    var group = new THREE.Group();
    group.position.set(x, 0, z);

    var base = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.1, 0.65),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 })
    );
    base.position.y = 0.05;

    var body = new THREE.Mesh(
      new THREE.ConeGeometry(0.26, 0.82, 12),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 })
    );
    body.position.y = 0.46;
    body.castShadow = true;

    var stripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.20, 0.22, 12),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xffffff, emissiveIntensity: 0.15 })
    );
    stripe.position.y = 0.50;

    group.add(base, body, stripe);
    this.missionGroup.add(group);

    this.dynamicObstacles.push({
      type: 'cone',
      x: x,
      y: 0,
      z: z,
      vx: 0,
      vy: 0,
      vz: 0,
      radius: 0.44,
      knocked: false,
      countedHit: false,
      mesh: group
    });
  };

  MissionManager.prototype._spawnBarrier = function (x, z, w, d) {
    var tex = global.TextureFactory.createBarrierTexture();
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.set(Math.max(1, Math.round(Math.max(w, d) / 2.2)), 1);
    var mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 });
    var mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 1.25, d), mat);
    mesh.position.set(x, 0.625, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.missionGroup.add(mesh);

    this.dynamicObstacles.push({
      type: 'barrier',
      minX: x - w * 0.5,
      maxX: x + w * 0.5,
      minZ: z - d * 0.5,
      maxZ: z + d * 0.5,
      tag: 'barrier',
      mesh: mesh
    });
  };

  MissionManager.prototype._createGateMesh = function (x, z, radius, isFinish) {
    var group = new THREE.Group();
    group.position.set(x, 0, z);

    var ringMat = new THREE.MeshBasicMaterial({
      color: isFinish ? 0x22c55e : 0x38bdf8,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide
    });
    var groundRing = new THREE.Mesh(new THREE.RingGeometry(radius - 0.75, radius, 32), ringMat);
    groundRing.rotation.x = -Math.PI / 2;
    groundRing.position.y = 0.08;

    var beamMat = new THREE.MeshBasicMaterial({
      color: isFinish ? 0x4ade80 : 0x38bdf8,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    var beam = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.75, radius * 0.85, 18, 20, 1, true), beamMat);
    beam.position.y = 9;

    // Arch pillars for clear 3D visual landmark
    var pillarMat = new THREE.MeshStandardMaterial({
      color: isFinish ? 0x16a34a : 0x0284c7,
      emissive: isFinish ? 0x22c55e : 0x0ea5e9,
      emissiveIntensity: 0.4
    });
    var pLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.35, 6, 10), pillarMat);
    pLeft.position.set(-radius * 0.85, 3, 0);
    var pRight = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.35, 6, 10), pillarMat);
    pRight.position.set(radius * 0.85, 3, 0);
    var crossbar = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.8, 0.65, 0.65), pillarMat);
    crossbar.position.set(0, 6.1, 0);

    group.add(groundRing, beam, pLeft, pRight, crossbar);
    this.missionGroup.add(group);

    return {
      group: group,
      ringMat: ringMat,
      beamMat: beamMat,
      beam: beam
    };
  };

  MissionManager.prototype._setupFreeDrive = function () {
    var spots = [
      [0, -60], [0, -120], [60, -120], [120, -60], [120, 0],
      [60, 0], [-60, 0], [-120, 0], [-120, -60], [-60, -120],
      [60, 45], [75, 75], [0, 75], [-60, 120], [60, 120],
      [-200, 0], [200, 0], [0, -200], [0, 200], [-160, 120]
    ];
    for (var i = 0; i < spots.length; i++) {
      this._spawnCoin(spots[i][0], spots[i][1]);
    }
    // Fun cones along South Proving edge
    for (var cx = -50; cx <= 50; cx += 20) {
      this._spawnCone(cx, 124);
    }
  };

  MissionManager.prototype._setupCheckpoints = function (points, isTimeTrial, spawn) {
    for (var i = 0; i < points.length; i++) {
      var pt = points[i];
      var prev = i === 0 ? (spawn || { x: 0, z: 0 }) : points[i - 1];
      var isLast = (i === points.length - 1);
      var visual = this._createGateMesh(pt.x, pt.z, isTimeTrial && isLast ? 8 : 7, isLast);
      visual.group.rotation.y = Math.atan2(-(pt.x - prev.x), -(pt.z - prev.z));
      this.checkpoints.push({
        x: pt.x,
        z: pt.z,
        radius: isTimeTrial && isLast ? 8 : 7.2,
        visual: visual,
        passed: false
      });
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
        cp.visual.beamMat.opacity = 0.28;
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
    // Glowing target parking bay
    var group = new THREE.Group();
    group.position.set(bay.x, 0.06, bay.z);

    // Bay is length=7.4 along X, width=4.4 along Z
    var floorMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide
    });
    var pad = new THREE.Mesh(new THREE.PlaneGeometry(bay.length, bay.width).rotateX(-Math.PI / 2), floorMat);

    // Outline frame
    var borderGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(bay.length, 0.12, bay.width));
    var borderMat = new THREE.LineBasicMaterial({ color: 0x38bdf8 });
    var border = new THREE.LineSegments(borderGeo, borderMat);
    border.position.y = 0.08;

    // Corner beacons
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

    // Obstacles in Parking Plaza creating a fun approach lane
    this._spawnBarrier(38, 46, 2.2, 12);
    this._spawnBarrier(56, 74, 14, 2.2);
    this._spawnBarrier(78, 52, 10, 2.0); // parked-car blocker above the bay
    this._spawnBarrier(78, 72, 10, 2.0); // parked-car blocker below the bay

    var cones = [
      [26, 53], [26, 63], [46, 62], [58, 52], [68, 55], [68, 69], [86, 58], [86, 66]
    ];
    for (var c = 0; c < cones.length; c++) {
      this._spawnCone(cones[c][0], cones[c][1]);
    }

    // Bonus coins along the clean line
    this._spawnCoin(26, 58);
    this._spawnCoin(52, 58);
  };

  MissionManager.prototype._setupCoinCollection = function (spots) {
    for (var i = 0; i < spots.length; i++) {
      this._spawnCoin(spots[i].x, spots[i].z);
    }
  };

  MissionManager.prototype._setupObstacleCourse = function (finishGate, spawn) {
    this.finishTarget = finishGate;
    this.finishGateMesh = this._createGateMesh(finishGate.x, finishGate.z, finishGate.radius, true);
    var prev = spawn || { x: -120, z: 120 };
    this.finishGateMesh.group.rotation.y = Math.atan2(-(finishGate.x - prev.x), -(finishGate.z - prev.z));

    // Proving straightaway along z = 120, x = -95 .. +95 (road width z in [112..128])
    var barriers = [
      { x: -90, z: 115.5, w: 2.2, d: 6.5 },
      { x: -62, z: 124.5, w: 2.2, d: 6.5 },
      { x: -34, z: 115.5, w: 2.2, d: 6.5 },
      { x: -6, z: 120.0, w: 3.0, d: 5.5 },  // center island chicane
      { x: 24, z: 115.5, w: 2.2, d: 6.5 },
      { x: 52, z: 124.5, w: 2.2, d: 6.5 },
      { x: 80, z: 115.5, w: 2.2, d: 6.5 }
    ];
    for (var i = 0; i < barriers.length; i++) {
      var b = barriers[i];
      this._spawnBarrier(b.x, b.z, b.w, b.d);
    }

    // Slalom cones + corridor markers
    for (var cx = -76; cx <= 94; cx += 18) {
      this._spawnCone(cx, cx % 36 === 0 ? 117.5 : 122.5);
    }

    // Reward coins tucked in the racing line
    this._spawnCoin(-76, 123);
    this._spawnCoin(-20, 123);
    this._spawnCoin(10, 116);
    this._spawnCoin(66, 117);
    this._spawnCoin(96, 120);
  };

  MissionManager.prototype.registerCollision = function (tag) {
    if (!this.active) return false;
    this.collisions += 1;

    if (this.currentMission && this.currentMission.maxCollisions) {
      if (this.collisions >= this.currentMission.maxCollisions) {
        this.active = false;
        return 'max_collisions';
      }
    }
    return 'hit';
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

    // Animate & check coins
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

    // Respawn coins in Free Drive
    for (var r = this.ambientRespawnQueue.length - 1; r >= 0; r--) {
      this.ambientRespawnQueue[r].timer -= dt;
      if (this.ambientRespawnQueue[r].timer <= 0) {
        var rc = this.ambientRespawnQueue[r].coin;
        rc.collected = false;
        rc.mesh.visible = true;
        this.ambientRespawnQueue.splice(r, 1);
      }
    }

    // Animate knocked cones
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

    // Mission-specific target & completion checks
    var targetPos = null;
    var mId = this.currentMission.id;

    if (mId === 'checkpoint' || mId === 'time_trial') {
      var cp = this.checkpoints[this.checkpointIndex];
      if (cp) {
        targetPos = cp;
        cp.visual.beam.rotation.y += dt * 1.4;
        var cdx = carPhysics.x - cp.x;
        var cdz = carPhysics.z - cp.z;
        if (cdx * cdx + cdz * cdz < cp.radius * cp.radius) {
          cp.passed = true;
          this.score += 150;
          this.checkpointIndex += 1;
          if (this.checkpointIndex >= this.checkpoints.length) {
            this.active = false;
            return {
              status: 'completed',
              reason: mId === 'time_trial' ? 'Finish line crossed in time!' : 'All checkpoints cleared!'
            };
          } else {
            this._refreshCheckpointVisuals();
            if (onEvent) {
              onEvent('checkpoint', {
                index: this.checkpointIndex,
                total: this.checkpoints.length
              });
            }
          }
        }
      }
    } else if (mId === 'parking') {
      var bay = this.currentMission.parkingBay;
      targetPos = bay;
      var pdx = Math.abs(carPhysics.x - bay.x);
      var pdz = Math.abs(carPhysics.z - bay.z);
      var inside = pdx < 2.25 && pdz < 1.38;
      var aligned = Math.abs(Math.sin(carPhysics.heading)) > 0.88; // East-West alignment
      var slow = Math.abs(carPhysics.forwardVel) < 1.65;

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
    } else if (mId === 'obstacle') {
      var fg = this.finishTarget;
      targetPos = fg;
      if (this.finishGateMesh) {
        this.finishGateMesh.beam.rotation.y += dt * 1.4;
      }
      var fdx = carPhysics.x - fg.x;
      var fdz = carPhysics.z - fg.z;
      if (fdx * fdx + fdz * fdz < fg.radius * fg.radius) {
        this.active = false;
        this.score += 350;
        return { status: 'completed', reason: 'Obstacle course conquered!' };
      }
    } else if (mId === 'coins') {
      // Point guide arrow to nearest uncollected coin
      var bestDist = Infinity;
      for (var c = 0; c < this.coins.length; c++) {
        if (this.coins[c].collected) continue;
        var d2 = Math.pow(carPhysics.x - this.coins[c].x, 2) + Math.pow(carPhysics.z - this.coins[c].z, 2);
        if (d2 < bestDist) {
          bestDist = d2;
          targetPos = this.coins[c];
        }
      }
    }

    // Update floating 3D guide arrow above car
    if (targetPos) {
      this.guideArrow.visible = true;
      this.guideArrow.position.set(carPhysics.x, 2.85 + Math.sin(this.elapsed * 4) * 0.1, carPhysics.z);
      var angleToTarget = Math.atan2(-(targetPos.x - carPhysics.x), -(targetPos.z - carPhysics.z));
      this.guideArrow.rotation.y = angleToTarget;
    } else {
      this.guideArrow.visible = false;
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
    } else if (mId === 'checkpoint') {
      objectiveText = 'Checkpoint ' + (this.checkpointIndex + 1) + ' / ' + this.checkpoints.length;
      target = this.checkpoints[this.checkpointIndex];
    } else if (mId === 'parking') {
      if (this.parkHoldTimer > 0.05) {
        var pct = Math.min(100, Math.round((this.parkHoldTimer / 1.1) * 100));
        objectiveText = 'Holding Park... ' + pct + '%';
      } else {
        objectiveText = 'Park in Bay (Hits ' + this.collisions + '/' + this.currentMission.maxCollisions + ')';
      }
      target = this.currentMission.parkingBay;
    } else if (mId === 'coins') {
      objectiveText = 'Coins ' + this.sessionCoins + ' / ' + this.currentMission.targetCoins;
    } else if (mId === 'obstacle') {
      objectiveText = 'Reach Finish (Hits ' + this.collisions + '/' + this.currentMission.maxCollisions + ')';
      target = this.finishTarget;
    } else if (mId === 'time_trial') {
      objectiveText = 'Gate ' + (this.checkpointIndex + 1) + ' / ' + this.checkpoints.length;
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
      if (m.timeLimit > 0) {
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
