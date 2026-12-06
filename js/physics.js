/**
 * Vehicle Physics & Collision Engine (Restored City Grid)
 * Smooth arcade-sim grip/drift physics with suspension tilt and 3-circle capsule collision.
 */
(function (global) {
  'use strict';

  function CarPhysics(carDef) {
    this.setCar(carDef);
    this.reset(0, 0, 0);
  }

  CarPhysics.prototype.setCar = function (carDef) {
    this.carDef = carDef;
    this.cfg = carDef.physics;
  };

  CarPhysics.prototype.reset = function (x, z, heading) {
    this.x = x || 0;
    this.z = z || 0;
    this.y = 0;
    this.heading = heading || 0;
    this.vx = 0;
    this.vz = 0;
    this.forwardVel = 0;
    this.lateralVel = 0;
    this.steerAngle = 0;
    this.pitch = 0;
    this.roll = 0;
    this.isBraking = false;
    this.isReversing = false;
    this.skidIntensity = 0;
    this.distanceTraveled = 0;
    this.hitCooldown = 0;
  };

  CarPhysics.prototype.step = function (dt, input, staticColliders, dynamicObstacles, trafficVehicles, onCollide) {
    var cfg = this.cfg;
    if (this.hitCooldown > 0) this.hitCooldown -= dt;

    var fx = -Math.sin(this.heading);
    var fz = -Math.cos(this.heading);
    var rx = Math.cos(this.heading);
    var rz = -Math.sin(this.heading);

    var forwardVel = this.vx * fx + this.vz * fz;
    var lateralVel = this.vx * rx + this.vz * rz;

    var throttle = input.forward ? 1 : 0;
    var backward = input.backward ? 1 : 0;
    var handbrake = !!input.handbrake;
    var steerRaw = (input.left ? 1 : 0) - (input.right ? 1 : 0);

    var isBraking = false;
    var isReversing = false;
    var targetPitch = 0;

    if (throttle > 0) {
      if (forwardVel < -1.0) {
        forwardVel += cfg.brakeForce * dt;
        isBraking = true;
        targetPitch = -0.024;
      } else {
        var speedRatio = Math.max(0, forwardVel / cfg.maxSpeed);
        var torqueFactor = Math.max(0.22, 1.0 - speedRatio * 0.64);
        forwardVel += cfg.accel * torqueFactor * dt;
        targetPitch = 0.020 * torqueFactor;
      }
    } else if (backward > 0) {
      if (forwardVel > 0.8) {
        forwardVel -= cfg.brakeForce * dt;
        isBraking = true;
        targetPitch = -0.032;
      } else {
        forwardVel -= cfg.accel * 0.68 * dt;
        isReversing = true;
        targetPitch = -0.015;
      }
    } else {
      forwardVel *= Math.exp(-1.15 * dt);
      if (Math.abs(forwardVel) < 0.08) forwardVel = 0;
    }

    if (handbrake) {
      forwardVel *= Math.exp(-cfg.handbrakeDrag * dt);
      isBraking = true;
      if (Math.abs(forwardVel) > 2) targetPitch = -0.020;
    }

    forwardVel = Math.max(-cfg.reverseSpeed, Math.min(cfg.maxSpeed, forwardVel));

    var absSpeed = Math.abs(forwardVel);
    // Clamp visual front-wheel turn to 0.25 rad (~14 deg) so wide tires never protrude/detach from wheel arches
    var maxSteerVisual = 0.25;
    var highSpeedDamp = 1.0 - Math.min(0.38, (absSpeed / cfg.maxSpeed) * 0.38);
    var targetSteer = steerRaw * maxSteerVisual * highSpeedDamp;
    var steerRate = steerRaw !== 0 ? 6.8 : 9.6;
    this.steerAngle += (targetSteer - this.steerAngle) * Math.min(1, steerRate * dt);

    var moveFactor = Math.min(1, absSpeed / 4.2);
    var dirSign = forwardVel >= -0.15 ? 1 : -1;
    var angularRate = (this.steerAngle / maxSteerVisual) * cfg.turnSpeed * moveFactor * dirSign;
    if (handbrake && absSpeed > 5) angularRate *= 1.20;
    this.heading += angularRate * dt;

    fx = -Math.sin(this.heading);
    fz = -Math.cos(this.heading);
    rx = Math.cos(this.heading);
    rz = -Math.sin(this.heading);

    var activeGrip = handbrake ? cfg.driftGrip : cfg.grip;
    lateralVel *= Math.exp(-activeGrip * dt);

    this.vx = fx * forwardVel + rx * lateralVel;
    this.vz = fz * forwardVel + rz * lateralVel;

    var prevX = this.x;
    var prevZ = this.z;
    this.x += this.vx * dt;
    this.z += this.vz * dt;

    var targetRoll = -angularRate * Math.min(1, absSpeed / 20) * 0.024;
    this.pitch += (targetPitch * 0.7 - this.pitch) * Math.min(1, 9 * dt);
    this.roll += (targetRoll - this.roll) * Math.min(1, 9 * dt);

    this.isBraking = isBraking;
    this.isReversing = isReversing && forwardVel < -0.25;

    var slipRatio = Math.min(1, Math.abs(lateralVel) / 6.5);
    var handbrakeSkid = (handbrake && absSpeed > 6) ? 0.65 : 0;
    this.skidIntensity = Math.max(slipRatio, handbrakeSkid);

    this.resolveCollisions(staticColliders, dynamicObstacles, trafficVehicles, onCollide);

    this.forwardVel = this.vx * fx + this.vz * fz;
    this.lateralVel = this.vx * rx + this.vz * rz;

    var dx = this.x - prevX;
    var dz = this.z - prevZ;
    this.distanceTraveled += Math.sqrt(dx * dx + dz * dz);

    return {
      forwardStep: this.forwardVel * dt,
      speedKmh: Math.round(Math.abs(this.forwardVel) * 3.6)
    };
  };

  CarPhysics.prototype.resolveCollisions = function (staticColliders, dynamicObstacles, trafficVehicles, onCollide) {
    var cfg = this.cfg;
    var fx = -Math.sin(this.heading);
    var fz = -Math.cos(this.heading);
    var circleRadius = cfg.halfWidth * 0.92;
    var offsetDist = Math.max(0.2, cfg.halfLength - circleRadius);
    var offsets = [-offsetDist, 0, offsetDist];

    var allBoxes = staticColliders || [];
    var self = this;

    function testAABBList(list, isMissionBarrier) {
      for (var i = 0; i < list.length; i++) {
        var box = list[i];
        // Quick broadphase AABB skip
        if (Math.abs(self.x - (box.minX + box.maxX) * 0.5) > (box.maxX - box.minX) * 0.5 + cfg.halfLength + 2 ||
            Math.abs(self.z - (box.minZ + box.maxZ) * 0.5) > (box.maxZ - box.minZ) * 0.5 + cfg.halfLength + 2) {
          continue;
        }
        for (var c = 0; c < offsets.length; c++) {
          var cx = self.x + fx * offsets[c];
          var cz = self.z + fz * offsets[c];
          var closestX = Math.max(box.minX, Math.min(cx, box.maxX));
          var closestZ = Math.max(box.minZ, Math.min(cz, box.maxZ));
          var dx = cx - closestX;
          var dz = cz - closestZ;
          var distSq = dx * dx + dz * dz;

          if (distSq < circleRadius * circleRadius) {
            var nx, nz, pen;
            if (distSq > 1e-6) {
              var dist = Math.sqrt(distSq);
              nx = dx / dist;
              nz = dz / dist;
              pen = circleRadius - dist;
            } else {
              var leftPen = cx - box.minX;
              var rightPen = box.maxX - cx;
              var topPen = cz - box.minZ;
              var botPen = box.maxZ - cz;
              var minPen = Math.min(leftPen, rightPen, topPen, botPen);
              if (minPen === leftPen) { nx = -1; nz = 0; pen = leftPen + circleRadius; }
              else if (minPen === rightPen) { nx = 1; nz = 0; pen = rightPen + circleRadius; }
              else if (minPen === topPen) { nx = 0; nz = -1; pen = topPen + circleRadius; }
              else { nx = 0; nz = 1; pen = botPen + circleRadius; }
            }

            self.x += nx * pen;
            self.z += nz * pen;

            var vn = self.vx * nx + self.vz * nz;
            if (vn < 0) {
              var impactSpeed = -vn;
              self.vx -= 1.24 * vn * nx;
              self.vz -= 1.24 * vn * nz;
              self.vx *= 0.92;
              self.vz *= 0.92;

              if (impactSpeed > 2.8 && self.hitCooldown <= 0) {
                self.hitCooldown = 0.45;
                if (onCollide) {
                  onCollide(box.tag || (isMissionBarrier ? 'barrier' : 'wall'), impactSpeed);
                }
              }
            }
          }
        }
      }
    }

    testAABBList(allBoxes, false);

    if (dynamicObstacles && dynamicObstacles.length > 0) {
      var missionBoxes = [];
      for (var k = 0; k < dynamicObstacles.length; k++) {
        var obs = dynamicObstacles[k];
        if (obs.type === 'barrier') {
          missionBoxes.push(obs);
        } else if (obs.type === 'cone') {
          for (var c = 0; c < offsets.length; c++) {
            var cx = this.x + fx * offsets[c];
            var cz = this.z + fz * offsets[c];
            var dx = obs.x - cx;
            var dz = obs.z - cz;
            var minDist = circleRadius + obs.radius;
            var dSq = dx * dx + dz * dz;
            if (dSq < minDist * minDist) {
              var d = Math.sqrt(dSq) || 0.01;
              var nx = dx / d;
              var nz = dz / d;
              var impact = Math.hypot(this.vx, this.vz);
              obs.vx = nx * Math.max(5, impact * 0.85) + (Math.random() - 0.5) * 2;
              obs.vz = nz * Math.max(5, impact * 0.85) + (Math.random() - 0.5) * 2;
              obs.vy = Math.min(7, Math.max(2.5, impact * 0.28));
              obs.knocked = true;
              obs.x += nx * (minDist - d + 0.15);
              obs.z += nz * (minDist - d + 0.15);

              this.vx *= 0.94;
              this.vz *= 0.94;

              if (!obs.countedHit) {
                obs.countedHit = true;
                if (onCollide) onCollide('cone', Math.max(3.5, impact));
              }
              break;
            }
          }
        }
      }
      if (missionBoxes.length > 0) {
        testAABBList(missionBoxes, true);
      }
    }

    // Player vs AI Traffic Vehicles
    if (trafficVehicles && trafficVehicles.length > 0) {
      for (var t = 0; t < trafficVehicles.length; t++) {
        var tv = trafficVehicles[t];
        var tvRad = tv.halfWid ? tv.halfWid * 1.15 : 1.25;
        for (var c = 0; c < offsets.length; c++) {
          var cx = this.x + fx * offsets[c];
          var cz = this.z + fz * offsets[c];
          var dx = cx - tv.x;
          var dz = cz - tv.z;
          var minDist = circleRadius + tvRad;
          var dSq = dx * dx + dz * dz;
          if (dSq < minDist * minDist) {
            var d = Math.sqrt(dSq) || 0.01;
            var nx = dx / d;
            var nz = dz / d;
            var pen = minDist - d;
            this.x += nx * pen;
            this.z += nz * pen;

            var vn = this.vx * nx + this.vz * nz;
            if (vn < 0) {
              var imp = -vn;
              this.vx -= 1.3 * vn * nx;
              this.vz -= 1.3 * vn * nz;
              this.vx *= 0.85;
              this.vz *= 0.85;
              tv.bumpTimer = 1.6;
              tv.speed = 0;
              if (imp > 2.5 && this.hitCooldown <= 0) {
                this.hitCooldown = 0.5;
                if (onCollide) onCollide('traffic', imp);
              }
            }
            break;
          }
        }
      }
    }
  };

  global.CarPhysics = CarPhysics;
})(window);
