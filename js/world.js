/**
 * Realistic 3D City Environment Builder (Restored Original City Grid)
 * Features architectural LOD buildings (residential balconies, brick/concrete/glass/metal,
 * recessed lobby entrances, rooftops), 3D traffic lights, raised concrete sidewalks & curbs,
 * InstancedMesh streetlights & trees, Parking Plaza, Central Park, and realistic daylight sky.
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

    this._treePlacements = [];
    this._lightPlacements = [];
    this.trafficSignals = [];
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

  WorldBuilder.prototype.build = function (quality) {
    this.quality = quality || 'high';
    this.asphaltBump = global.TextureFactory.createAsphaltBumpTexture();
    this.sidewalkTex = global.TextureFactory.createSidewalkTexture();

    this.buildSkyAndGround();
    this.buildRoadNetwork();
    this.buildParkingPlaza();
    this.buildDowntownDistrict();
    this.buildCentralPark();
    this.buildSuburbanDistricts();
    this.buildOuterSkylineAndProvingEdges();
    this.buildStreetLightsAndTrafficSignals();
    this.buildInstancedStreetLights();
    this.buildInstancedTrees();
    this.buildPerimeterGuardrails();
  };

  WorldBuilder.prototype.buildSkyAndGround = function () {
    this.scene.background = new THREE.Color(0x9ab8d4);
    this.scene.fog = new THREE.FogExp2(0xc2d4e4, 0.0020);

    var skyGeo = new THREE.SphereGeometry(540, 24, 16);
    var c = document.createElement('canvas');
    c.width = 4;
    c.height = 128;
    var ctx = c.getContext('2d');
    var grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#2c5282');
    grad.addColorStop(0.32, '#5a8bbd');
    grad.addColorStop(0.49, '#a5c4de');
    grad.addColorStop(0.56, '#dce6ee');
    grad.addColorStop(1, '#e2e8f0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4, 128);

    var skyTex = new THREE.CanvasTexture(c);
    skyTex.encoding = THREE.sRGBEncoding;
    this.worldGroup.add(new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })));

    var grassTex = global.TextureFactory.createGrassTexture();
    var groundGeo = new THREE.PlaneGeometry(560, 560);
    groundGeo.rotateX(-Math.PI / 2);
    var ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.96, metalness: 0.0 }));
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
      bumpScale: 0.032,
      roughness: 0.80,
      metalness: 0.05
    });
    var interGeo = new THREE.PlaneGeometry(roadW, roadW);
    interGeo.rotateX(-Math.PI / 2);

    for (var i = 0; i < lines.length; i++) {
      var pos = lines[i];
      var isRing = Math.abs(pos) === 200;

      for (var j = 0; j < lines.length - 1; j++) {
        var a = lines[j];
        var b = lines[j + 1];
        var segLen = (b - a) - roadW;
        var mid = (a + b) * 0.5;

        var hTex = TF.createRoadTexture(true, isRing);
        hTex.repeat.set(Math.max(1, Math.round(segLen / 16)), 1);
        var hMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(segLen, roadW).rotateX(-Math.PI / 2),
          new THREE.MeshStandardMaterial({ map: hTex, bumpMap: this.asphaltBump, bumpScale: 0.032, roughness: 0.80, metalness: 0.05 })
        );
        hMesh.position.set(mid, 0.01, pos);
        hMesh.receiveShadow = true;
        this.worldGroup.add(hMesh);

        var vTex = TF.createRoadTexture(false, isRing);
        vTex.repeat.set(1, Math.max(1, Math.round(segLen / 16)));
        var vMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(roadW, segLen).rotateX(-Math.PI / 2),
          new THREE.MeshStandardMaterial({ map: vTex, bumpMap: this.asphaltBump, bumpScale: 0.032, roughness: 0.80, metalness: 0.05 })
        );
        vMesh.position.set(pos, 0.01, mid);
        vMesh.receiveShadow = true;
        this.worldGroup.add(vMesh);
      }
    }

    for (var ix = 0; ix < lines.length; ix++) {
      for (var iz = 0; iz < lines.length; iz++) {
        var inter = new THREE.Mesh(interGeo, interMat);
        inter.position.set(lines[ix], 0.015, lines[iz]);
        inter.receiveShadow = true;
        this.worldGroup.add(inter);
      }
    }

    // Raised concrete sidewalks & curbs under main city blocks
    var sidewalkMat = new THREE.MeshStandardMaterial({ map: this.sidewalkTex, roughness: 0.90, metalness: 0.03 });
    var padGeo = new THREE.BoxGeometry(102, 0.16, 102);
    var padCenters = [[-60, -60], [60, -60], [-60, 60]];
    for (var p = 0; p < padCenters.length; p++) {
      var pad = new THREE.Mesh(padGeo, sidewalkMat);
      pad.position.set(padCenters[p][0], 0.06, padCenters[p][1]);
      pad.receiveShadow = true;
      this.worldGroup.add(pad);
    }

    // Concrete sidewalk curb strips along outer blocks
    var curbMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.88 });
    var stripGeo = new THREE.BoxGeometry(2.4, 0.14, 224);
    var stripXs = [-129.2, -110.8, -9.2, 110.8, 129.2];
    for (var s = 0; s < stripXs.length; s++) {
      var st = new THREE.Mesh(stripGeo, curbMat);
      st.position.set(stripXs[s], 0.05, -60);
      st.receiveShadow = true;
      this.worldGroup.add(st);
    }
  };

  WorldBuilder.prototype.buildParkingPlaza = function () {
    var parkTex = global.TextureFactory.createParkingLotTexture();
    var lot = new THREE.Mesh(
      new THREE.PlaneGeometry(88, 88).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: parkTex, bumpMap: this.asphaltBump, bumpScale: 0.025, roughness: 0.82 })
    );
    lot.position.set(60, 0.02, 60);
    lot.receiveShadow = true;
    this.worldGroup.add(lot);

    var apronMat = new THREE.MeshStandardMaterial({ color: 0x1b1f25, bumpMap: this.asphaltBump, bumpScale: 0.025, roughness: 0.84 });
    var westApron = new THREE.Mesh(new THREE.PlaneGeometry(10, 28).rotateX(-Math.PI / 2), apronMat);
    westApron.position.set(12, 0.018, 60);
    westApron.receiveShadow = true;
    var northApron = new THREE.Mesh(new THREE.PlaneGeometry(28, 10).rotateX(-Math.PI / 2), apronMat);
    northApron.position.set(60, 0.018, 12);
    northApron.receiveShadow = true;
    this.worldGroup.add(westApron, northApron);

    var curbMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.85 });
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

    var stopMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.8 });
    var stopGeo = new THREE.BoxGeometry(3.0, 0.16, 0.35);
    for (var sx = 28; sx <= 92; sx += 8) {
      var sN = new THREE.Mesh(stopGeo, stopMat);
      sN.position.set(sx, 0.09, 21.5);
      var sS = new THREE.Mesh(stopGeo, stopMat);
      sS.position.set(sx, 0.09, 98.5);
      this.worldGroup.add(sN, sS);
    }

    // Parking attendant kiosk
    this.createArchitecturalBuilding(96, 26, 7.5, 7.5, 4.8, 'glass', '#3b424c', 1, 2, false);
  };

  /**
   * Builds realistic multi-material architectural buildings with THREE.LOD:
   * - Recessed lobby podium, glass entrance doors & cantilevered steel canopy
   * - Brick/Concrete/Curtain-wall textured upper floors with structural pilasters
   * - 3D projecting balconies with tinted glass railings on residential towers
   * - Parapet rooftops with HVAC chillers, vents, and penthouse bulkheads
   */
  WorldBuilder.prototype.createArchitecturalBuilding = function (x, z, w, d, h, kind, baseHex, rows, cols, hasBalconies) {
    var tex = global.TextureFactory.createArchitecturalFacadeTexture(
      kind === 'brick' ? 'brick' : 'concrete',
      baseHex,
      'rgba(203, 213, 225, 0.20)',
      rows || 7,
      cols || 4
    );

    var wallMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: kind === 'glass' ? 0.32 : 0.72,
      metalness: kind === 'glass' ? 0.42 : 0.12
    });
    var concreteMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.78, metalness: 0.12 });
    var darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.65 });
    var lobbyGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      roughness: 0.08,
      metalness: 0.3,
      clearcoat: 0.9,
      envMapIntensity: 1.4
    });
    var balconyGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e293b,
      roughness: 0.12,
      metalness: 0.25,
      transparent: true,
      opacity: 0.58
    });
    var roofMembraneMat = new THREE.MeshStandardMaterial({ color: 0x2b313a, roughness: 0.92 });

    var lod = new THREE.LOD();
    lod.position.set(x, 0, z);

    // ---- HIGH DETAIL LOD (< 150m) ----
    var hi = new THREE.Group();

    var podiumH = Math.min(4.4, h * 0.38);
    var shaftH = Math.max(2, h - podiumH);
    var podium = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, podiumH, d + 0.6), concreteMat);
    podium.position.y = podiumH * 0.5;
    podium.castShadow = true;
    podium.receiveShadow = true;
    hi.add(podium);

    // Ground-floor glass storefront + recessed entrance doors & steel awning canopy
    var storefront = new THREE.Mesh(new THREE.BoxGeometry(w + 0.68, podiumH * 0.72, d + 0.68), lobbyGlassMat);
    storefront.position.y = podiumH * 0.44;
    hi.add(storefront);

    var canopy = new THREE.Mesh(new THREE.BoxGeometry(w * 0.48, 0.16, 2.2), darkMetalMat);
    canopy.position.set(0, podiumH * 0.78, d * 0.5 + 1.1);
    canopy.castShadow = true;
    var doorFrame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.8, 0.2), darkMetalMat);
    doorFrame.position.set(0, 1.4, d * 0.5 + 0.34);
    var doorGlass = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.5, 0.24), lobbyGlassMat);
    doorGlass.position.set(0, 1.35, d * 0.5 + 0.36);
    var steps = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.22, 1.4), concreteMat);
    steps.position.set(0, 0.11, d * 0.5 + 0.7);
    hi.add(canopy, doorFrame, doorGlass, steps);

    // Main upper facade shaft
    var shaftMats = [wallMat, wallMat, roofMembraneMat, concreteMat, wallMat, wallMat];
    var shaft = new THREE.Mesh(new THREE.BoxGeometry(w, shaftH, d), shaftMats);
    shaft.position.y = podiumH + shaftH * 0.5;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    hi.add(shaft);

    // Vertical structural corner pilasters
    var pilGeo = new THREE.BoxGeometry(0.65, shaftH + 0.4, 0.65);
    var pilCorners = [
      [-w * 0.5, -d * 0.5], [w * 0.5, -d * 0.5],
      [-w * 0.5, d * 0.5], [w * 0.5, d * 0.5]
    ];
    for (var pc = 0; pc < pilCorners.length; pc++) {
      var pil = new THREE.Mesh(pilGeo, concreteMat);
      pil.position.set(pilCorners[pc][0], podiumH + shaftH * 0.5, pilCorners[pc][1]);
      hi.add(pil);
    }

    // 3D Projecting Balconies for Residential Apartment Buildings
    if (hasBalconies && shaftH > 8) {
      var floorStep = 3.6;
      var slabGeo = new THREE.BoxGeometry(w * 0.32, 0.22, 1.5);
      var railGeo = new THREE.BoxGeometry(w * 0.32, 0.95, 0.08);
      for (var by = podiumH + 2.8; by < h - 1.5; by += floorStep) {
        for (var bx = -1; bx <= 1; bx += 2) {
          var ox = bx * (w * 0.26);
          // Front & Back balconies
          var slabF = new THREE.Mesh(slabGeo, concreteMat);
          slabF.position.set(ox, by, d * 0.5 + 0.72);
          slabF.castShadow = true;
          var railF = new THREE.Mesh(railGeo, balconyGlassMat);
          railF.position.set(ox, by + 0.55, d * 0.5 + 1.42);

          var slabB = new THREE.Mesh(slabGeo, concreteMat);
          slabB.position.set(ox, by, -d * 0.5 - 0.72);
          var railB = new THREE.Mesh(railGeo, balconyGlassMat);
          railB.position.set(ox, by + 0.55, -d * 0.5 - 1.42);
          hi.add(slabF, railF, slabB, railB);
        }
      }
    }

    // Realistic Rooftop Parapet, Penthouse Bulkhead & HVAC Chillers
    var parapetF = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.85, 0.4), concreteMat);
    parapetF.position.set(0, h + 0.4, d * 0.5);
    var parapetB = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.85, 0.4), concreteMat);
    parapetB.position.set(0, h + 0.4, -d * 0.5);
    var parapetL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.85, d), concreteMat);
    parapetL.position.set(-w * 0.5, h + 0.4, 0);
    var parapetR = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.85, d), concreteMat);
    parapetR.position.set(w * 0.5, h + 0.4, 0);
    hi.add(parapetF, parapetB, parapetL, parapetR);

    if (h >= 16) {
      var mechH = 3.2;
      var mech = new THREE.Mesh(new THREE.BoxGeometry(w * 0.52, mechH, d * 0.52), concreteMat);
      mech.position.y = h + mechH * 0.5;
      mech.castShadow = true;
      var hvac = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 2.2), darkMetalMat);
      hvac.position.set(w * 0.16, h + mechH + 0.7, -d * 0.12);
      hi.add(mech, hvac);
    }

    // ---- LOW DETAIL LOD (>= 155m) ----
    var lo = new THREE.Group();
    var simpleTower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), shaftMats);
    simpleTower.position.y = h * 0.5;
    lo.add(simpleTower);

    lod.addLevel(hi, 0);
    lod.addLevel(lo, 155);
    this.worldGroup.add(lod);

    this.addBoxCollider(x, z, w + 0.8, d + 0.8, 'building');
    this.buildingsForMap.push({ x: x, z: z, w: w, d: d, color: baseHex });
  };

  WorldBuilder.prototype.createHouse = function (x, z, w, d, wallColorHex, roofColorHex) {
    var wallH = 4.4;
    var facadeTex = global.TextureFactory.createArchitecturalFacadeTexture('brick', wallColorHex, 'rgba(226,232,240,0.22)', 2, 3);
    var wallMat = new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.86 });
    var plinthMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 });
    var trimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 });
    var roofTex = global.TextureFactory.createRoofShingleTexture(roofColorHex);
    var roofMat = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.82 });

    var g = new THREE.Group();
    g.position.set(x, 0, z);

    var plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.5, d + 0.3), plinthMat);
    plinth.position.y = 0.25;
    var body = new THREE.Mesh(new THREE.BoxGeometry(w, wallH - 0.5, d), wallMat);
    body.position.y = 0.5 + (wallH - 0.5) * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(plinth, body);

    var roofH = 2.9;
    var roofGeo = new THREE.ConeGeometry(Math.max(w, d) * 0.82, roofH, 4);
    roofGeo.rotateY(Math.PI / 4);
    var roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = wallH + roofH * 0.5 - 0.1;
    roof.castShadow = true;
    g.add(roof);

    var chimney = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.4, 1.0), new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.88 }));
    chimney.position.set(w * 0.24, wallH + 1.4, -d * 0.18);
    g.add(chimney);

    // Front porch canopy, steps, wood door & garage
    var porch = new THREE.Mesh(new THREE.BoxGeometry(w * 0.42, 0.22, 2.1), roofMat);
    porch.position.set(-w * 0.18, 2.75, d * 0.5 + 1.0);
    var p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.6, 8), trimMat);
    p1.position.set(-w * 0.35, 1.3, d * 0.5 + 1.8);
    var p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.6, 8), trimMat);
    p2.position.set(-w * 0.01, 1.3, d * 0.5 + 1.8);
    var door = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.2, 0.16), new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.72 }));
    door.position.set(-w * 0.18, 1.15, d * 0.5 + 0.05);
    var garage = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.3, 0.16), trimMat);
    garage.position.set(w * 0.24, 1.25, d * 0.5 + 0.05);
    g.add(porch, p1, p2, door, garage);

    // Driveway pad toward street
    var driveDir = x < 0 ? 1 : -1;
    var drive = new THREE.Mesh(new THREE.PlaneGeometry(14, 5.2).rotateX(-Math.PI / 2), plinthMat);
    drive.position.set(driveDir * (w * 0.5 + 6), 0.02, d * 0.2);
    drive.receiveShadow = true;
    g.add(drive);

    this.worldGroup.add(g);
    this.addBoxCollider(x, z, w, d, 'house');
    this.buildingsForMap.push({ x: x, z: z, w: w, d: d, color: roofColorHex });
  };

  WorldBuilder.prototype.createTree = function (x, z, scale, isPine) {
    this._treePlacements.push({ x: x, z: z, scale: scale || 1, isPine: !!isPine });
    this.addBoxCollider(x, z, 1.0 * (scale || 1), 1.0 * (scale || 1), 'tree');
  };

  WorldBuilder.prototype.buildInstancedTrees = function () {
    var list = this._treePlacements;
    if (list.length === 0) return;

    var trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3321, roughness: 0.94 });
    var pineMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(0x284d2c).convertSRGBToLinear(), roughness: 0.88 });
    var broadMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(0x3a6134).convertSRGBToLinear(), roughness: 0.88 });

    var pines = list.filter(function (t) { return t.isPine; });
    var broads = list.filter(function (t) { return !t.isPine; });
    var dummy = new THREE.Object3D();

    if (pines.length > 0) {
      var pTrunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.40, 2.8, 7), trunkMat, pines.length);
      var pCones1 = new THREE.InstancedMesh(new THREE.ConeGeometry(2.1, 3.6, 8), pineMat, pines.length);
      var pCones2 = new THREE.InstancedMesh(new THREE.ConeGeometry(1.5, 2.8, 8), pineMat, pines.length);
      pCones1.castShadow = (this.quality !== 'low');

      for (var i = 0; i < pines.length; i++) {
        var pt = pines[i];
        dummy.position.set(pt.x, 1.4 * pt.scale, pt.z);
        dummy.scale.set(pt.scale, pt.scale, pt.scale);
        dummy.updateMatrix();
        pTrunks.setMatrixAt(i, dummy.matrix);

        dummy.position.set(pt.x, 3.6 * pt.scale, pt.z);
        dummy.updateMatrix();
        pCones1.setMatrixAt(i, dummy.matrix);

        dummy.position.set(pt.x, 5.4 * pt.scale, pt.z);
        dummy.updateMatrix();
        pCones2.setMatrixAt(i, dummy.matrix);
      }
      pTrunks.instanceMatrix.needsUpdate = true;
      pCones1.instanceMatrix.needsUpdate = true;
      pCones2.instanceMatrix.needsUpdate = true;
      this.worldGroup.add(pTrunks, pCones1, pCones2);
    }

    if (broads.length > 0) {
      var bTrunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.38, 2.7, 7), trunkMat, broads.length);
      var bCrowns = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(2.0, 1), broadMat, broads.length);
      bCrowns.castShadow = (this.quality !== 'low');

      for (var j = 0; j < broads.length; j++) {
        var bt = broads[j];
        dummy.position.set(bt.x, 1.35 * bt.scale, bt.z);
        dummy.scale.set(bt.scale, bt.scale, bt.scale);
        dummy.updateMatrix();
        bTrunks.setMatrixAt(j, dummy.matrix);

        dummy.position.set(bt.x, 3.8 * bt.scale, bt.z);
        dummy.scale.set(bt.scale * 1.15, bt.scale * 0.92, bt.scale * 1.15);
        dummy.updateMatrix();
        bCrowns.setMatrixAt(j, dummy.matrix);
      }
      bTrunks.instanceMatrix.needsUpdate = true;
      bCrowns.instanceMatrix.needsUpdate = true;
      this.worldGroup.add(bTrunks, bCrowns);
    }
  };

  WorldBuilder.prototype.buildDowntownDistrict = function () {
    // NW Block (-106..-14, -106..-14): Mix of Realistic Residential Apartments & Commercial Glass Towers
    this.createArchitecturalBuilding(-82, -82, 22, 22, 34, 'glass', '#3b4859', 10, 5, false);
    this.createArchitecturalBuilding(-40, -82, 20, 18, 24, 'brick', '#7c4a3a', 7, 4, true);
    this.createArchitecturalBuilding(-82, -38, 18, 22, 21, 'brick', '#6b5b4d', 6, 4, true);
    this.createArchitecturalBuilding(-38, -38, 22, 20, 30, 'glass', '#2b394a', 9, 5, false);

    // NE Block (14..106, -106..-14)
    this.createArchitecturalBuilding(38, -82, 20, 22, 26, 'brick', '#68594e', 8, 4, true);
    this.createArchitecturalBuilding(82, -82, 24, 20, 38, 'glass', '#273444', 11, 5, false);
    this.createArchitecturalBuilding(38, -38, 18, 18, 19, 'concrete', '#525b66', 5, 4, true);
    this.createArchitecturalBuilding(82, -38, 22, 22, 25, 'brick', '#75463b', 7, 4, true);

    this.createTree(-60, -60, 1.1, false);
    this.createTree(60, -60, 1.1, true);
  };

  WorldBuilder.prototype.buildCentralPark = function () {
    var lawn = new THREE.Mesh(
      new THREE.PlaneGeometry(86, 86).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: global.TextureFactory.createGrassTexture(), roughness: 0.94 })
    );
    lawn.position.set(-60, 0.15, 60);
    lawn.receiveShadow = true;
    this.worldGroup.add(lawn);

    var pathMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.88 });
    var pH = new THREE.Mesh(new THREE.PlaneGeometry(86, 4.5).rotateX(-Math.PI / 2), pathMat);
    pH.position.set(-60, 0.16, 60);
    var pV = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 86).rotateX(-Math.PI / 2), pathMat);
    pV.position.set(-60, 0.16, 60);
    this.worldGroup.add(pH, pV);

    var stoneMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 });
    var waterMat = new THREE.MeshPhysicalMaterial({ color: 0x0369a1, roughness: 0.08, metalness: 0.25, clearcoat: 1.0 });
    var basin = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.2, 0.9, 24), stoneMat);
    basin.position.set(-60, 0.5, 60);
    basin.castShadow = true;
    basin.receiveShadow = true;
    var water = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.6, 0.65, 24), waterMat);
    water.position.set(-60, 0.68, 60);
    var spire = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.8, 3.8, 14), stoneMat);
    spire.position.set(-60, 2.2, 60);
    spire.castShadow = true;
    this.worldGroup.add(basin, water, spire);
    this.addBoxCollider(-60, 60, 17, 17, 'fountain');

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
    var houseColors = ['#8c5a47', '#9c8c78', '#7d4e3d', '#877f75', '#916351'];
    var roofColors = ['#3b2a26', '#2a3342', '#333b42', '#47362b', '#2d3748'];

    var zPositions = [-84, -42, 42, 84];
    for (var i = 0; i < zPositions.length; i++) {
      this.createHouse(-162, zPositions[i], 14, 11, houseColors[i % 5], roofColors[i % 5]);
      this.createTree(-142, zPositions[i] + 10, 1.0, i % 2 === 0);
      this.createTree(-180, zPositions[i] - 10, 1.1, i % 2 === 1);
    }

    for (var j = 0; j < zPositions.length; j++) {
      this.createHouse(162, zPositions[j], 14, 11, houseColors[(j + 2) % 5], roofColors[(j + 1) % 5]);
      this.createTree(142, zPositions[j] - 10, 1.0, j % 2 === 1);
      this.createTree(180, zPositions[j] + 10, 1.1, j % 2 === 0);
    }
  };

  WorldBuilder.prototype.buildOuterSkylineAndProvingEdges = function () {
    // North Skyline Row (z = -162)
    this.createArchitecturalBuilding(-162, -162, 24, 22, 24, 'brick', '#6b4f42', 7, 4, true);
    this.createArchitecturalBuilding(-75, -162, 24, 22, 32, 'glass', '#2d3a4b', 9, 5, false);
    this.createArchitecturalBuilding(-35, -162, 20, 20, 22, 'concrete', '#58626e', 6, 4, true);
    this.createArchitecturalBuilding(45, -162, 26, 22, 36, 'glass', '#1f2c3d', 10, 5, false);
    this.createArchitecturalBuilding(88, -162, 20, 20, 24, 'brick', '#744c3d', 7, 4, true);
    this.createArchitecturalBuilding(162, -162, 24, 22, 28, 'glass', '#334155', 8, 5, false);

    // South Commercial / Logistics Strip (z = +162)
    this.createArchitecturalBuilding(-162, 162, 26, 20, 12, 'concrete', '#4c545e', 3, 4, false);
    this.createArchitecturalBuilding(-65, 162, 28, 18, 10, 'concrete', '#5d6570', 3, 5, false);
    this.createArchitecturalBuilding(65, 162, 28, 18, 10, 'concrete', '#4e5661', 3, 5, false);
    this.createArchitecturalBuilding(162, 162, 26, 20, 13, 'brick', '#694e42', 3, 4, false);

    this.createTree(-25, 158, 1.15, true);
    this.createTree(25, 158, 1.15, false);
    this.createTree(-98, 158, 1.1, false);
    this.createTree(98, 158, 1.1, true);
  };

  WorldBuilder.prototype.createTrafficLight = function (x, z, rotY, isNS) {
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY || 0;

    var poleMat = new THREE.MeshStandardMaterial({ color: 0x27272a, metalness: 0.78, roughness: 0.32 });
    var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 5.6, 8), poleMat);
    pole.position.y = 2.8;
    var arm = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 0.14), poleMat);
    arm.position.set(1.8, 5.4, 0);
    var headBox = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.25, 0.38), poleMat);
    headBox.position.set(3.2, 5.0, 0);

    var rMat = new THREE.MeshBasicMaterial({ color: isNS ? 0x3b0a0a : 0xef4444 });
    var yMat = new THREE.MeshBasicMaterial({ color: 0x422006 });
    var gMat = new THREE.MeshBasicMaterial({ color: isNS ? 0x22c55e : 0x052e16 });

    var lGeo = new THREE.CircleGeometry(0.11, 10);
    var rL = new THREE.Mesh(lGeo, rMat);
    rL.position.set(3.2, 5.36, 0.20);
    var yL = new THREE.Mesh(lGeo, yMat);
    yL.position.set(3.2, 5.00, 0.20);
    var gL = new THREE.Mesh(lGeo, gMat);
    gL.position.set(3.2, 4.64, 0.20);

    g.add(pole, arm, headBox, rL, yL, gL);
    this.worldGroup.add(g);
    this.addBoxCollider(x, z, 0.5, 0.5, 'pole');
    this.trafficSignals.push({ isNS: !!isNS, rMat: rMat, yMat: yMat, gMat: gMat });
  };

  WorldBuilder.prototype.updateTrafficSignals = function (phase) {
    // phase: 'NS_GREEN' | 'NS_AMBER' | 'EW_GREEN' | 'EW_AMBER'
    for (var i = 0; i < this.trafficSignals.length; i++) {
      var sig = this.trafficSignals[i];
      var isGreen = (sig.isNS && phase === 'NS_GREEN') || (!sig.isNS && phase === 'EW_GREEN');
      var isAmber = (sig.isNS && phase === 'NS_AMBER') || (!sig.isNS && phase === 'EW_AMBER');
      sig.gMat.color.setHex(isGreen ? 0x22c55e : 0x052e16);
      sig.yMat.color.setHex(isAmber ? 0xfacc15 : 0x422006);
      sig.rMat.color.setHex(!isGreen && !isAmber ? 0xef4444 : 0x3b0a0a);
    }
  };

  WorldBuilder.prototype.createTrafficSign = function (x, z, kind, rotY) {
    var group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = rotY || 0;

    var poleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.75, roughness: 0.35 });
    var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 3.0, 8), poleMat);
    pole.position.y = 1.5;

    var backPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.04, kind === 'stop' ? 8 : 16), poleMat);
    backPlate.rotation.x = Math.PI / 2;
    backPlate.position.set(0, 2.78, 0.04);

    var tex = global.TextureFactory.createSignTexture(kind);
    var board = new THREE.Mesh(
      new THREE.PlaneGeometry(1.12, 1.12),
      new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.35 })
    );
    board.position.set(0, 2.78, 0.07);

    group.add(pole, backPlate, board);
    this.worldGroup.add(group);
    this.addBoxCollider(x, z, 0.45, 0.45, 'sign');
  };

  WorldBuilder.prototype.buildStreetLightsAndTrafficSignals = function () {
    var spots = [-95, -55, -25, 25, 55, 95];
    for (var i = 0; i < spots.length; i++) {
      this._lightPlacements.push({ x: -9.5, z: spots[i], rotY: 0 });
      if (spots[i] !== 55) this._lightPlacements.push({ x: 9.5, z: spots[i], rotY: Math.PI });
      this._lightPlacements.push({ x: spots[i], z: -9.5, rotY: -Math.PI / 2 });
      if (spots[i] !== 55) this._lightPlacements.push({ x: spots[i], z: 9.5, rotY: Math.PI / 2 });
    }

    // 3D Traffic Lights at Central Intersection (0,0) & North Intersection (0,-120)
    this.createTrafficLight(-9.5, 9.5, 0, true);
    this.createTrafficLight(9.5, -9.5, Math.PI, true);
    this.createTrafficLight(-9.5, -9.5, -Math.PI / 2, false);
    this.createTrafficLight(9.5, 9.5, Math.PI / 2, false);
    this.createTrafficLight(-9.5, -110.5, 0, true);
    this.createTrafficLight(9.5, -129.5, Math.PI, true);

    this.createTrafficSign(-10, -14, 'stop', 0);
    this.createTrafficSign(10, 14, 'stop', Math.PI);
    this.createTrafficSign(-14, 10, 'speed', Math.PI / 2);
    this.createTrafficSign(14, -10, 'speed', -Math.PI / 2);
    this.createTrafficSign(-10, -106, 'arrow', 0);
    this.createTrafficSign(106, -10, 'arrow', -Math.PI / 2);
  };

  WorldBuilder.prototype.buildInstancedStreetLights = function () {
    var list = this._lightPlacements;
    if (list.length === 0) return;

    var poleMat = new THREE.MeshStandardMaterial({ color: 0x3f4752, metalness: 0.78, roughness: 0.30 });
    var bulbMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 1.4 });

    var poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.14, 6.2, 8), poleMat, list.length);
    var arms = new THREE.InstancedMesh(new THREE.BoxGeometry(1.8, 0.12, 0.12), poleMat, list.length);
    var bulbs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.65, 0.12, 0.34), bulbMat, list.length);
    poles.castShadow = (this.quality === 'high');

    var dummy = new THREE.Object3D();
    for (var i = 0; i < list.length; i++) {
      var l = list[i];
      var cosR = Math.cos(l.rotY);
      var sinR = Math.sin(l.rotY);

      dummy.position.set(l.x, 3.1, l.z);
      dummy.rotation.set(0, l.rotY, 0);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);

      dummy.position.set(l.x + 0.8 * cosR, 6.1, l.z - 0.8 * sinR);
      dummy.updateMatrix();
      arms.setMatrixAt(i, dummy.matrix);

      dummy.position.set(l.x + 1.5 * cosR, 5.98, l.z - 1.5 * sinR);
      dummy.updateMatrix();
      bulbs.setMatrixAt(i, dummy.matrix);

      this.addBoxCollider(l.x, l.z, 0.52, 0.52, 'pole');
    }

    poles.instanceMatrix.needsUpdate = true;
    arms.instanceMatrix.needsUpdate = true;
    bulbs.instanceMatrix.needsUpdate = true;
    this.worldGroup.add(poles, arms, bulbs);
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
