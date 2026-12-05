/**
 * 3D City Environment Builder
 * Builds roads, intersections, buildings, suburban houses, parks, street lights,
 * traffic signs, parking plaza, trees, sky dome, and registers collision volumes.
 */
(function (global) {
  'use strict';

  function WorldBuilder(scene) {
    this.scene = scene;
    this.staticColliders = [];
    this.ambientCones = [];
    this.buildingsForMap = [];
    this.roadLines = [-200, -120, 0, 120, 200];
    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);
  }

  WorldBuilder.prototype.addBoxCollider = function (cx, cz, w, d, tag) {
    this.staticColliders.push({
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
      tag: tag || 'wall'
    });
  };

  WorldBuilder.prototype.build = function () {
    this.buildSkyAndGround();
    this.buildRoadNetwork();
    this.buildParkingPlaza();
    this.buildDowntownDistrict();
    this.buildCentralPark();
    this.buildSuburbanDistricts();
    this.buildOuterSkylineAndProvingEdges();
    this.buildStreetLightsAndSigns();
    this.buildPerimeterGuardrails();
  };

  WorldBuilder.prototype.buildSkyAndGround = function () {
    // Rich sunlit sky & atmospheric depth
    this.scene.background = new THREE.Color(0x87ceeb);
    this.scene.fog = new THREE.FogExp2(0x9fd8f5, 0.0024);

    // Subtle sky gradient dome
    var skyGeo = new THREE.SphereGeometry(520, 24, 16);
    var skyCanvas = document.createElement('canvas');
    skyCanvas.width = 4;
    skyCanvas.height = 128;
    var sctx = skyCanvas.getContext('2d');
    var grad = sctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#1d4ed8');
    grad.addColorStop(0.42, '#60a5fa');
    grad.addColorStop(0.55, '#bae6fd');
    grad.addColorStop(1, '#e0f2fe');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 4, 128);
    var skyTex = new THREE.CanvasTexture(skyCanvas);
    var skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false });
    var sky = new THREE.Mesh(skyGeo, skyMat);
    this.worldGroup.add(sky);

    // Grass terrain base
    var grassTex = global.TextureFactory.createGrassTexture();
    var groundGeo = new THREE.PlaneGeometry(540, 540);
    groundGeo.rotateX(-Math.PI / 2);
    var groundMat = new THREE.MeshStandardMaterial({
      map: grassTex,
      roughness: 0.95,
      metalness: 0.0
    });
    var ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    ground.position.y = -0.02;
    this.worldGroup.add(ground);
  };

  WorldBuilder.prototype.buildRoadNetwork = function () {
    var TF = global.TextureFactory;
    var roadW = 16;
    var lines = this.roadLines;
    var interTex = TF.createIntersectionTexture();
    var interMat = new THREE.MeshStandardMaterial({ map: interTex, roughness: 0.82 });
    var interGeo = new THREE.PlaneGeometry(roadW, roadW);
    interGeo.rotateX(-Math.PI / 2);

    var sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9 });

    // Place horizontal & vertical road segments between intersections
    for (var i = 0; i < lines.length; i++) {
      var pos = lines[i];
      var isRing = Math.abs(pos) === 200;

      for (var j = 0; j < lines.length - 1; j++) {
        var a = lines[j];
        var b = lines[j + 1];
        var segLen = (b - a) - roadW;
        var mid = (a + b) * 0.5;

        // Horizontal segment along Z = pos
        var hTex = TF.createRoadTexture(true, isRing);
        hTex.repeat.set(Math.max(1, Math.round(segLen / 16)), 1);
        var hGeo = new THREE.PlaneGeometry(segLen, roadW);
        hGeo.rotateX(-Math.PI / 2);
        var hMesh = new THREE.Mesh(hGeo, new THREE.MeshStandardMaterial({ map: hTex, roughness: 0.85 }));
        hMesh.position.set(mid, 0.01, pos);
        hMesh.receiveShadow = true;
        this.worldGroup.add(hMesh);

        // Vertical segment along X = pos
        var vTex = TF.createRoadTexture(false, isRing);
        vTex.repeat.set(1, Math.max(1, Math.round(segLen / 16)));
        var vGeo = new THREE.PlaneGeometry(roadW, segLen);
        vGeo.rotateX(-Math.PI / 2);
        var vMesh = new THREE.Mesh(vGeo, new THREE.MeshStandardMaterial({ map: vTex, roughness: 0.85 }));
        vMesh.position.set(pos, 0.01, mid);
        vMesh.receiveShadow = true;
        this.worldGroup.add(vMesh);
      }
    }

    // Place 5x5 intersections
    for (var ix = 0; ix < lines.length; ix++) {
      for (var iz = 0; iz < lines.length; iz++) {
        var inter = new THREE.Mesh(interGeo, interMat);
        inter.position.set(lines[ix], 0.015, lines[iz]);
        inter.receiveShadow = true;
        this.worldGroup.add(inter);
      }
    }

    // Decorative inner-city raised sidewalk pads under Downtown & Park blocks
    var padGeo = new THREE.BoxGeometry(96, 0.14, 96);
    var padCenters = [
      [-60, -60], [60, -60], [-60, 60]
    ];
    for (var p = 0; p < padCenters.length; p++) {
      var pad = new THREE.Mesh(padGeo, sidewalkMat);
      pad.position.set(padCenters[p][0], 0.05, padCenters[p][1]);
      pad.receiveShadow = true;
      this.worldGroup.add(pad);
    }
  };

  WorldBuilder.prototype.buildParkingPlaza = function () {
    // SE Inner Block [14..106] x [14..106], centered at (60, 60)
    var parkTex = global.TextureFactory.createParkingLotTexture();
    var lotGeo = new THREE.PlaneGeometry(88, 88);
    lotGeo.rotateX(-Math.PI / 2);
    var lotMat = new THREE.MeshStandardMaterial({ map: parkTex, roughness: 0.84 });
    var lot = new THREE.Mesh(lotGeo, lotMat);
    lot.position.set(60, 0.02, 60);
    lot.receiveShadow = true;
    this.worldGroup.add(lot);

    // Connector apron to x=0 road (at x=8..16, z=48..72) & z=0 road (at x=48..72, z=8..16)
    var apronMat = new THREE.MeshStandardMaterial({ color: 0x333b46, roughness: 0.85 });
    var westApron = new THREE.Mesh(new THREE.PlaneGeometry(10, 26).rotateX(-Math.PI / 2), apronMat);
    westApron.position.set(12, 0.018, 60);
    westApron.receiveShadow = true;
    var northApron = new THREE.Mesh(new THREE.PlaneGeometry(26, 10).rotateX(-Math.PI / 2), apronMat);
    northApron.position.set(60, 0.018, 12);
    northApron.receiveShadow = true;
    this.worldGroup.add(westApron, northApron);

    // Low concrete perimeter curbs around corners of Parking Plaza (leaving West & North entryways wide open)
    var curbMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.8 });
    var curbs = [
      { x: 60, z: 105, w: 90, d: 1.5 }, // South edge
      { x: 105, z: 60, w: 1.5, d: 90 }, // East edge
      { x: 30, z: 15, w: 30, d: 1.5 },  // North-West curb
      { x: 90, z: 15, w: 30, d: 1.5 },  // North-East curb
      { x: 15, z: 30, w: 1.5, d: 30 },  // West-North curb
      { x: 15, z: 90, w: 1.5, d: 30 }   // West-South curb
    ];
    for (var i = 0; i < curbs.length; i++) {
      var c = curbs[i];
      var m = new THREE.Mesh(new THREE.BoxGeometry(c.w, 0.45, c.d), curbMat);
      m.position.set(c.x, 0.22, c.z);
      m.castShadow = true;
      m.receiveShadow = true;
      this.worldGroup.add(m);
      this.addBoxCollider(c.x, c.z, c.w, c.d, 'curb');
    }

    // Parking booth / kiosk in NE corner
    this.createBuilding(96, 26, 7, 7, 4.2, '#475569', '#38bdf8', 1, 2);
  };

  WorldBuilder.prototype.createBuilding = function (x, z, w, d, h, baseHex, winHex, rows, cols) {
    var tex = global.TextureFactory.createBuildingFacadeTexture(baseHex, winHex, rows || 6, cols || 4);
    var sideMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.15 });
    var roofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });

    var geo = new THREE.BoxGeometry(w, h, d);
    var mats = [sideMat, sideMat, roofMat, roofMat, sideMat, sideMat];
    var mesh = new THREE.Mesh(geo, mats);
    mesh.position.set(x, h * 0.5, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.worldGroup.add(mesh);

    // Rooftop AC/trim unit on taller buildings
    if (h >= 16) {
      var cap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.45, 1.8, d * 0.45), roofMat);
      cap.position.set(x, h + 0.9, z);
      cap.castShadow = true;
      this.worldGroup.add(cap);
    }

    this.addBoxCollider(x, z, w, d, 'building');
    this.buildingsForMap.push({ x: x, z: z, w: w, d: d, color: baseHex });
  };

  WorldBuilder.prototype.createHouse = function (x, z, w, d, wallColor, roofColor) {
    var wallH = 4.2;
    var wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.82 });
    var body = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), wallMat);
    body.position.set(x, wallH * 0.5, z);
    body.castShadow = true;
    body.receiveShadow = true;
    this.worldGroup.add(body);

    // Pitched pyramid/cone roof
    var roofMat = new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.72 });
    var roofH = 2.6;
    var roofGeo = new THREE.ConeGeometry(Math.max(w, d) * 0.78, roofH, 4);
    roofGeo.rotateY(Math.PI / 4);
    var roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.set(x, wallH + roofH * 0.5, z);
    roof.castShadow = true;
    this.worldGroup.add(roof);

    // Windows & door detail
    var winMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0x0284c7, emissiveIntensity: 0.25 });
    var doorMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
    var door = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.3, 0.15), doorMat);
    door.position.set(x, 1.15, z + d * 0.5 + 0.05);
    var win1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 0.15), winMat);
    win1.position.set(x - w * 0.26, 2.3, z + d * 0.5 + 0.05);
    var win2 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 0.15), winMat);
    win2.position.set(x + w * 0.26, 2.3, z + d * 0.5 + 0.05);
    this.worldGroup.add(door, win1, win2);

    this.addBoxCollider(x, z, w, d, 'house');
    this.buildingsForMap.push({ x: x, z: z, w: w, d: d, color: roofColor });
  };

  WorldBuilder.prototype.createTree = function (x, z, scale, isPine) {
    var s = scale || 1;
    var trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
    var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * s, 0.4 * s, 2.6 * s, 7), trunkMat);
    trunk.position.set(x, 1.3 * s, z);
    trunk.castShadow = true;
    this.worldGroup.add(trunk);

    if (isPine) {
      var pineMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 });
      var c1 = new THREE.Mesh(new THREE.ConeGeometry(2.1 * s, 3.6 * s, 8), pineMat);
      c1.position.set(x, 3.6 * s, z);
      c1.castShadow = true;
      var c2 = new THREE.Mesh(new THREE.ConeGeometry(1.5 * s, 2.8 * s, 8), pineMat);
      c2.position.set(x, 5.4 * s, z);
      c2.castShadow = true;
      this.worldGroup.add(c1, c2);
    } else {
      var leafMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.85 });
      var crown = new THREE.Mesh(new THREE.DodecahedronGeometry(2.0 * s, 1), leafMat);
      crown.position.set(x, 3.8 * s, z);
      crown.castShadow = true;
      this.worldGroup.add(crown);
    }

    this.addBoxCollider(x, z, 1.0 * s, 1.0 * s, 'tree');
  };

  WorldBuilder.prototype.buildDowntownDistrict = function () {
    // NW Block (-106..-14, -106..-14)
    this.createBuilding(-82, -82, 22, 22, 34, '#334155', '#fde047', 10, 5);
    this.createBuilding(-40, -82, 20, 18, 26, '#475569', '#7dd3fc', 8, 4);
    this.createBuilding(-82, -38, 18, 22, 22, '#3f3f46', '#93c5fd', 7, 4);
    this.createBuilding(-38, -38, 22, 20, 30, '#1e3a8a', '#bae6fd', 9, 5);

    // NE Block (14..106, -106..-14)
    this.createBuilding(38, -82, 20, 22, 28, '#475569', '#fde68a', 8, 4);
    this.createBuilding(82, -82, 24, 20, 38, '#1e293b', '#38bdf8', 11, 5);
    this.createBuilding(38, -38, 18, 18, 20, '#52525b', '#a5f3fc', 6, 4);
    this.createBuilding(82, -38, 22, 22, 25, '#0f766e', '#e0f2fe', 7, 4);

    // Plaza accent trees in downtown corners
    this.createTree(-60, -60, 1.1, false);
    this.createTree(60, -60, 1.1, true);
  };

  WorldBuilder.prototype.buildCentralPark = function () {
    // SW Block (-106..-14, 14..106)
    var lawn = new THREE.Mesh(
      new THREE.PlaneGeometry(86, 86).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.92 })
    );
    lawn.position.set(-60, 0.14, 60);
    lawn.receiveShadow = true;
    this.worldGroup.add(lawn);

    // Central Fountain
    var stoneMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });
    var waterMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.15, metalness: 0.4 });
    var basin = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.2, 0.9, 24), stoneMat);
    basin.position.set(-60, 0.5, 60);
    basin.castShadow = true;
    basin.receiveShadow = true;
    var water = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.6, 0.65, 24), waterMat);
    water.position.set(-60, 0.68, 60);
    var spire = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.8, 3.8, 12), stoneMat);
    spire.position.set(-60, 2.2, 60);
    spire.castShadow = true;
    this.worldGroup.add(basin, water, spire);
    this.addBoxCollider(-60, 60, 17, 17, 'fountain');

    // Park trees ring
    var treeCoords = [
      [-92, 28], [-60, 24], [-28, 28],
      [-92, 60], [-28, 60],
      [-92, 92], [-60, 96], [-28, 92]
    ];
    for (var i = 0; i < treeCoords.length; i++) {
      this.createTree(treeCoords[i][0], treeCoords[i][1], 1.15, i % 2 === 0);
    }
  };

  WorldBuilder.prototype.buildSuburbanDistricts = function () {
    var houseColors = [0xfef3c7, 0xe0f2fe, 0xfce7f3, 0xdcfce7, 0xf1f5f9];
    var roofColors = [0xb91c1c, 0x1d4ed8, 0x0f766e, 0x92400e, 0x334155];

    // West Suburban Zone (x: -160, z: -90..90)
    var zPositions = [-84, -42, 42, 84];
    for (var i = 0; i < zPositions.length; i++) {
      this.createHouse(-162, zPositions[i], 14, 11, houseColors[i % 5], roofColors[i % 5]);
      this.createTree(-142, zPositions[i] + 10, 1.0, i % 2 === 0);
      this.createTree(-180, zPositions[i] - 10, 1.1, i % 2 === 1);
    }

    // East Suburban Zone (x: +160, z: -90..90)
    for (var j = 0; j < zPositions.length; j++) {
      this.createHouse(162, zPositions[j], 14, 11, houseColors[(j + 2) % 5], roofColors[(j + 1) % 5]);
      this.createTree(142, zPositions[j] - 10, 1.0, j % 2 === 1);
      this.createTree(180, zPositions[j] + 10, 1.1, j % 2 === 0);
    }
  };

  WorldBuilder.prototype.buildOuterSkylineAndProvingEdges = function () {
    // North Skyline Row (z = -160)
    this.createBuilding(-162, -162, 24, 22, 24, '#334155', '#bae6fd', 7, 4);
    this.createBuilding(-75, -162, 24, 22, 32, '#1e293b', '#fde047', 9, 5);
    this.createBuilding(-35, -162, 20, 20, 22, '#475569', '#7dd3fc', 6, 4);
    this.createBuilding(45, -162, 26, 22, 36, '#0f172a', '#38bdf8', 10, 5);
    this.createBuilding(88, -162, 20, 20, 24, '#3f3f46', '#fde68a', 7, 4);
    this.createBuilding(162, -162, 24, 22, 28, '#1e3a8a', '#e0f2fe', 8, 5);

    // South Proving Ground / Industrial Strip (z = 160)
    this.createBuilding(-162, 162, 26, 20, 11, '#475569', '#94a3b8', 2, 4);
    this.createBuilding(-65, 162, 28, 18, 9, '#64748b', '#cbd5e1', 2, 5);
    this.createBuilding(65, 162, 28, 18, 9, '#475569', '#cbd5e1', 2, 5);
    this.createBuilding(162, 162, 26, 20, 12, '#334155', '#fbbf24', 3, 4);

    // Scenic trees along South edge
    this.createTree(-25, 158, 1.15, true);
    this.createTree(25, 158, 1.15, false);
    this.createTree(-98, 158, 1.1, false);
    this.createTree(98, 158, 1.1, true);
  };

  WorldBuilder.prototype.createStreetLight = function (x, z, rotY) {
    var group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = rotY || 0;

    var poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 });
    var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 6.2, 8), poleMat);
    pole.position.y = 3.1;
    pole.castShadow = true;

    var arm = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 0.12), poleMat);
    arm.position.set(0.8, 6.1, 0);

    var bulb = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.14, 0.35),
      new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfde047, emissiveIntensity: 1.1 })
    );
    bulb.position.set(1.5, 5.98, 0);

    group.add(pole, arm, bulb);
    this.worldGroup.add(group);
    this.addBoxCollider(x, z, 0.55, 0.55, 'pole');
  };

  WorldBuilder.prototype.createTrafficSign = function (x, z, kind, rotY) {
    var group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = rotY || 0;

    var poleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.6, roughness: 0.4 });
    var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 3.0, 8), poleMat);
    pole.position.y = 1.5;
    pole.castShadow = true;

    var tex = global.TextureFactory.createSignTexture(kind);
    var signMat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, roughness: 0.4 });
    var board = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), signMat);
    board.position.set(0, 2.75, 0.06);

    group.add(pole, board);
    this.worldGroup.add(group);
    this.addBoxCollider(x, z, 0.45, 0.45, 'sign');
  };

  WorldBuilder.prototype.buildStreetLightsAndSigns = function () {
    // Street lights along central cross-avenues (placed cleanly on road edges at ±9.5m)
    var spots = [-95, -55, -25, 25, 55, 95];
    for (var i = 0; i < spots.length; i++) {
      this.createStreetLight(-9.5, spots[i], 0);
      // Leave Parking Plaza West entrance (x=9.5, z=45..75) unobstructed
      if (spots[i] !== 55) {
        this.createStreetLight(9.5, spots[i], Math.PI);
      }
      this.createStreetLight(spots[i], -9.5, -Math.PI / 2);
      // Leave Parking Plaza North entrance (z=9.5, x=45..75) unobstructed
      if (spots[i] !== 55) {
        this.createStreetLight(spots[i], 9.5, Math.PI / 2);
      }
    }

    // Traffic signs at main intersections
    this.createTrafficSign(-10, -14, 'stop', 0);
    this.createTrafficSign(10, 14, 'stop', Math.PI);
    this.createTrafficSign(-14, 10, 'speed', Math.PI / 2);
    this.createTrafficSign(14, -10, 'speed', -Math.PI / 2);
    this.createTrafficSign(-10, -106, 'arrow', 0);
    this.createTrafficSign(106, -10, 'arrow', -Math.PI / 2);
  };

  WorldBuilder.prototype.buildPerimeterGuardrails = function () {
    var bound = 216;
    var wallH = 1.5;
    var railTex = global.TextureFactory.createBarrierTexture();
    railTex.wrapS = THREE.RepeatWrapping;
    railTex.repeat.set(90, 1);
    var railMat = new THREE.MeshStandardMaterial({ map: railTex, roughness: 0.65 });

    var sides = [
      { x: 0, z: -bound, w: bound * 2, d: 2 },
      { x: 0, z: bound, w: bound * 2, d: 2 },
      { x: -bound, z: 0, w: 2, d: bound * 2 },
      { x: bound, z: 0, w: 2, d: bound * 2 }
    ];

    for (var i = 0; i < sides.length; i++) {
      var s = sides[i];
      var m = new THREE.Mesh(new THREE.BoxGeometry(s.w, wallH, s.d), railMat);
      m.position.set(s.x, wallH * 0.5, s.z);
      m.receiveShadow = true;
      this.worldGroup.add(m);
      this.addBoxCollider(s.x, s.z, s.w, s.d, 'boundary');
    }
  };

  global.WorldBuilder = WorldBuilder;
})(window);
