/**
 * Upgraded 3D City Environment Builder
 * - Preserves connected 5x5 drivable street grid, lane markings, raised sidewalks,
 *   traffic signals, road signs, instanced streetlights, Central Park, Parking Plaza, and guardrails.
 * - Replaces ALL old procedural cube/house buildings with real architectural clusters
 *   extracted from models/City models/city.glb (zero old city buildings remain).
 * - Replaces ALL old procedural cone/sphere trees with instanced 3D models from
 *   models/Tree models/tree1.glb and models/Tree models/tree2.glb.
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

  WorldBuilder.prototype.isRoadClear = function (x, z, margin) {
    var m = margin || 11.0;
    for (var i = 0; i < this.roadLines.length; i++) {
      if (Math.abs(x - this.roadLines[i]) < m) return false;
      if (Math.abs(z - this.roadLines[i]) < m) return false;
    }
    return true;
  };

  WorldBuilder.prototype.overlapsBuilding = function (x, z, pad) {
    var p = pad || 2.0;
    for (var i = 0; i < this.buildingsForMap.length; i++) {
      var b = this.buildingsForMap[i];
      if (Math.abs(x - b.x) < b.w * 0.5 + p && Math.abs(z - b.z) < b.d * 0.5 + p) {
        return true;
      }
    }
    return false;
  };

  WorldBuilder.prototype.build = function (quality, envAssets) {
    this.quality = quality || 'high';
    this.asphaltBump = global.TextureFactory.createAsphaltBumpTexture();
    this.sidewalkTex = global.TextureFactory.createSidewalkTexture();

    this.buildSkyAndGround();
    this.buildRoadNetwork();
    this.buildParkingPlaza();
    this.buildCentralParkLawnAndFountain();

    if (envAssets && envAssets.city) {
      this.buildCityBuildingsFromGLB(envAssets.city);
    }

    this.collectTreePlacements();
    if (envAssets && (envAssets.tree1 || envAssets.tree2)) {
      this.buildInstancedTreesFromGLBs(envAssets.tree1, envAssets.tree2);
    }

    this.buildStreetLightsAndTrafficSignals();
    this.buildInstancedStreetLights();
    this.buildPerimeterGuardrails();
  };

  WorldBuilder.prototype.buildSkyAndGround = function () {
    this.scene.background = new THREE.Color(0x90b3d4);
    this.scene.fog = new THREE.FogExp2(0xbfd3e6, 0.00075);

    var skyGeo = new THREE.SphereGeometry(620, 24, 16);
    var c = document.createElement('canvas');
    c.width = 4;
    c.height = 128;
    var ctx = c.getContext('2d');
    var grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#2b5280');
    grad.addColorStop(0.32, '#5587b8');
    grad.addColorStop(0.49, '#9ec0dc');
    grad.addColorStop(0.56, '#d2e0ec');
    grad.addColorStop(1, '#dbe4ec');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4, 128);

    var skyTex = new THREE.CanvasTexture(c);
    skyTex.encoding = THREE.sRGBEncoding;
    this.worldGroup.add(new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })));

    var grassTex = global.TextureFactory.createGrassTexture();
    var groundGeo = new THREE.PlaneGeometry(760, 760);
    groundGeo.rotateX(-Math.PI / 2);
    var ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({
      map: grassTex,
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.22
    }));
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
      roughness: 0.84,
      metalness: 0.04,
      envMapIntensity: 0.35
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
          new THREE.MeshStandardMaterial({ map: hTex, bumpMap: this.asphaltBump, bumpScale: 0.032, roughness: 0.84, metalness: 0.04, envMapIntensity: 0.35 })
        );
        hMesh.position.set(mid, 0.01, pos);
        hMesh.receiveShadow = true;
        this.worldGroup.add(hMesh);

        var vTex = TF.createRoadTexture(false, isRing);
        vTex.repeat.set(1, Math.max(1, Math.round(segLen / 16)));
        var vMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(roadW, segLen).rotateX(-Math.PI / 2),
          new THREE.MeshStandardMaterial({ map: vTex, bumpMap: this.asphaltBump, bumpScale: 0.032, roughness: 0.84, metalness: 0.04, envMapIntensity: 0.35 })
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

    // Raised natural medium-grey concrete sidewalks & curbs across all city blocks
    var sidewalkMat = new THREE.MeshStandardMaterial({
      map: this.sidewalkTex,
      color: 0xc2c8d0,
      roughness: 0.92,
      metalness: 0.02,
      envMapIntensity: 0.22
    });
    var padGeo = new THREE.BoxGeometry(102, 0.16, 102);
    var padCenters = [[-60, -60], [60, -60], [-60, 60]];
    for (var p = 0; p < padCenters.length; p++) {
      var pad = new THREE.Mesh(padGeo, sidewalkMat);
      pad.position.set(padCenters[p][0], 0.06, padCenters[p][1]);
      pad.receiveShadow = true;
      this.worldGroup.add(pad);
    }

    // Suburban & skyline sidewalk strips bordering the 4 outer avenues
    var stripGeoNS = new THREE.BoxGeometry(62, 0.14, 102);
    var outerPads = [
      [-160, -60], [-160, 60], [160, -60], [160, 60]
    ];
    for (var op = 0; op < outerPads.length; op++) {
      var oPad = new THREE.Mesh(stripGeoNS, sidewalkMat);
      oPad.position.set(outerPads[op][0], 0.05, outerPads[op][1]);
      oPad.receiveShadow = true;
      this.worldGroup.add(oPad);
    }

    var stripGeoEW = new THREE.BoxGeometry(102, 0.14, 62);
    var ewPads = [
      [-60, -160], [60, -160], [-60, 160], [60, 160]
    ];
    for (var ep = 0; ep < ewPads.length; ep++) {
      var ePad = new THREE.Mesh(stripGeoEW, sidewalkMat);
      ePad.position.set(ewPads[ep][0], 0.05, ewPads[ep][1]);
      ePad.receiveShadow = true;
      this.worldGroup.add(ePad);
    }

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
  };

  WorldBuilder.prototype.buildCentralParkLawnAndFountain = function () {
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
  };

  /**
   * Single-pass spatial extraction of real architectural building clusters from city.glb.
   * Discards blank terrain aprons, hills, roads, and city.glb's built-in low-poly trees so
   * clean real buildings sit directly on our raised sidewalk lots without blocking roads.
   */
  WorldBuilder.prototype.extractCityBuildingTemplates = function (cityScene) {
    var regions = [
      { id: 'tower_nw',     minX: 590, maxX: 650, minZ: -440, maxZ: -360 },
      { id: 'tower_glass',  minX: 650, maxX: 720, minZ: -460, maxZ: -375 },
      { id: 'midrise_a',    minX: 630, maxX: 705, minZ: -730, maxZ: -630 },
      { id: 'midrise_b',    minX: 640, maxX: 705, minZ: -1160, maxZ: -1070 },
      { id: 'tower_east',   minX: 915, maxX: 990, minZ: -450, maxZ: -365 },
      { id: 'office_east',  minX: 1000, maxX: 1060, minZ: -720, maxZ: -635 },
      { id: 'comm_east',    minX: 1000, maxX: 1060, minZ: -540, maxZ: -460 },
      { id: 'comm_west',    minX: 500, maxX: 565, minZ: -1160, maxZ: -1090 },
      { id: 'brick_ind',    minX: 410, maxX: 475, minZ: -500, maxZ: -430 },
      { id: 'suburb_row_a', minX: 790, maxX: 860, minZ: -1310, maxZ: -1245 },
      { id: 'suburb_row_b', minX: 380, maxX: 435, minZ: -920, maxZ: -855 },
      { id: 'highrise_s',   minX: 690, maxX: 770, minZ: -350, maxZ: -290 }
    ];

    var buckets = regions.map(function () { return {}; }); // regionIdx -> { matUuid -> { mat, attrArrays } }
    var skipMatSubstrings = ['leaves', 'vegetation_', 'asphalt_old', '[color_000]'];

    cityScene.updateMatrixWorld(true);
    var v0 = new THREE.Vector3();
    var v1 = new THREE.Vector3();
    var v2 = new THREE.Vector3();

    cityScene.traverse(function (child) {
      if (!child.isMesh || !child.geometry || !child.material) return;
      var mName = (child.material.name || '').toLowerCase();
      for (var si = 0; si < skipMatSubstrings.length; si++) {
        if (mName.indexOf(skipMatSubstrings[si]) !== -1) return;
      }

      var geo = child.geometry;
      if (!geo.boundingBox) geo.computeBoundingBox();
      if (geo.boundingBox && geo.boundingBox.max.y < 1.3) return;

      var posAttr = geo.attributes.position;
      if (!posAttr) return;
      var idxAttr = geo.index;
      var triVertCount = idxAttr ? idxAttr.count : posAttr.count;
      var attrNames = Object.keys(geo.attributes);
      var matKey = child.material.uuid;

      for (var t = 0; t + 2 < triVertCount; t += 3) {
        var i0 = idxAttr ? idxAttr.getX(t) : t;
        var i1 = idxAttr ? idxAttr.getX(t + 1) : t + 1;
        var i2 = idxAttr ? idxAttr.getX(t + 2) : t + 2;

        v0.fromBufferAttribute(posAttr, i0).applyMatrix4(child.matrixWorld);
        v1.fromBufferAttribute(posAttr, i1).applyMatrix4(child.matrixWorld);
        v2.fromBufferAttribute(posAttr, i2).applyMatrix4(child.matrixWorld);

        var maxY = Math.max(v0.y, v1.y, v2.y);
        var minY = Math.min(v0.y, v1.y, v2.y);
        // Filter out blank flat terrain slab and deep underground faces
        if (maxY < 0.90 || minY < -0.5 || maxY > 155) continue;

        var cx = (v0.x + v1.x + v2.x) / 3;
        var cz = (v0.z + v1.z + v2.z) / 3;

        for (var ri = 0; ri < regions.length; ri++) {
          var reg = regions[ri];
          if (cx >= reg.minX && cx <= reg.maxX && cz >= reg.minZ && cz <= reg.maxZ) {
            var matMap = buckets[ri];
            if (!matMap[matKey]) {
              var arrays = {};
              for (var ai = 0; ai < attrNames.length; ai++) arrays[attrNames[ai]] = [];
              matMap[matKey] = { material: child.material, attrNames: attrNames, origGeo: geo, arrays: arrays };
            }
            var entry = matMap[matKey];
            var verts = [v0, v1, v2];
            var idxs = [i0, i1, i2];
            for (var k = 0; k < 3; k++) {
              for (var ai2 = 0; ai2 < entry.attrNames.length; ai2++) {
                var aName = entry.attrNames[ai2];
                var attr = geo.attributes[aName];
                if (aName === 'position') {
                  entry.arrays.position.push(verts[k].x, verts[k].y, verts[k].z);
                } else {
                  var itemSize = attr.itemSize;
                  var base = idxs[k] * itemSize;
                  for (var c = 0; c < itemSize; c++) {
                    entry.arrays[aName].push(attr.array[base + c]);
                  }
                }
              }
            }
            break;
          }
        }
      }
    });

    var wallPalette = [0xb9afa1, 0x8d97a3, 0xc2b29b, 0x7c8794, 0xa88f7b, 0x929aa4, 0xb2a596, 0x707b88];
    function styleBuildingMaterial(origMat, regionIdx) {
      if (!origMat || typeof origMat.clone !== 'function') return origMat;
      var m = origMat.clone();
      var n = (origMat.name || '').toLowerCase();
      if (n.indexOf('window') !== -1 || n.indexOf('ablakok') !== -1 || n.indexOf('glass') !== -1 || n.indexOf('azüveg') !== -1) {
        m.color = new THREE.Color(0x769ec0);
        m.metalness = 0.56;
        m.roughness = 0.14;
        m.envMapIntensity = 1.35;
      } else if (m.map) {
        // Keep textured brick/concrete/roofing textures natural without washed-out white glare
        m.color = new THREE.Color(0xdddad4);
        m.roughness = 0.84;
        m.metalness = 0.06;
        m.envMapIntensity = 0.35;
      } else {
        // Give untextured chalk-white SketchUp slabs realistic concrete/beige/grey architectural tones
        m.color = new THREE.Color(wallPalette[regionIdx % wallPalette.length]);
        m.roughness = 0.86;
        m.metalness = 0.06;
        m.envMapIntensity = 0.32;
      }
      m.needsUpdate = true;
      return m;
    }

    var templates = [];
    for (var ri2 = 0; ri2 < regions.length; ri2++) {
      var matMap2 = buckets[ri2];
      var keys = Object.keys(matMap2);
      if (keys.length === 0) continue;

      var group = new THREE.Group();
      var box = new THREE.Box3();
      var hasGeo = false;

      for (var ki = 0; ki < keys.length; ki++) {
        var item = matMap2[keys[ki]];
        if (!item.arrays.position || item.arrays.position.length < 9) continue;
        var bGeo = new THREE.BufferGeometry();
        for (var ai3 = 0; ai3 < item.attrNames.length; ai3++) {
          var an = item.attrNames[ai3];
          var origAttr = item.origGeo.attributes[an];
          if (item.arrays[an] && item.arrays[an].length > 0) {
            bGeo.setAttribute(an, new THREE.Float32BufferAttribute(item.arrays[an], origAttr.itemSize));
          }
        }
        bGeo.computeBoundingBox();
        box.union(bGeo.boundingBox);

        var mesh = new THREE.Mesh(bGeo, styleBuildingMaterial(item.material, ri2));
        mesh.castShadow = (this.quality !== 'low');
        mesh.receiveShadow = true;
        group.add(mesh);
        hasGeo = true;
      }

      if (!hasGeo || box.isEmpty()) continue;
      var size = new THREE.Vector3();
      var center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      // Discard tiny degenerate slivers
      if (size.y < 3.0 || size.x < 3.0 || size.z < 3.0) continue;

      // Center cleanly on (0,0) and seat building bottom at Y = 0
      for (var ci = 0; ci < group.children.length; ci++) {
        group.children[ci].geometry.translate(-center.x, -box.min.y, -center.z);
        group.children[ci].geometry.computeBoundingBox();
        group.children[ci].geometry.computeBoundingSphere();
      }

      templates.push({
        id: regions[ri2].id,
        group: group,
        width: size.x,
        height: size.y,
        depth: size.z
      });
    }

    return templates;
  };

  WorldBuilder.prototype.placeCityBuilding = function (template, x, z, maxFootprint, rotY, tag) {
    if (!template) return;
    var spanXZ = Math.max(template.width, template.depth);
    var scale = spanXZ > 0 ? Math.min(1.15, maxFootprint / spanXZ) : 1.0;

    var inst = template.group.clone();
    inst.position.set(x, 0.10, z);
    inst.rotation.y = rotY || 0;
    inst.scale.set(scale, scale, scale);
    this.worldGroup.add(inst);

    var w = (rotY && Math.abs(Math.sin(rotY)) > 0.7) ? template.depth * scale : template.width * scale;
    var d = (rotY && Math.abs(Math.sin(rotY)) > 0.7) ? template.width * scale : template.depth * scale;
    this.addBoxCollider(x, z, w, d, tag || 'building');
    this.buildingsForMap.push({ x: x, z: z, w: w, d: d, color: '#475569' });
  };

  WorldBuilder.prototype.buildCityBuildingsFromGLB = function (cityScene) {
    var templates = this.extractCityBuildingTemplates(cityScene);
    if (templates.length === 0) return;

    function pick(idx) {
      return templates[idx % templates.length];
    }

    // Downtown NW & NE Blocks (safely inside sidewalk pads [-106..-14] & [14..106])
    var downtownLots = [
      { x: -82, z: -82, max: 34, rot: 0 },
      { x: -38, z: -82, max: 32, rot: Math.PI * 0.5 },
      { x: -82, z: -38, max: 32, rot: -Math.PI * 0.5 },
      { x: -38, z: -38, max: 34, rot: Math.PI },
      { x: 38, z: -82, max: 32, rot: 0 },
      { x: 82, z: -82, max: 34, rot: Math.PI * 0.5 },
      { x: 38, z: -38, max: 30, rot: -Math.PI * 0.5 },
      { x: 82, z: -38, max: 32, rot: Math.PI }
    ];
    for (var i = 0; i < downtownLots.length; i++) {
      var dl = downtownLots[i];
      this.placeCityBuilding(pick(i), dl.x, dl.z, dl.max, dl.rot, 'building');
    }

    // West & East Avenues (x = +-162, outside the 120/200 avenues)
    var sideZs = [-84, -42, 42, 84];
    for (var s = 0; s < sideZs.length; s++) {
      this.placeCityBuilding(pick(templates.length - 1 - (s % templates.length)), -162, sideZs[s], 26, Math.PI * 0.5, 'building');
      this.placeCityBuilding(pick(s + 3), 162, sideZs[s], 26, -Math.PI * 0.5, 'building');
    }

    // North & South Skyline Blocks (z = +-162)
    var nsLots = [
      { x: -162, z: -162, max: 32, rot: 0 },
      { x: -75,  z: -162, max: 34, rot: Math.PI * 0.5 },
      { x: 45,   z: -162, max: 34, rot: Math.PI },
      { x: 162,  z: -162, max: 32, rot: -Math.PI * 0.5 },
      { x: -162, z: 162,  max: 30, rot: Math.PI * 0.5 },
      { x: -65,  z: 162,  max: 32, rot: 0 },
      { x: 65,   z: 162,  max: 32, rot: Math.PI },
      { x: 162,  z: 162,  max: 30, rot: -Math.PI * 0.5 }
    ];
    for (var n = 0; n < nsLots.length; n++) {
      var nl = nsLots[n];
      this.placeCityBuilding(pick(n + 2), nl.x, nl.z, nl.max, nl.rot, 'building');
    }

    // Distant Outer City Skyline Ring beyond the +-216m barrier for dense urban horizon
    var outerRing = [
      [-265, -240], [-140, -265], [0, -270], [140, -265], [265, -240],
      [-265, 240],  [-140, 265],  [0, 270],  [140, 265],  [265, 240],
      [-270, -90],  [-270, 90],   [270, -90], [270, 90]
    ];
    for (var r = 0; r < outerRing.length; r++) {
      var t = pick(r);
      var inst = t.group.clone();
      inst.position.set(outerRing[r][0], 0, outerRing[r][1]);
      inst.rotation.y = (r * 1.1) % (Math.PI * 2);
      inst.scale.set(0.95, 1.05, 0.95);
      this.worldGroup.add(inst);
    }
  };

  WorldBuilder.prototype.createTree = function (x, z, scale, typeIdx, rotY) {
    if (!this.isRoadClear(x, z, 11.2)) return;
    if (this.overlapsBuilding(x, z, 2.2)) return;
    this._treePlacements.push({
      x: x,
      z: z,
      scale: scale || 1.0,
      typeIdx: typeIdx ? 1 : 0,
      rotY: rotY || 0
    });
    this.addBoxCollider(x, z, 0.9 * (scale || 1), 0.9 * (scale || 1), 'tree');
  };

  WorldBuilder.prototype.collectTreePlacements = function () {
    // Central Park perimeter & pathways
    var parkTrees = [
      [-95, 26], [-72, 24], [-48, 24], [-25, 26],
      [-95, 60], [-25, 60],
      [-95, 94], [-72, 96], [-48, 96], [-25, 94]
    ];
    for (var i = 0; i < parkTrees.length; i++) {
      this.createTree(parkTrees[i][0], parkTrees[i][1], 0.95 + (i % 3) * 0.12, i % 2, i * 1.1);
    }

    // Downtown block plaza centers & sidewalk boulevards (safely outside 16m roads!)
    var boulevardSpots = [
      [-60, -60], [60, -60],
      [-105, -16], [-105, -104], [-15, -104], [-15, -16],
      [15, -16], [105, -16], [105, -104], [15, -104],
      [-105, 16], [-105, 104], [-15, 104],
      [-140, -104], [-140, -60], [-140, -18], [-140, 18], [-140, 60], [-140, 104],
      [140, -104], [140, -60], [140, -18], [140, 18], [140, 60], [140, 104],
      [-182, -102], [-182, -18], [-182, 18], [-182, 102],
      [182, -102], [182, -18], [182, 18], [182, 102],
      [-102, -142], [-22, -142], [22, -142], [102, -142],
      [-102, 142], [-22, 142], [22, 142], [102, 142]
    ];
    for (var j = 0; j < boulevardSpots.length; j++) {
      this.createTree(
        boulevardSpots[j][0],
        boulevardSpots[j][1],
        0.84 + ((j * 7) % 5) * 0.09,
        (j + 1) % 2,
        (j * 1.37) % (Math.PI * 2)
      );
    }
  };

  /**
   * Renders all repeated tree1.glb and tree2.glb placements via THREE.InstancedMesh.
   */
  WorldBuilder.prototype.buildInstancedTreesFromGLBs = function (tree1Scene, tree2Scene) {
    var list = this._treePlacements;
    if (list.length === 0) return;

    function prepareTreeParts(scene, targetHeight, isTree2) {
      if (!scene) return [];
      var box = new THREE.Box3().setFromObject(scene);
      if (box.isEmpty()) return [];
      var center = new THREE.Vector3();
      var size = new THREE.Vector3();
      box.getCenter(center);
      box.getSize(size);
      var baseScale = size.y > 0.1 ? (targetHeight / size.y) : 1.0;

      var parts = [];
      scene.updateMatrixWorld(true);
      scene.traverse(function (child) {
        if (!child.isMesh || !child.geometry || !child.material) return;
        var g = child.geometry.clone();
        g.applyMatrix4(child.matrixWorld);
        g.translate(-center.x, -box.min.y, -center.z);
        g.scale(baseScale, baseScale, baseScale);
        g.computeBoundingSphere();
        var m = (typeof child.material.clone === 'function') ? child.material.clone() : child.material;
        if (m && m.isMaterial) {
          var mName = (m.name || '').toLowerCase();
          m.roughness = 0.88;
          m.metalness = 0.02;
          m.envMapIntensity = 0.25;
          if (isTree2 && mName.indexOf('bark') === -1) {
            // Deepen bleached yellow-white leaf canopy on tree2.glb into rich natural green
            m.color = new THREE.Color(0x6da654);
          } else if (!isTree2 && mName.indexOf('kora') === -1) {
            m.color = new THREE.Color(0xdbe4d5);
          }
          m.needsUpdate = true;
        }
        parts.push({ geo: g, mat: m });
      });
      return parts;
    }

    var tree1Parts = prepareTreeParts(tree1Scene, 6.2, false);
    var tree2Parts = prepareTreeParts(tree2Scene, 6.6, true);
    if (tree1Parts.length === 0) tree1Parts = tree2Parts;
    if (tree2Parts.length === 0) tree2Parts = tree1Parts;

    var t1Items = list.filter(function (t) { return t.typeIdx === 0; });
    var t2Items = list.filter(function (t) { return t.typeIdx === 1; });

    var self = this;
    var dummy = new THREE.Object3D();

    function emitInstanced(parts, items) {
      if (parts.length === 0 || items.length === 0) return;
      for (var p = 0; p < parts.length; p++) {
        var inst = new THREE.InstancedMesh(parts[p].geo, parts[p].mat, items.length);
        inst.castShadow = (self.quality === 'high');
        inst.receiveShadow = true;
        for (var i = 0; i < items.length; i++) {
          var tr = items[i];
          dummy.position.set(tr.x, 0.06, tr.z);
          dummy.rotation.set(0, tr.rotY, 0);
          dummy.scale.set(tr.scale, tr.scale, tr.scale);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
        }
        inst.instanceMatrix.needsUpdate = true;
        self.worldGroup.add(inst);
      }
    }

    emitInstanced(tree1Parts, t1Items);
    emitInstanced(tree2Parts, t2Items);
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
