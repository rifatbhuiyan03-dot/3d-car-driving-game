/**
 * Realistic 3D City Environment Builder
 * Detailed asphalt roads with bump mapping, raised sidewalks & curbs, architectural buildings,
 * suburban homes with driveways & porches, multi-layered trees, curved street lights, and Jersey barriers.
 */
(function (global) {
  'use strict';

  function WorldBuilder(scene) {
    this.scene = scene;
    this.staticColliders = [];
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
    this.asphaltBump = global.TextureFactory.createAsphaltBumpTexture();
    this.sidewalkTex = global.TextureFactory.createSidewalkTexture();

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
    this.scene.background = new THREE.Color(0xaad4f5);
    this.scene.fog = new THREE.FogExp2(0xc4dff4, 0.0018);

    // Realistic atmospheric daylight sky dome
    var skyGeo = new THREE.SphereGeometry(540, 28, 18);
    var skyCanvas = document.createElement('canvas');
    skyCanvas.width = 4;
    skyCanvas.height = 256;
    var sctx = skyCanvas.getContext('2d');
    var grad = sctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#1e40af');
    grad.addColorStop(0.28, '#3b82f6');
    grad.addColorStop(0.46, '#93c5fd');
    grad.addColorStop(0.54, '#e0f2fe');
    grad.addColorStop(0.60, '#fef3c7');
    grad.addColorStop(1, '#dbeafe');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 4, 256);
    var skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.encoding = THREE.sRGBEncoding;
    var skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false });
    this.worldGroup.add(new THREE.Mesh(skyGeo, skyMat));

    // Natural varied grass terrain
    var grassTex = global.TextureFactory.createGrassTexture();
    var groundGeo = new THREE.PlaneGeometry(580, 580);
    groundGeo.rotateX(-Math.PI / 2);
    var groundMat = new THREE.MeshStandardMaterial({
      map: grassTex,
      roughness: 0.96,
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
    var interMat = new THREE.MeshStandardMaterial({
      map: interTex,
      bumpMap: this.asphaltBump,
      bumpScale: 0.035,
      roughness: 0.78,
      metalness: 0.06
    });
    var interGeo = new THREE.PlaneGeometry(roadW, roadW);
    interGeo.rotateX(-Math.PI / 2);

    // Road segments between intersections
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
        var hMesh = new THREE.Mesh(hGeo, new THREE.MeshStandardMaterial({
          map: hTex,
          bumpMap: this.asphaltBump,
          bumpScale: 0.035,
          roughness: 0.78,
          metalness: 0.06
        }));
        hMesh.position.set(mid, 0.01, pos);
        hMesh.receiveShadow = true;
        this.worldGroup.add(hMesh);

        // Vertical segment along X = pos
        var vTex = TF.createRoadTexture(false, isRing);
        vTex.repeat.set(1, Math.max(1, Math.round(segLen / 16)));
        var vGeo = new THREE.PlaneGeometry(roadW, segLen);
        vGeo.rotateX(-Math.PI / 2);
        var vMesh = new THREE.Mesh(vGeo, new THREE.MeshStandardMaterial({
          map: vTex,
          bumpMap: this.asphaltBump,
          bumpScale: 0.035,
          roughness: 0.78,
          metalness: 0.06
        }));
        vMesh.position.set(pos, 0.01, mid);
        vMesh.receiveShadow = true;
        this.worldGroup.add(vMesh);
      }
    }

    // 5x5 Crosswalk Intersections
    for (var ix = 0; ix < lines.length; ix++) {
      for (var iz = 0; iz < lines.length; iz++) {
        var inter = new THREE.Mesh(interGeo, interMat);
        inter.position.set(lines[ix], 0.015, lines[iz]);
        inter.receiveShadow = true;
        this.worldGroup.add(inter);
      }
    }

    // Raised concrete sidewalks & curbs under city blocks
    var sidewalkMat = new THREE.MeshStandardMaterial({
      map: this.sidewalkTex,
      roughness: 0.88,
      metalness: 0.04
    });
    var curbTrimMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 });

    // Downtown NW, Downtown NE, Central Park SW concrete sidewalk pads (104m x 104m -> edges right at ±8m road curbs!)
    var padGeo = new THREE.BoxGeometry(102, 0.16, 102);
    var padCenters = [[-60, -60], [60, -60], [-60, 60]];
    for (var p = 0; p < padCenters.length; p++) {
      var pad = new THREE.Mesh(padGeo, sidewalkMat);
      pad.position.set(padCenters[p][0], 0.06, padCenters[p][1]);
      pad.receiveShadow = true;
      this.worldGroup.add(pad);
    }

    // Sidewalk strips framing Suburban & Outer blocks
    var stripLong = new THREE.BoxGeometry(2.2, 0.14, 224);
    var stripOffsets = [-129.1, -110.9, -9.1, 9.1, 110.9, 129.1];
    for (var s = 0; s < stripOffsets.length; s++) {
      // Skip Parking Plaza driveway aprons
      if (stripOffsets[s] === 9.1) continue;
      var st = new THREE.Mesh(stripLong, curbTrimMat);
      st.position.set(stripOffsets[s], 0.05, -60);
      st.receiveShadow = true;
      this.worldGroup.add(st);
    }
  };

  WorldBuilder.prototype.buildParkingPlaza = function () {
    var parkTex = global.TextureFactory.createParkingLotTexture();
    var lotGeo = new THREE.PlaneGeometry(88, 88);
    lotGeo.rotateX(-Math.PI / 2);
    var lotMat = new THREE.MeshStandardMaterial({
      map: parkTex,
      bumpMap: this.asphaltBump,
      bumpScale: 0.03,
      roughness: 0.80,
      metalness: 0.05
    });
    var lot = new THREE.Mesh(lotGeo, lotMat);
    lot.position.set(60, 0.02, 60);
    lot.receiveShadow = true;
    this.worldGroup.add(lot);

    // Flush entry aprons connecting Parking Plaza to x=0 and z=0 avenues
    var apronMat = new THREE.MeshStandardMaterial({
      color: 0x262b33,
      bumpMap: this.asphaltBump,
      bumpScale: 0.03,
      roughness: 0.82
    });
    var westApron = new THREE.Mesh(new THREE.PlaneGeometry(10, 28).rotateX(-Math.PI / 2), apronMat);
    westApron.position.set(12, 0.018, 60);
    westApron.receiveShadow = true;
    var northApron = new THREE.Mesh(new THREE.PlaneGeometry(28, 10).rotateX(-Math.PI / 2), apronMat);
    northApron.position.set(60, 0.018, 12);
    northApron.receiveShadow = true;
    this.worldGroup.add(westApron, northApron);

    // Concrete perimeter curbs (leaving West & North driveways wide open)
    var curbMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.8 });
    var curbs = [
      { x: 60, z: 105, w: 90, d: 1.5 },
      { x: 105, z: 60, w: 1.5, d: 90 },
      { x: 30, z: 15, w: 30, d: 1.5 },
      { x: 90, z: 15, w: 30, d: 1.5 },
      { x: 15, z: 30, w: 1.5, d: 30 },
      { x: 15, z: 90, w: 1.5, d: 30 }
    ];
    for (var i = 0; i < curbs.length; i++) {
      var c = curbs[i];
      var m = new THREE.Mesh(new THREE.BoxGeometry(c.w, 0.42, c.d), curbMat);
      m.position.set(c.x, 0.21, c.z);
      m.castShadow = true;
      m.receiveShadow = true;
      this.worldGroup.add(m);
      this.addBoxCollider(c.x, c.z, c.w, c.d, 'curb');
    }

    // Concrete wheel-stop blocks in outer parking stalls
    var stopMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75 });
    var stopGeo = new THREE.BoxGeometry(3.2, 0.16, 0.35);
    for (var sx = 28; sx <= 92; sx += 8) {
      var sNorth = new THREE.Mesh(stopGeo, stopMat);
      sNorth.position.set(sx, 0.09, 21.5);
      var sSouth = new THREE.Mesh(stopGeo, stopMat);
      sSouth.position.set(sx, 0.09, 98.5);
      this.worldGroup.add(sNorth, sSouth);
    }

    // Parking attendant booth in NE corner
    this.createBuilding(96, 26, 7, 7, 4.5, '#475569', '#38bdf8', 1, 2);
  };

  WorldBuilder.prototype.createBuilding = function (x, z, w, d, h, baseHex, winHex, rows, cols) {
    var tex = global.TextureFactory.createBuildingFacadeTexture(baseHex, winHex, rows || 7, cols || 4);
    var sideMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.38,
      metalness: 0.32
    });
    var trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.35 });
    var lobbyGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      roughness: 0.12,
      metalness: 0.4,
      clearcoat: 0.8
    });

    // Ground-floor podium (first 4m)
    var podiumH = Math.min(4.2, h * 0.35);
    var podium = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, podiumH, d + 0.6), trimMat);
    podium.position.set(x, podiumH * 0.5, z);
    podium.castShadow = true;
    podium.receiveShadow = true;
    this.worldGroup.add(podium);

    // Lobby storefront glass band
    var storefront = new THREE.Mesh(new THREE.BoxGeometry(w + 0.72, podiumH * 0.68, d + 0.72), lobbyGlassMat);
    storefront.position.set(x, podiumH * 0.44, z);
    this.worldGroup.add(storefront);

    // Main architectural shaft
    var shaftH = Math.max(2, h - podiumH);
    var mats = [sideMat, sideMat, trimMat, trimMat, sideMat, sideMat];
    var mesh = new THREE.Mesh(new THREE.BoxGeometry(w, shaftH, d), mats);
    mesh.position.set(x, podiumH + shaftH * 0.5, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.worldGroup.add(mesh);

    // Corner architectural pilasters & rooftop parapet cornice
    var cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 0.75, d + 0.7), trimMat);
    cornice.position.set(x, h + 0.35, z);
    cornice.castShadow = true;
    this.worldGroup.add(cornice);

    // Upper setback penthouse tier + HVAC & spire on taller towers
    if (h >= 20) {
      var tierH = 4.2;
      var tier = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, tierH, d * 0.68), mats);
      tier.position.set(x, h + tierH * 0.5, z);
      tier.castShadow = true;
      this.worldGroup.add(tier);

      var cap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.36, 1.4, d * 0.36), trimMat);
      cap.position.set(x, h + tierH + 0.7, z);
      cap.castShadow = true;
      this.worldGroup.add(cap);

      if (h >= 30) {
        var spire = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.25, 6.5, 8), trimMat);
        spire.position.set(x, h + tierH + 4.4, z);
        this.worldGroup.add(spire);
      }
    }

    this.addBoxCollider(x, z, w + 0.6, d + 0.6, 'building');
    this.buildingsForMap.push({ x: x, z: z, w: w, d: d, color: baseHex });
  };

  WorldBuilder.prototype.createHouse = function (x, z, w, d, wallColor, roofColor) {
    var wallH = 4.2;
    var wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.84 });
    var trimMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
    var roofTex = global.TextureFactory.createRoofShingleTexture(roofColor);
    var roofMat = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.78 });

    var body = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), wallMat);
    body.position.set(x, wallH * 0.5, z);
    body.castShadow = true;
    body.receiveShadow = true;
    this.worldGroup.add(body);

    // Overhanging pitched roof + chimney
    var roofH = 2.8;
    var roofGeo = new THREE.ConeGeometry(Math.max(w, d) * 0.82, roofH, 4);
    roofGeo.rotateY(Math.PI / 4);
    var roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.set(x, wallH + roofH * 0.5 - 0.1, z);
    roof.castShadow = true;
    this.worldGroup.add(roof);

    var chimney = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 2.6, 1.1),
      new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.88 })
    );
    chimney.position.set(x + w * 0.26, wallH + 1.5, z - d * 0.2);
    chimney.castShadow = true;
    this.worldGroup.add(chimney);

    // Front porch overhang + pillars + recessed windows + garage door
    var porchRoof = new THREE.Mesh(new THREE.BoxGeometry(w * 0.48, 0.25, 2.2), roofMat);
    porchRoof.position.set(x - w * 0.14, 2.8, z + d * 0.5 + 1.0);
    porchRoof.castShadow = true;
    var p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.7, 8), trimMat);
    p1.position.set(x - w * 0.34, 1.35, z + d * 0.5 + 1.85);
    var p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.7, 8), trimMat);
    p2.position.set(x + w * 0.06, 1.35, z + d * 0.5 + 1.85);
    this.worldGroup.add(porchRoof, p1, p2);

    var winMat = new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.6, clearcoat: 0.8 });
    var doorMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.72 });
    var door = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.2, 0.15), doorMat);
    door.position.set(x - w * 0.14, 1.1, z + d * 0.5 + 0.06);
    var garage = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.4, 0.16), trimMat);
    garage.position.set(x + w * 0.24, 1.2, z + d * 0.5 + 0.06);
    var win1 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.25, 0.15), winMat);
    win1.position.set(x - w * 0.34, 2.3, z + d * 0.5 + 0.06);
    var win2 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.25, 0.15), winMat);
    win2.position.set(x + w * 0.24, 2.9, z + d * 0.5 + 0.06);
    this.worldGroup.add(door, garage, win1, win2);

    // Concrete driveway pad
    var driveDir = x < 0 ? 1 : -1;
    var drive = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 5.2).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9 })
    );
    drive.position.set(x + driveDir * (w * 0.5 + 6), 0.015, z + d * 0.2);
    drive.receiveShadow = true;
    this.worldGroup.add(drive);

    this.addBoxCollider(x, z, w, d, 'house');
    this.buildingsForMap.push({ x: x, z: z, w: w, d: d, color: roofColor });
  };

  WorldBuilder.prototype.createTree = function (x, z, scale, isPine) {
    var s = scale || 1;
    var trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.94 });
    var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * s, 0.42 * s, 2.8 * s, 8), trunkMat);
    trunk.position.set(x, 1.4 * s, z);
    trunk.castShadow = true;
    this.worldGroup.add(trunk);

    if (isPine) {
      var pineMat1 = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.88 });
      var pineMat2 = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.86 });
      var c1 = new THREE.Mesh(new THREE.ConeGeometry(2.2 * s, 3.2 * s, 9), pineMat1);
      c1.position.set(x, 3.3 * s, z);
      c1.castShadow = true;
      var c2 = new THREE.Mesh(new THREE.ConeGeometry(1.7 * s, 2.8 * s, 9), pineMat2);
      c2.position.set(x, 4.9 * s, z);
      c2.castShadow = true;
      var c3 = new THREE.Mesh(new THREE.ConeGeometry(1.1 * s, 2.2 * s, 9), pineMat2);
      c3.position.set(x, 6.3 * s, z);
      c3.castShadow = true;
      this.worldGroup.add(c1, c2, c3);
    } else {
      // Multi-cluster natural broadleaf canopy
      var f1 = new THREE.MeshStandardMaterial({ color: 0x2d6a3e, roughness: 0.88 });
      var f2 = new THREE.MeshStandardMaterial({ color: 0x3b8248, roughness: 0.86 });
      var mainCrown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9 * s, 1), f1);
      mainCrown.position.set(x, 4.0 * s, z);
      mainCrown.castShadow = true;
      var subA = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35 * s, 1), f2);
      subA.position.set(x - 0.95 * s, 3.5 * s, z + 0.65 * s);
      subA.castShadow = true;
      var subB = new THREE.Mesh(new THREE.DodecahedronGeometry(1.25 * s, 1), f2);
      subB.position.set(x + 0.9 * s, 3.6 * s, z - 0.7 * s);
      subB.castShadow = true;
      this.worldGroup.add(mainCrown, subA, subB);
    }

    this.addBoxCollider(x, z, 1.0 * s, 1.0 * s, 'tree');
  };

  WorldBuilder.prototype.createShrub = function (x, z, scale) {
    var s = scale || 1;
    var mat = new THREE.MeshStandardMaterial({ color: 0x2f703b, roughness: 0.9 });
    var bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85 * s, 1), mat);
    bush.scale.set(1.2, 0.75, 1.2);
    bush.position.set(x, 0.45 * s, z);
    bush.castShadow = true;
    this.worldGroup.add(bush);
  };

  WorldBuilder.prototype.buildDowntownDistrict = function () {
    // NW Block (-106..-14, -106..-14)
    this.createBuilding(-82, -82, 22, 22, 34, '#334155', '#38bdf8', 11, 5);
    this.createBuilding(-40, -82, 20, 18, 26, '#475569', '#bae6fd', 9, 4);
    this.createBuilding(-82, -38, 18, 22, 22, '#3f3f46', '#93c5fd', 8, 4);
    this.createBuilding(-38, -38, 22, 20, 30, '#1e3a8a', '#e0f2fe', 10, 5);

    // NE Block (14..106, -106..-14)
    this.createBuilding(38, -82, 20, 22, 28, '#475569', '#fde68a', 9, 4);
    this.createBuilding(82, -82, 24, 20, 38, '#1e293b', '#38bdf8', 12, 5);
    this.createBuilding(38, -38, 18, 18, 20, '#52525b', '#a5f3fc', 7, 4);
    this.createBuilding(82, -38, 22, 22, 25, '#0f766e', '#e0f2fe', 8, 4);

    // Street plaza trees & planters
    this.createTree(-60, -60, 1.15, false);
    this.createTree(60, -60, 1.15, true);
    this.createShrub(-56, -60, 1.0);
    this.createShrub(64, -60, 1.0);
  };

  WorldBuilder.prototype.buildCentralPark = function () {
    // SW Block (-106..-14, 14..106)
    var lawn = new THREE.Mesh(
      new THREE.PlaneGeometry(88, 88).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: global.TextureFactory.createGrassTexture(), roughness: 0.94 })
    );
    lawn.position.set(-60, 0.15, 60);
    lawn.receiveShadow = true;
    this.worldGroup.add(lawn);

    // Cross park footpath
    var pathMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.88 });
    var pH = new THREE.Mesh(new THREE.PlaneGeometry(88, 5).rotateX(-Math.PI / 2), pathMat);
    pH.position.set(-60, 0.16, 60);
    var pV = new THREE.Mesh(new THREE.PlaneGeometry(5, 88).rotateX(-Math.PI / 2), pathMat);
    pV.position.set(-60, 0.16, 60);
    this.worldGroup.add(pH, pV);

    // Central Granite Fountain
    var stoneMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 });
    var waterMat = new THREE.MeshPhysicalMaterial({ color: 0x0284c7, roughness: 0.08, metalness: 0.25, clearcoat: 1.0 });
    var basin = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.2, 0.95, 28), stoneMat);
    basin.position.set(-60, 0.55, 60);
    basin.castShadow = true;
    basin.receiveShadow = true;
    var water = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.6, 0.68, 28), waterMat);
    water.position.set(-60, 0.72, 60);
    var spire = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.8, 3.8, 16), stoneMat);
    spire.position.set(-60, 2.3, 60);
    spire.castShadow = true;
    this.worldGroup.add(basin, water, spire);
    this.addBoxCollider(-60, 60, 17, 17, 'fountain');

    var treeCoords = [
      [-92, 28], [-68, 24], [-28, 28],
      [-92, 68], [-28, 52],
      [-92, 92], [-52, 96], [-28, 92]
    ];
    for (var i = 0; i < treeCoords.length; i++) {
      this.createTree(treeCoords[i][0], treeCoords[i][1], 1.15, i % 2 === 0);
      this.createShrub(treeCoords[i][0] + 3.2, treeCoords[i][1] - 2.0, 0.9);
    }
  };

  WorldBuilder.prototype.buildSuburbanDistricts = function () {
    var houseColors = [0xfef3c7, 0xe2e8f0, 0xfce7f3, 0xdcfce7, 0xf1f5f9];
    var roofColors = ['#991b1b', '#1e3a8a', '#115e59', '#78350f', '#334155'];

    var zPositions = [-84, -42, 42, 84];
    for (var i = 0; i < zPositions.length; i++) {
      this.createHouse(-164, zPositions[i], 14, 11, houseColors[i % 5], roofColors[i % 5]);
      this.createTree(-144, zPositions[i] + 11, 1.0, i % 2 === 0);
      this.createTree(-182, zPositions[i] - 11, 1.1, i % 2 === 1);
      this.createShrub(-148, zPositions[i] - 6, 0.85);
    }

    for (var j = 0; j < zPositions.length; j++) {
      this.createHouse(164, zPositions[j], 14, 11, houseColors[(j + 2) % 5], roofColors[(j + 1) % 5]);
      this.createTree(144, zPositions[j] - 11, 1.0, j % 2 === 1);
      this.createTree(182, zPositions[j] + 11, 1.1, j % 2 === 0);
      this.createShrub(148, zPositions[j] + 6, 0.85);
    }
  };

  WorldBuilder.prototype.buildOuterSkylineAndProvingEdges = function () {
    this.createBuilding(-162, -162, 24, 22, 24, '#334155', '#bae6fd', 8, 4);
    this.createBuilding(-75, -162, 24, 22, 32, '#1e293b', '#38bdf8', 10, 5);
    this.createBuilding(-35, -162, 20, 20, 22, '#475569', '#7dd3fc', 7, 4);
    this.createBuilding(45, -162, 26, 22, 36, '#0f172a', '#38bdf8', 11, 5);
    this.createBuilding(88, -162, 20, 20, 24, '#3f3f46', '#fde68a', 8, 4);
    this.createBuilding(162, -162, 24, 22, 28, '#1e3a8a', '#e0f2fe', 9, 5);

    this.createBuilding(-162, 162, 26, 20, 11, '#475569', '#94a3b8', 3, 4);
    this.createBuilding(-65, 162, 28, 18, 9, '#64748b', '#cbd5e1', 3, 5);
    this.createBuilding(65, 162, 28, 18, 9, '#475569', '#cbd5e1', 3, 5);
    this.createBuilding(162, 162, 26, 20, 12, '#334155', '#fbbf24', 3, 4);

    this.createTree(-25, 158, 1.15, true);
    this.createTree(25, 158, 1.15, false);
    this.createTree(-98, 158, 1.1, false);
    this.createTree(98, 158, 1.1, true);
  };

  WorldBuilder.prototype.createStreetLight = function (x, z, rotY) {
    var group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = rotY || 0;

    var poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.78, roughness: 0.28 });
    var base = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.26, 0.55, 10), poleMat);
    base.position.y = 0.275;
    var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 6.2, 10), poleMat);
    pole.position.y = 3.1;
    pole.castShadow = true;

    // Angled gooseneck arm
    var arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 2.1, 8), poleMat);
    arm.rotation.z = -Math.PI / 2.35;
    arm.position.set(0.95, 6.32, 0);

    var hood = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.14, 0.42), poleMat);
    hood.position.set(1.9, 6.52, 0);

    var bulb = new THREE.Mesh(
      new THREE.BoxGeometry(0.70, 0.08, 0.32),
      new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 1.5 })
    );
    bulb.position.set(1.9, 6.44, 0);

    group.add(base, pole, arm, hood, bulb);
    this.worldGroup.add(group);
    this.addBoxCollider(x, z, 0.55, 0.55, 'pole');
  };

  WorldBuilder.prototype.createTrafficSign = function (x, z, kind, rotY) {
    var group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = rotY || 0;

    var poleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.75, roughness: 0.35 });
    var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 3.1, 10), poleMat);
    pole.position.y = 1.55;
    pole.castShadow = true;

    // Aluminum sign backing plate
    var backPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.04, kind === 'stop' ? 8 : 20), poleMat);
    backPlate.rotation.x = Math.PI / 2;
    backPlate.position.set(0, 2.85, 0.04);

    var tex = global.TextureFactory.createSignTexture(kind);
    var signMat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.32, metalness: 0.1 });
    var board = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 1.12), signMat);
    board.position.set(0, 2.85, 0.07);

    group.add(pole, backPlate, board);
    this.worldGroup.add(group);
    this.addBoxCollider(x, z, 0.45, 0.45, 'sign');
  };

  WorldBuilder.prototype.buildStreetLightsAndSigns = function () {
    var spots = [-95, -55, -25, 25, 55, 95];
    for (var i = 0; i < spots.length; i++) {
      this.createStreetLight(-9.5, spots[i], 0);
      if (spots[i] !== 55) {
        this.createStreetLight(9.5, spots[i], Math.PI);
      }
      this.createStreetLight(spots[i], -9.5, -Math.PI / 2);
      if (spots[i] !== 55) {
        this.createStreetLight(spots[i], 9.5, Math.PI / 2);
      }
    }

    this.createTrafficSign(-10, -14, 'stop', 0);
    this.createTrafficSign(10, 14, 'stop', Math.PI);
    this.createTrafficSign(-14, 10, 'speed', Math.PI / 2);
    this.createTrafficSign(14, -10, 'speed', -Math.PI / 2);
    this.createTrafficSign(-10, -106, 'arrow', 0);
    this.createTrafficSign(106, -10, 'arrow', -Math.PI / 2);
  };

  WorldBuilder.prototype.buildPerimeterGuardrails = function () {
    var bound = 216;
    var wallH = 1.4;
    var railTex = global.TextureFactory.createBarrierTexture();
    railTex.wrapS = THREE.RepeatWrapping;
    railTex.repeat.set(95, 1);
    var railMat = new THREE.MeshStandardMaterial({ map: railTex, roughness: 0.72 });

    var sides = [
      { x: 0, z: -bound, w: bound * 2, d: 1.8 },
      { x: 0, z: bound, w: bound * 2, d: 1.8 },
      { x: -bound, z: 0, w: 1.8, d: bound * 2 },
      { x: bound, z: 0, w: 1.8, d: bound * 2 }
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
