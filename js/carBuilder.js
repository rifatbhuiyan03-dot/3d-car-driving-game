/**
 * GLB Vehicle & Environment Asset Loader & Instance Builder
 * - Loads BMW.glb, carss.glb, lamborgini..glb, policecar.glb, city.glb, tree1.glb, and tree2.glb
 * - Preserves original materials, decals, glass, and colors (with non-destructive Custom Color option)
 * - Removes SketchUp edge lines & stray reference planes (mesh-32 / [Color A05])
 * - Splits wheel meshes around exact axle centers for steering & rotation without detachment
 * - Surfaces explicit loading errors with zero placeholder/box fallbacks
 */
(function (global) {
  'use strict';

  var gltfCache = {};      // url -> prepared THREE.Group
  var gltfErrors = {};     // url -> error string
  var customMatCache = {}; // matUuid + '_' + hexInt -> cloned MeshStandardMaterial
  var origMatByMesh = new WeakMap(); // mesh -> original Material | Material[] (never serialized by Object3D.clone)
  var loader = null;

  function getLoader() {
    if (!loader && typeof THREE.GLTFLoader === 'function') {
      loader = new THREE.GLTFLoader();
    }
    return loader;
  }

  function encodeAssetUrl(url) {
    return encodeURI(url);
  }

  function parseHexValue(colorInput) {
    if (typeof colorInput === 'number' && isFinite(colorInput)) return colorInput >>> 0;
    if (typeof colorInput === 'string') {
      var clean = colorInput.trim().replace(/^#/, '');
      if (/^[0-9a-fA-F]{6}$/.test(clean)) return parseInt(clean, 16);
    }
    return 0xdc2626;
  }

  function isProtectedNonBodyMaterial(mat) {
    if (!mat) return true;
    var name = (mat.name || '').toLowerCase();
    if (mat.transparent && mat.opacity < 0.98) return true;
    return (
      name.indexOf('window') !== -1 ||
      name.indexOf('translucent') !== -1 ||
      name.indexOf('glass') !== -1 ||
      name.indexOf('profiel') !== -1 ||
      name.indexOf('tyre') !== -1 ||
      name.indexOf('tire') !== -1 ||
      name === '1' ||
      name.indexOf('rearlight') !== -1 ||
      name.indexOf('headlight') !== -1 ||
      name.indexOf('logo') !== -1 ||
      name.indexOf('nfs mw') !== -1 ||
      name.indexOf('bandeira') !== -1 ||
      name.indexOf('codisdf') !== -1 ||
      name.indexOf('material1sadf') !== -1 ||
      name.indexOf('matedf') !== -1 ||
      name.indexOf('v1') === 0 ||
      name === '_' ||
      name === '_3' ||
      name.indexOf('aluminum') !== -1 ||
      name.indexOf('corrogated') !== -1 ||
      name.indexOf('fencing') !== -1 ||
      name.indexOf('color_009') !== -1 ||
      name.indexOf('color_d02') !== -1 ||
      name.indexOf('dimgray') !== -1 ||
      name.indexOf('matte_') !== -1
    );
  }

  function snapshotOriginalMaterials(modelGroup) {
    modelGroup.traverse(function (child) {
      if (child.isMesh && child.material && !origMatByMesh.has(child)) {
        origMatByMesh.set(
          child,
          Array.isArray(child.material) ? child.material.slice() : child.material
        );
      }
    });
  }

  function restoreOriginalMaterials(modelGroup) {
    modelGroup.traverse(function (child) {
      var orig = origMatByMesh.get(child);
      if (child.isMesh && orig) {
        child.material = Array.isArray(orig) ? orig.slice() : orig;
      }
    });
  }

  function createCustomBodyMaterial(origMat, carDef, colorHex) {
    if (!origMat || typeof origMat.clone !== 'function') return origMat;
    var hexInt = parseHexValue(colorHex);
    var key = (origMat.uuid || 'mat') + '_' + (carDef.id || '') + '_' + hexInt;
    if (customMatCache[key]) return customMatCache[key];

    var mat = origMat.clone();
    if (carDef.customColorMode === 'tint_emissive') {
      var targetCol = new THREE.Color(hexInt);
      mat.color = new THREE.Color(0xffffff).lerp(targetCol, 0.55);
      mat.emissive = targetCol;
      mat.emissiveIntensity = 0.42;
    } else {
      mat.color = new THREE.Color(hexInt);
      if (carDef.defaultColor === 'black' || carDef.defaultColor === 'grey') {
        // Gently tint dark vertex-colored paint so chosen custom color reads cleanly without losing panel detail
        mat.emissive = new THREE.Color(hexInt);
        mat.emissiveIntensity = 0.26;
      }
    }
    mat.needsUpdate = true;
    customMatCache[key] = mat;
    return mat;
  }

  function applyVehicleColorSpec(modelGroup, carDef, colorSpec) {
    if (!colorSpec || colorSpec === 'original' || (typeof colorSpec === 'object' && colorSpec.mode !== 'custom')) {
      restoreOriginalMaterials(modelGroup);
      return;
    }
    var hexVal = (typeof colorSpec === 'object') ? colorSpec.hex : colorSpec;
    modelGroup.traverse(function (child) {
      if (!child.isMesh || !child.material) return;
      if (!origMatByMesh.has(child)) {
        origMatByMesh.set(
          child,
          Array.isArray(child.material) ? child.material.slice() : child.material
        );
      }
      var origMat = origMatByMesh.get(child);
      if (child.name && child.name.indexOf('wheel-') === 0) {
        child.material = Array.isArray(origMat) ? origMat.slice() : origMat;
        return;
      }
      if (Array.isArray(origMat)) {
        child.material = origMat.map(function (m) {
          return isProtectedNonBodyMaterial(m) ? m : createCustomBodyMaterial(m, carDef, hexVal);
        });
        return;
      }
      if (isProtectedNonBodyMaterial(origMat)) {
        child.material = origMat;
        return;
      }
      child.material = createCustomBodyMaterial(origMat, carDef, hexVal);
    });
  }

  function appendTriangleToBucket(geo, triIdx, triVerts, bucket) {
    var attrNames = Object.keys(geo.attributes);
    for (var k = 0; k < 3; k++) {
      var vIdx = triIdx[k];
      for (var ai = 0; ai < attrNames.length; ai++) {
        var attrName = attrNames[ai];
        var attr = geo.attributes[attrName];
        var itemSize = attr.itemSize;
        var arr = attr.array;
        var base = vIdx * itemSize;
        if (!bucket[attrName]) bucket[attrName] = [];
        if (attrName === 'position') {
          bucket.position.push(triVerts[k].x, triVerts[k].y, triVerts[k].z);
        } else {
          for (var c = 0; c < itemSize; c++) {
            bucket[attrName].push(arr[base + c]);
          }
        }
      }
    }
  }

  function buildGeoFromBucket(origGeo, bucket) {
    var partGeo = new THREE.BufferGeometry();
    Object.keys(origGeo.attributes).forEach(function (attrName) {
      var origAttr = origGeo.attributes[attrName];
      if (bucket[attrName] && bucket[attrName].length > 0) {
        partGeo.setAttribute(
          attrName,
          new THREE.Float32BufferAttribute(bucket[attrName], origAttr.itemSize)
        );
      }
    });
    return partGeo;
  }

  function splitCarWheels(scene, includeRimsFromBody) {
    var tireMatMatches = ['profiel02', 'tyre side', '1'];
    var candidateMeshes = [];
    scene.updateMatrixWorld(true);

    scene.traverse(function (child) {
      if (!child.isMesh || !child.material || !child.geometry) return;
      var matName = (child.material.name || '').toLowerCase();
      var isWheelMat = matName === '1' || matName.indexOf('profiel') !== -1 || matName.indexOf('tyre side') !== -1;
      if (!isWheelMat) return;

      var box = new THREE.Box3().setFromObject(child);
      var size = new THREE.Vector3();
      box.getSize(size);
      if (size.x > 1.0 && size.z > 1.5 && box.max.y < 1.2) {
        candidateMeshes.push({ mesh: child, box: box });
      }
    });

    if (candidateMeshes.length === 0) return;

    var combinedBox = new THREE.Box3();
    candidateMeshes.forEach(function (item) { combinedBox.union(item.box); });
    var midX = (combinedBox.min.x + combinedBox.max.x) * 0.5;
    var midZ = (combinedBox.min.z + combinedBox.max.z) * 0.5;

    var corners = {
      'wheel-front-left':  { parts: [], box: new THREE.Box3() },
      'wheel-front-right': { parts: [], box: new THREE.Box3() },
      'wheel-back-left':   { parts: [], box: new THREE.Box3() },
      'wheel-back-right':  { parts: [], box: new THREE.Box3() }
    };

    var vPos = new THREE.Vector3();

    candidateMeshes.forEach(function (item) {
      var mesh = item.mesh;
      var geo = mesh.geometry;
      var posAttr = geo.attributes.position;
      if (!posAttr) return;
      var idxAttr = geo.index;
      var triVertCount = idxAttr ? idxAttr.count : posAttr.count;
      var buckets = {
        'wheel-front-left':  {},
        'wheel-front-right': {},
        'wheel-back-left':   {},
        'wheel-back-right':  {}
      };
      var triVerts = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      var triIndices = [0, 0, 0];

      for (var t = 0; t + 2 < triVertCount; t += 3) {
        var cx = 0;
        var cz = 0;
        for (var k = 0; k < 3; k++) {
          var vi = idxAttr ? idxAttr.getX(t + k) : (t + k);
          triIndices[k] = vi;
          vPos.fromBufferAttribute(posAttr, vi).applyMatrix4(mesh.matrixWorld);
          triVerts[k].copy(vPos);
          cx += vPos.x;
          cz += vPos.z;
        }
        cx /= 3;
        cz /= 3;
        var cname = (cz > midZ)
          ? (cx < midX ? 'wheel-front-left' : 'wheel-front-right')
          : (cx < midX ? 'wheel-back-left' : 'wheel-back-right');

        for (var k2 = 0; k2 < 3; k2++) corners[cname].box.expandByPoint(triVerts[k2]);
        appendTriangleToBucket(geo, triIndices, triVerts, buckets[cname]);
      }

      Object.keys(buckets).forEach(function (cname) {
        var b = buckets[cname];
        if (b.position && b.position.length > 0) {
          corners[cname].parts.push({ geo: buildGeoFromBucket(geo, b), material: mesh.material });
        }
      });

      if (mesh.parent) mesh.parent.remove(mesh);
    });

    // For models like Cars.glb where rubber tires are separate but rims live inside SKP Vertex Colors:
    // extract inner-wheel cylinder triangles so rim + tire always stay locked together during steering!
    if (includeRimsFromBody) {
      var wheelSpecs = {};
      Object.keys(corners).forEach(function (cname) {
        var b = corners[cname].box;
        if (b.isEmpty()) return;
        var c = new THREE.Vector3();
        b.getCenter(c);
        var rad = (b.max.y - b.min.y) * 0.5;
        wheelSpecs[cname] = {
          minX: b.min.x - 0.015,
          maxX: b.max.x + 0.015,
          cy: c.y,
          cz: c.z,
          rSq: Math.pow(rad * 0.74, 2)
        };
      });

      var bodyMeshes = [];
      scene.traverse(function (child) {
        if (child.isMesh && child.material && child.material.name === 'SKP Vertex Colors' && child.geometry) {
          bodyMeshes.push(child);
        }
      });

      bodyMeshes.forEach(function (bMesh) {
        var geo = bMesh.geometry;
        var posAttr = geo.attributes.position;
        if (!posAttr) return;
        var idxAttr = geo.index;
        var triVertCount = idxAttr ? idxAttr.count : posAttr.count;
        var rimBuckets = {
          'wheel-front-left':  {},
          'wheel-front-right': {},
          'wheel-back-left':   {},
          'wheel-back-right':  {}
        };
        var keepBucket = {};
        var extractedAny = false;
        var triVerts = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
        var triIndices = [0, 0, 0];

        for (var t = 0; t + 2 < triVertCount; t += 3) {
          for (var k = 0; k < 3; k++) {
            var vi = idxAttr ? idxAttr.getX(t + k) : (t + k);
            triIndices[k] = vi;
            vPos.fromBufferAttribute(posAttr, vi).applyMatrix4(bMesh.matrixWorld);
            triVerts[k].copy(vPos);
          }

          var matchedCorner = null;
          var cornerKeys = Object.keys(wheelSpecs);
          for (var ci = 0; ci < cornerKeys.length; ci++) {
            var ck = cornerKeys[ci];
            var sp = wheelSpecs[ck];
            var allInside = true;
            for (var k2 = 0; k2 < 3; k2++) {
              var tv = triVerts[k2];
              if (tv.x < sp.minX || tv.x > sp.maxX) { allInside = false; break; }
              var dy = tv.y - sp.cy;
              var dz = tv.z - sp.cz;
              if (dy * dy + dz * dz > sp.rSq) { allInside = false; break; }
            }
            if (allInside) { matchedCorner = ck; break; }
          }

          if (matchedCorner) {
            extractedAny = true;
            appendTriangleToBucket(geo, triIndices, triVerts, rimBuckets[matchedCorner]);
          } else {
            appendTriangleToBucket(geo, triIndices, triVerts, keepBucket);
          }
        }

        if (extractedAny) {
          Object.keys(rimBuckets).forEach(function (cname) {
            var rb = rimBuckets[cname];
            if (rb.position && rb.position.length > 0) {
              corners[cname].parts.push({ geo: buildGeoFromBucket(geo, rb), material: bMesh.material });
            }
          });
          if (keepBucket.position && keepBucket.position.length > 0) {
            var newBodyGeo = buildGeoFromBucket(geo, keepBucket);
            newBodyGeo.computeBoundingSphere();
            bMesh.geometry = newBodyGeo;
          }
        }
      });
    }

    Object.keys(corners).forEach(function (cname) {
      var info = corners[cname];
      if (info.parts.length === 0 || info.box.isEmpty()) return;

      var center = new THREE.Vector3();
      info.box.getCenter(center);

      var wheelGroup = new THREE.Group();
      wheelGroup.name = cname;
      wheelGroup.position.copy(center);
      wheelGroup.userData.wheelRadius = Math.max(0.20, (info.box.max.y - info.box.min.y) * 0.5);

      info.parts.forEach(function (part) {
        part.geo.translate(-center.x, -center.y, -center.z);
        part.geo.computeBoundingSphere();
        var subMesh = new THREE.Mesh(part.geo, part.material);
        subMesh.castShadow = true;
        subMesh.receiveShadow = true;
        wheelGroup.add(subMesh);
      });

      scene.add(wheelGroup);
    });
  }

  function splitCarWheelsByZones(scene, zoneCfg) {
    if (!zoneCfg) return;
    scene.updateMatrixWorld(true);

    var rSq = zoneCfg.r * zoneCfg.r;
    var zones = {
      'wheel-front-left':  { minX: zoneCfg.flX[0], maxX: zoneCfg.flX[1], cy: zoneCfg.cy, cz: zoneCfg.frontZ, rSq: rSq },
      'wheel-front-right': { minX: zoneCfg.frX[0], maxX: zoneCfg.frX[1], cy: zoneCfg.cy, cz: zoneCfg.frontZ, rSq: rSq },
      'wheel-back-left':   { minX: zoneCfg.rlX[0], maxX: zoneCfg.rlX[1], cy: zoneCfg.cy, cz: zoneCfg.rearZ,  rSq: rSq },
      'wheel-back-right':  { minX: zoneCfg.rrX[0], maxX: zoneCfg.rrX[1], cy: zoneCfg.cy, cz: zoneCfg.rearZ,  rSq: rSq }
    };

    var corners = {
      'wheel-front-left':  { parts: [], box: new THREE.Box3() },
      'wheel-front-right': { parts: [], box: new THREE.Box3() },
      'wheel-back-left':   { parts: [], box: new THREE.Box3() },
      'wheel-back-right':  { parts: [], box: new THREE.Box3() }
    };

    var meshes = [];
    scene.traverse(function (child) {
      if (child.isMesh && child.geometry && child.geometry.attributes && child.geometry.attributes.position) {
        meshes.push(child);
      }
    });

    var vPos = new THREE.Vector3();
    var zoneKeys = Object.keys(zones);

    meshes.forEach(function (mesh) {
      var geo = mesh.geometry;
      var posAttr = geo.attributes.position;
      var idxAttr = geo.index;
      var triVertCount = idxAttr ? idxAttr.count : posAttr.count;
      var buckets = {
        'wheel-front-left':  {},
        'wheel-front-right': {},
        'wheel-back-left':   {},
        'wheel-back-right':  {}
      };
      var keepBucket = {};
      var extractedAny = false;
      var triVerts = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      var triIndices = [0, 0, 0];

      for (var t = 0; t + 2 < triVertCount; t += 3) {
        for (var k = 0; k < 3; k++) {
          var vi = idxAttr ? idxAttr.getX(t + k) : (t + k);
          triIndices[k] = vi;
          vPos.fromBufferAttribute(posAttr, vi).applyMatrix4(mesh.matrixWorld);
          triVerts[k].copy(vPos);
        }

        var matched = null;
        for (var zi = 0; zi < zoneKeys.length; zi++) {
          var zk = zoneKeys[zi];
          var z = zones[zk];
          var allInside = true;
          for (var k2 = 0; k2 < 3; k2++) {
            var tv = triVerts[k2];
            if (tv.x < z.minX || tv.x > z.maxX) { allInside = false; break; }
            var dy = tv.y - z.cy;
            var dz = tv.z - z.cz;
            if (dy * dy + dz * dz > z.rSq) { allInside = false; break; }
          }
          if (allInside) { matched = zk; break; }
        }

        if (matched) {
          extractedAny = true;
          for (var k3 = 0; k3 < 3; k3++) corners[matched].box.expandByPoint(triVerts[k3]);
          appendTriangleToBucket(geo, triIndices, triVerts, buckets[matched]);
        } else {
          appendTriangleToBucket(geo, triIndices, triVerts, keepBucket);
        }
      }

      if (extractedAny) {
        Object.keys(buckets).forEach(function (cname) {
          var b = buckets[cname];
          if (b.position && b.position.length > 0) {
            corners[cname].parts.push({ geo: buildGeoFromBucket(geo, b), material: mesh.material });
          }
        });
        if (keepBucket.position && keepBucket.position.length > 0) {
          var newBodyGeo = buildGeoFromBucket(geo, keepBucket);
          newBodyGeo.computeBoundingSphere();
          mesh.geometry = newBodyGeo;
        } else if (mesh.parent) {
          mesh.parent.remove(mesh);
        }
      }
    });

    Object.keys(corners).forEach(function (cname) {
      var info = corners[cname];
      if (info.parts.length === 0 || info.box.isEmpty()) return;

      var center = new THREE.Vector3();
      info.box.getCenter(center);

      var wheelGroup = new THREE.Group();
      wheelGroup.name = cname;
      wheelGroup.position.copy(center);
      wheelGroup.userData.wheelRadius = Math.max(0.20, (info.box.max.y - info.box.min.y) * 0.5);

      info.parts.forEach(function (part) {
        part.geo.translate(-center.x, -center.y, -center.z);
        part.geo.computeBoundingSphere();
        var subMesh = new THREE.Mesh(part.geo, part.material);
        subMesh.castShadow = true;
        subMesh.receiveShadow = true;
        wheelGroup.add(subMesh);
      });

      scene.add(wheelGroup);
    });
  }

  function cleanSketchUpScene(scene) {
    var toRemove = [];
    scene.traverse(function (child) {
      if (child.isLineSegments || child.isLine || child.name === 'mesh-skp-edges' || child.name === 'mesh-32') {
        toRemove.push(child);
        return;
      }
      if (child.isMesh) {
        if (child.material && child.material.name === '[Color A05]') {
          toRemove.push(child);
          return;
        }
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    toRemove.forEach(function (node) {
      if (node.parent) node.parent.remove(node);
    });
  }

  function prepareCarModel(scene, carDef) {
    cleanSketchUpScene(scene);
    if (carDef.wheelMode === 'split' || carDef.wheelMode === 'split_with_rims') {
      splitCarWheels(scene, carDef.wheelMode === 'split_with_rims');
    } else if (carDef.wheelMode === 'split_zones' && carDef.wheelZones) {
      splitCarWheelsByZones(scene, carDef.wheelZones);
    }
    return scene;
  }

  function preloadAllAssets(cars, envAssets, onProgress) {
    var gltfLoader = getLoader();
    var items = [];
    var seen = {};

    (cars || []).forEach(function (c) {
      if (c.glb && !seen[c.glb]) {
        seen[c.glb] = true;
        items.push({ url: c.glb, kind: 'car', carDef: c });
      }
    });

    if (envAssets) {
      Object.keys(envAssets).forEach(function (k) {
        var url = envAssets[k];
        if (url && !seen[url]) {
          seen[url] = true;
          items.push({ url: url, kind: k });
        }
      });
    }

    if (!gltfLoader) {
      var err = 'THREE.GLTFLoader failed to initialize.';
      items.forEach(function (it) { gltfErrors[it.url] = err; });
      return Promise.resolve({ ok: false, errors: gltfErrors });
    }

    var done = 0;
    var fractions = new Array(items.length).fill(0);

    function emitProgress() {
      if (!onProgress) return;
      var sum = 0;
      for (var i = 0; i < fractions.length; i++) sum += fractions[i];
      onProgress(done, items.length, sum / Math.max(1, items.length));
    }

    var promises = items.map(function (item, idx) {
      return new Promise(function (resolve) {
        gltfLoader.load(
          encodeAssetUrl(item.url),
          function (gltf) {
            if (!gltf || !gltf.scene) {
              gltfErrors[item.url] = 'GLB contains no 3D scene: ' + item.url;
            } else if (item.kind === 'car') {
              gltfCache[item.url] = prepareCarModel(gltf.scene, item.carDef);
            } else {
              cleanSketchUpScene(gltf.scene);
              gltfCache[item.url] = gltf.scene;
            }
            fractions[idx] = 1;
            done++;
            emitProgress();
            resolve();
          },
          function (xhr) {
            if (xhr && xhr.lengthComputable && xhr.total > 0) {
              fractions[idx] = Math.min(0.98, xhr.loaded / xhr.total);
              emitProgress();
            }
          },
          function (err) {
            var msg = (err && err.message) ? err.message : String(err || 'Load error');
            gltfErrors[item.url] = 'Failed to load ' + item.url + ' (' + msg + ')';
            console.error('Asset load failed:', item.url, err);
            fractions[idx] = 1;
            done++;
            emitProgress();
            resolve();
          }
        );
      });
    });

    return Promise.all(promises).then(function () {
      return {
        ok: Object.keys(gltfErrors).length === 0,
        errors: Object.assign({}, gltfErrors)
      };
    });
  }

  function getEnvAsset(url) {
    return gltfCache[url] || null;
  }

  function getLoadErrors() {
    return Object.keys(gltfErrors).map(function (url) {
      return { url: url, message: gltfErrors[url] };
    });
  }

  function createCarMesh(carDef, colorSpec, isTraffic) {
    var root = new THREE.Group();
    var bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    var cached = gltfCache[carDef.glb];
    if (!cached) {
      return {
        root: root,
        bodyGroup: bodyGroup,
        hoodCamPos: new THREE.Object3D(),
        hoodCamLook: new THREE.Object3D(),
        error: gltfErrors[carDef.glb] || ('3D vehicle model missing: ' + carDef.glb),
        setColorPref: function () {},
        setHeadlights: function () {},
        isHeadlightsOn: function () { return false; },
        updateVisuals: function () {}
      };
    }

    var scale = carDef.scale || 1.0;
    var rotY = (carDef.rotY !== undefined) ? carDef.rotY : Math.PI;
    var spinSign = (Math.abs(rotY) < 0.1) ? -1 : 1;

    var modelWrap = new THREE.Group();
    modelWrap.rotation.y = rotY;
    modelWrap.scale.set(scale, scale, scale);
    bodyGroup.add(modelWrap);

    var clone = cached.clone();
    snapshotOriginalMaterials(clone);
    applyVehicleColorSpec(clone, carDef, colorSpec);
    modelWrap.add(clone);

    // Wire front-wheel steering pivots cleanly around each wheel's exact local axle center
    var flWheel = clone.getObjectByName('wheel-front-left') || null;
    var frWheel = clone.getObjectByName('wheel-front-right') || null;
    var rlWheel = clone.getObjectByName('wheel-back-left') || null;
    var rrWheel = clone.getObjectByName('wheel-back-right') || null;

    // For rotY === 0 (front faces -Z), raw Front/Left naming in +Z space is inverted in X/Z
    if (Math.abs(rotY) < 0.1 && flWheel && frWheel && rlWheel && rrWheel) {
      var tmpFL = flWheel, tmpFR = frWheel, tmpRL = rlWheel, tmpRR = rrWheel;
      // When rotY=0, -Z is front and +Z is back, so back buckets are actually FRONT wheels!
      flWheel = tmpRL;
      frWheel = tmpRR;
      rlWheel = tmpFL;
      rrWheel = tmpFR;
    }

    var flPivot = new THREE.Group();
    var frPivot = new THREE.Group();
    function wrapFrontWheel(wheelNode, pivot) {
      if (!wheelNode || !wheelNode.parent) return;
      var parent = wheelNode.parent;
      pivot.position.copy(wheelNode.position);
      wheelNode.position.set(0, 0, 0);
      parent.add(pivot);
      pivot.add(wheelNode);
    }
    wrapFrontWheel(flWheel, flPivot);
    wrapFrontWheel(frWheel, frPivot);

    // Center horizontally & align tires cleanly to ground Y = 0 in bodyGroup space (post-rotY, post-scale)
    bodyGroup.updateMatrixWorld(true);
    var worldBox = new THREE.Box3().setFromObject(modelWrap);
    var sizeVec = new THREE.Vector3(2.0, 1.4, 4.7);
    var boxMinZ = -2.35;
    if (!worldBox.isEmpty()) {
      var worldCenter = new THREE.Vector3();
      worldBox.getCenter(worldCenter);
      modelWrap.position.x -= worldCenter.x;
      modelWrap.position.y -= worldBox.min.y;
      modelWrap.position.z -= worldCenter.z;

      modelWrap.updateMatrixWorld(true);
      worldBox.setFromObject(modelWrap);
      worldBox.getSize(sizeVec);
      boxMinZ = worldBox.min.z;
    }

    var headlightBeam = null;
    var headlightsOn = true;
    if (!isTraffic) {
      headlightBeam = new THREE.SpotLight(0xfffbeb, 1.15, 46, Math.PI / 5.2, 0.55, 1.3);
      headlightBeam.position.set(0, sizeVec.y * 0.45, boxMinZ + 0.08);
      var targetObj = new THREE.Object3D();
      targetObj.position.set(0, 0, boxMinZ - 20);
      bodyGroup.add(headlightBeam, targetObj);
      headlightBeam.target = targetObj;
    }

    var hoodCamPos = new THREE.Object3D();
    hoodCamPos.position.set(0, sizeVec.y + 0.16, boxMinZ + sizeVec.z * 0.36);
    var hoodCamLook = new THREE.Object3D();
    hoodCamLook.position.set(0, sizeVec.y * 0.72, boxMinZ - 14);
    bodyGroup.add(hoodCamPos, hoodCamLook);

    var baseWheelRadius = (flWheel && flWheel.userData && flWheel.userData.wheelRadius) ? flWheel.userData.wheelRadius : 0.34;
    var wheelRadius = baseWheelRadius * scale;

    return {
      root: root,
      bodyGroup: bodyGroup,
      hoodCamPos: hoodCamPos,
      hoodCamLook: hoodCamLook,
      error: null,
      setColorPref: function (spec) {
        applyVehicleColorSpec(clone, carDef, spec);
      },
      setHeadlights: function (on) {
        headlightsOn = !!on;
        if (headlightBeam) headlightBeam.intensity = headlightsOn ? 1.15 : 0;
      },
      isHeadlightsOn: function () {
        return headlightsOn;
      },
      updateVisuals: function (steerAngle, forwardDist, isBraking, isReversing, pitch, roll) {
        if (flWheel) flPivot.rotation.y = steerAngle;
        if (frWheel) frPivot.rotation.y = steerAngle;

        var deltaSpin = (forwardDist / wheelRadius) * spinSign;
        if (flWheel) flWheel.rotation.x += deltaSpin;
        if (frWheel) frWheel.rotation.x += deltaSpin;
        if (rlWheel) rlWheel.rotation.x += deltaSpin;
        if (rrWheel) rrWheel.rotation.x += deltaSpin;

        bodyGroup.rotation.x = pitch;
        bodyGroup.rotation.z = roll;
      }
    };
  }

  global.CarFactory = {
    preloadAllAssets: preloadAllAssets,
    getEnvAsset: getEnvAsset,
    getLoadErrors: getLoadErrors,
    createCarMesh: createCarMesh
  };
})(window);
