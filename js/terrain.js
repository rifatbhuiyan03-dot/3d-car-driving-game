/**
 * Mountain Terrain, Winding 3D Highway Spline, Spatial Road Hash, River & Parking Overlook
 * Provides O(1) road/height/slope queries for physics, camera anti-clipping, and instanced foliage.
 */
(function (global) {
  'use strict';

  // Deterministic 2D value noise for smooth natural mountains without external libs
  function hash2(ix, iz) {
    var n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  }

  function noise2(x, z) {
    var ix = Math.floor(x);
    var iz = Math.floor(z);
    var fx = x - ix;
    var fz = z - iz;
    var ux = fx * fx * (3 - 2 * fx);
    var uz = fz * fz * (3 - 2 * fz);
    var a = hash2(ix, iz);
    var b = hash2(ix + 1, iz);
    var c = hash2(ix, iz + 1);
    var d = hash2(ix + 1, iz + 1);
    return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
  }

  function fbm(x, z) {
    var v = 0;
    var amp = 0.5;
    var freq = 1.0;
    for (var i = 0; i < 4; i++) {
      v += amp * noise2(x * freq, z * freq);
      freq *= 2.04;
      amp *= 0.48;
    }
    return v;
  }

  function MountainTerrain() {
    this.roadWidth = 13.0; // asphalt width
    this.driveHalfWidth = 7.4; // driveable corridor before guardrail bounce
    this.sampleCount = 360;
    this.points = [];
    this.tangents = [];
    this.gridCell = 24;
    this.gridMin = -384;
    this.gridDim = 32; // 32 * 24 = 768m span
    this.spatialGrid = [];

    // Scenic Parking Overlook connected to South side of East Valley Straight
    this.overlook = {
      cx: 56,
      cz: 236.5,
      halfW: 21,
      halfD: 12,
      y: 3.2,
      bay: { x: 60, z: 240, width: 4.5, length: 7.5, heading: Math.PI / 2 }
    };

    this.bridgeCenter = { x: -10, z: 220, halfLen: 15 };

    this._buildRoadSpline();
    this._buildSpatialGrid();
  }

  MountainTerrain.prototype._buildRoadSpline = function () {
    var wp = [
      new THREE.Vector3(-90, 3.2, 220),
      new THREE.Vector3(-10, 4.4, 220),    // River Bridge centered over river
      new THREE.Vector3(95, 3.2, 220),    // Near Scenic Parking Overlook
      new THREE.Vector3(200, 6.2, 188),
      new THREE.Vector3(255, 13.0, 85),
      new THREE.Vector3(175, 19.5, 25),   // Hairpin 1
      new THREE.Vector3(265, 26.0, -70),  // Hairpin 2
      new THREE.Vector3(210, 33.0, -180), // Hairpin 3
      new THREE.Vector3(95, 38.0, -235),  // Summit Pass
      new THREE.Vector3(-35, 36.5, -210), // Summit Overlook
      new THREE.Vector3(-145, 31.0, -245),
      new THREE.Vector3(-250, 24.5, -165),
      new THREE.Vector3(-185, 17.5, -65),
      new THREE.Vector3(-260, 11.0, 45),
      new THREE.Vector3(-210, 5.5, 165)
    ];

    this.curve = new THREE.CatmullRomCurve3(wp, true, 'catmullrom', 0.45);
    this.totalLength = this.curve.getLength();
    this.points = this.curve.getSpacedPoints(this.sampleCount);
    this.points.pop(); // remove duplicate closing vertex so points.length === sampleCount

    this.tangents = [];
    for (var i = 0; i < this.sampleCount; i++) {
      var prev = this.points[(i - 1 + this.sampleCount) % this.sampleCount];
      var next = this.points[(i + 1) % this.sampleCount];
      var t = new THREE.Vector3().subVectors(next, prev).normalize();
      this.tangents.push(t);
    }
  };

  MountainTerrain.prototype._buildSpatialGrid = function () {
    var totalCells = this.gridDim * this.gridDim;
    for (var c = 0; c < totalCells; c++) {
      this.spatialGrid.push([]);
    }

    var pad = 28;
    for (var i = 0; i < this.sampleCount; i++) {
      var p = this.points[i];
      var minCx = Math.max(0, Math.floor((p.x - pad - this.gridMin) / this.gridCell));
      var maxCx = Math.min(this.gridDim - 1, Math.floor((p.x + pad - this.gridMin) / this.gridCell));
      var minCz = Math.max(0, Math.floor((p.z - pad - this.gridMin) / this.gridCell));
      var maxCz = Math.min(this.gridDim - 1, Math.floor((p.z + pad - this.gridMin) / this.gridCell));

      for (var cz = minCz; cz <= maxCz; cz++) {
        for (var cx = minCx; cx <= maxCx; cx++) {
          this.spatialGrid[cz * this.gridDim + cx].push(i);
        }
      }
    }
  };

  MountainTerrain.prototype.getPointAtFraction = function (t) {
    var clamped = ((t % 1) + 1) % 1;
    var p = this.curve.getPointAt(clamped);
    var tan = this.curve.getTangentAt(clamped);
    // Heading convention: local -Z is forward, so heading = atan2(-tx, -tz)
    var heading = Math.atan2(-tan.x, -tan.z);
    return { x: p.x, y: p.y, z: p.z, heading: heading, tangent: tan };
  };

  MountainTerrain.prototype.getRoadInfo = function (x, z) {
    var cx = Math.floor((x - this.gridMin) / this.gridCell);
    var cz = Math.floor((z - this.gridMin) / this.gridCell);
    if (cx < 0 || cx >= this.gridDim || cz < 0 || cz >= this.gridDim) {
      return null;
    }

    var candidates = this.spatialGrid[cz * this.gridDim + cx];
    if (!candidates || candidates.length === 0) return null;

    var bestDistSq = Infinity;
    var bestIdx = -1;
    var bestProjX = x;
    var bestProjY = 0;
    var bestProjZ = z;
    var bestU = 0;

    for (var k = 0; k < candidates.length; k++) {
      var i = candidates[k];
      var a = this.points[i];
      var b = this.points[(i + 1) % this.sampleCount];
      var abx = b.x - a.x;
      var abz = b.z - a.z;
      var lenSq = abx * abx + abz * abz;
      var u = lenSq > 1e-5 ? ((x - a.x) * abx + (z - a.z) * abz) / lenSq : 0;
      if (u < 0) u = 0;
      else if (u > 1) u = 1;

      var px = a.x + abx * u;
      var pz = a.z + abz * u;
      var dx = x - px;
      var dz = z - pz;
      var dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
        bestProjX = px;
        bestProjY = a.y + (b.y - a.y) * u;
        bestProjZ = pz;
        bestU = u;
      }
    }

    if (bestIdx === -1) return null;
    var dist = Math.sqrt(bestDistSq);
    var tan = this.tangents[bestIdx];
    var nx = dist > 1e-4 ? (x - bestProjX) / dist : -tan.z;
    var nz = dist > 1e-4 ? (z - bestProjZ) / dist : tan.x;

    return {
      dist: dist,
      projX: bestProjX,
      projY: bestProjY,
      projZ: bestProjZ,
      nx: nx,
      nz: nz,
      tx: tan.x,
      ty: tan.y,
      tz: tan.z,
      t: (bestIdx + bestU) / this.sampleCount
    };
  };

  MountainTerrain.prototype.isInOverlook = function (x, z) {
    var ov = this.overlook;
    return Math.abs(x - ov.cx) <= ov.halfW && z >= 220 && z <= ov.cz + ov.halfD;
  };

  MountainTerrain.prototype.getRiverCenterX = function (z) {
    return -10 * Math.sin(z * 0.008) + (z < 0 ? z * 0.08 : 0);
  };

  MountainTerrain.prototype.getTerrainHeight = function (x, z) {
    // Base rolling alpine valley & outer mountain walls
    var r = Math.hypot(x, z);
    var n1 = fbm((x + 320) * 0.0048, (z + 320) * 0.0048);
    var n2 = fbm((x - 140) * 0.013, (z + 80) * 0.013);

    // Central ridge & outer mountain peaks
    var outerClimb = Math.max(0, (r - 220) / 180);
    var centerPeak = Math.exp(-((x - 10) * (x - 10) + (z + 30) * (z + 30)) / (115 * 115));
    var baseH = 2.0 + n1 * 28.0 + n2 * 10.0 + outerClimb * outerClimb * 62.0 + centerPeak * 34.0;

    // Carve river valley & waterfall plunge gorge along river centerline
    var rx = this.getRiverCenterX(z);
    var distRiver = Math.abs(x - rx);
    if (z > -120 && distRiver < 20) {
      var riverBlend = Math.max(0, 1 - distRiver / 20);
      riverBlend = riverBlend * riverBlend * (3 - 2 * riverBlend);
      var riverFloor = z < -95 ? 8.0 : -2.2;
      baseH = baseH * (1 - riverBlend) + riverFloor * riverBlend;
    }

    // Blend smoothly toward Scenic Parking Overlook
    var ov = this.overlook;
    var ovDx = Math.max(0, Math.abs(x - ov.cx) - (ov.halfW + 3));
    var ovDz = Math.max(0, Math.abs(z - ov.cz) - (ov.halfD + 3));
    var ovDist = Math.hypot(ovDx, ovDz);
    if (ovDist < 18) {
      var ovW = 1 - ovDist / 18;
      ovW = ovW * ovW * (3 - 2 * ovW);
      baseH = baseH * (1 - ovW) + (ov.y - 0.28) * ovW;
    }

    // Blend smoothly to road corridor (keeping -0.35m below asphalt out to 10.5m so terrain grid never pokes through!)
    var road = this.getRoadInfo(x, z);
    if (road && road.dist < 30) {
      var isOverRiver = distRiver < 10.5 && Math.abs(z - this.bridgeCenter.z) < 11;
      if (!isOverRiver) {
        var rw = Math.max(0, 1 - Math.max(0, road.dist - 10.5) / 19.5);
        rw = rw * rw * (3 - 2 * rw);
        baseH = baseH * (1 - rw) + (road.projY - 0.35) * rw;
      }
    }

    return baseH;
  };

  MountainTerrain.prototype.getDriveSurface = function (x, z) {
    var ov = this.overlook;
    var inOv = this.isInOverlook(x, z);
    var road = this.getRoadInfo(x, z);

    if (inOv) {
      return {
        y: ov.y,
        slopeY: 0,
        roadInfo: road,
        inOverlook: true
      };
    }

    if (road) {
      return {
        y: road.projY,
        slopeY: road.ty,
        roadInfo: road,
        inOverlook: false
      };
    }

    return {
      y: this.getTerrainHeight(x, z),
      slopeY: 0,
      roadInfo: null,
      inOverlook: false
    };
  };

  global.MountainTerrain = MountainTerrain;
})(window);
