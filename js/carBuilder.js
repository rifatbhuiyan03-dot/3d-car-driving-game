/**
 * GLB Vehicle Asset Loader & Instance Builder
 * Loads ONLY provided 3D car models from models/Cars models/, preserves all original
 * materials, colors, and textures without modification, removes SketchUp edge/backdrop
 * artifacts, separates merged wheel geometry into 4 rotating/steering wheels,
 * and surfaces explicit loading errors with zero placeholder/box fallbacks.
 */
(function (global) {
  'use strict';

  var gltfCache = {};  // url -> prepared THREE.Group template
  var gltfErrors = {}; // url -> error string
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

  function splitMergedWheelMeshes(scene) {
    var wheelMaterialNames = ['Profiel02', 'Tyre Side', '1'];
    var candidateMeshes = [];
    scene.updateMatrixWorld(true);

    scene.traverse(function (child) {
      if (!child.isMesh || !child.material || !child.geometry) return;
      var matName = child.material.name || '';
      if (wheelMaterialNames.indexOf(matName) === -1) return;
      var box = new THREE.Box3().setFromObject(child);
      var size = new THREE.Vector3();
      box.getSize(size);
      // Verify mesh genuinely spans across both left/right and front/rear wheels
      if (size.x > 1.2 && size.z > 1.5) {
        candidateMeshes.push({ mesh: child, box: box });
      }
    });

    if (candidateMeshes.length === 0) return;

    var combinedBox = new THREE.Box3();
    candidateMeshes.forEach(function (item) {
      combinedBox.union(item.box);
    });
    var midX = (combinedBox.min.x + combinedBox.max.x) * 0.5;
    var midZ = (combinedBox.min.z + combinedBox.max.z) * 0.5;

    var corners = {
      'wheel-front-left':  { parts: [], box: new THREE.Box3() },
      'wheel-front-right': { parts: [], box: new THREE.Box3() },
      'wheel-back-left':   { parts: [], box: new THREE.Box3() },
      'wheel-back-right':  { parts: [], box: new THREE.Box3() }
    };

    candidateMeshes.forEach(function (item) {
      var mesh = item.mesh;
      var geo = mesh.geometry;
      var posAttr = geo.attributes.position;
      if (!posAttr) return;

      var idxAttr = geo.index;
      var triVertCount = idxAttr ? idxAttr.count : posAttr.count;
      var attrNames = Object.keys(geo.attributes);

      var cornerBuckets = {
        'wheel-front-left':  {},
        'wheel-front-right': {},
        'wheel-back-left':   {},
        'wheel-back-right':  {}
      };
      Object.keys(cornerBuckets).forEach(function (cname) {
        attrNames.forEach(function (an) {
          cornerBuckets[cname][an] = [];
        });
      });

      var vPos = new THREE.Vector3();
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

        var isFront = cz > midZ;
        var isLeft = cx < midX;
        var cornerName = isFront
          ? (isLeft ? 'wheel-front-left' : 'wheel-front-right')
          : (isLeft ? 'wheel-back-left' : 'wheel-back-right');

        var bucket = cornerBuckets[cornerName];
        for (var k2 = 0; k2 < 3; k2++) {
          var vertIdx = triIndices[k2];
          corners[cornerName].box.expandByPoint(triVerts[k2]);
          for (var ai = 0; ai < attrNames.length; ai++) {
            var attrName = attrNames[ai];
            var attr = geo.attributes[attrName];
            var itemSize = attr.itemSize;
            var arr = attr.array;
            var base = vertIdx * itemSize;
            if (attrName === 'position') {
              bucket.position.push(triVerts[k2].x, triVerts[k2].y, triVerts[k2].z);
            } else {
              for (var c = 0; c < itemSize; c++) {
                bucket[attrName].push(arr[base + c]);
              }
            }
          }
        }
      }

      Object.keys(cornerBuckets).forEach(function (cname) {
        var bucket = cornerBuckets[cname];
        if (!bucket.position || bucket.position.length === 0) return;
        var partGeo = new THREE.BufferGeometry();
        attrNames.forEach(function (attrName) {
          var origAttr = geo.attributes[attrName];
          partGeo.setAttribute(
            attrName,
            new THREE.Float32BufferAttribute(bucket[attrName], origAttr.itemSize)
          );
        });
        corners[cname].parts.push({ geo: partGeo, material: mesh.material });
      });

      if (mesh.parent) mesh.parent.remove(mesh);
    });

    Object.keys(corners).forEach(function (cname) {
      var info = corners[cname];
      if (info.parts.length === 0 || info.box.isEmpty()) return;

      var center = new THREE.Vector3();
      info.box.getCenter(center);

      var wheelGroup = new THREE.Group();
      wheelGroup.name = cname;
      wheelGroup.position.copy(center);
      wheelGroup.userData.wheelRadius = Math.max(0.22, (info.box.max.y - info.box.min.y) * 0.5);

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

  function prepareLoadedModel(scene) {
    var toRemove = [];
    scene.traverse(function (child) {
      // Remove SketchUp black wireframe lines and the stray flat reference wallpaper (mesh-32)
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

    splitMergedWheelMeshes(scene);
    return scene;
  }

  function preloadAllModels(cars, onProgress) {
    var gltfLoader = getLoader();
    if (!gltfLoader) {
      var loaderErr = 'THREE.GLTFLoader is missing or failed to initialize.';
      cars.forEach(function (c) {
        if (c.glb) gltfErrors[c.glb] = loaderErr;
      });
      return Promise.resolve({ ok: false, errors: gltfErrors });
    }

    var uniqueUrls = [];
    cars.forEach(function (c) {
      if (c.glb && uniqueUrls.indexOf(c.glb) === -1) uniqueUrls.push(c.glb);
    });

    var done = 0;
    var promises = uniqueUrls.map(function (url) {
      return new Promise(function (resolve) {
        var encodedUrl = encodeAssetUrl(url);
        gltfLoader.load(
          encodedUrl,
          function (gltf) {
            if (!gltf || !gltf.scene) {
              gltfErrors[url] = 'Loaded GLB contained no 3D scene: ' + url;
            } else {
              gltfCache[url] = prepareLoadedModel(gltf.scene);
            }
            done++;
            if (onProgress) onProgress(done, uniqueUrls.length, 1);
            resolve();
          },
          function (xhr) {
            if (xhr && xhr.lengthComputable && xhr.total > 0 && onProgress) {
              onProgress(done, uniqueUrls.length, Math.min(0.99, xhr.loaded / xhr.total));
            }
          },
          function (err) {
            var msg = (err && err.message) ? err.message : String(err || 'Network or parse failure');
            gltfErrors[url] = 'Failed to load ' + url + ' (' + msg + ')';
            console.error('GLB load failed:', url, err);
            done++;
            if (onProgress) onProgress(done, uniqueUrls.length, 1);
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

  function getLoadErrors() {
    return Object.keys(gltfErrors).map(function (url) {
      return { url: url, message: gltfErrors[url] };
    });
  }

  function createCarMesh(carDef, _unused, isTraffic) {
    var root = new THREE.Group();
    var bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    var cached = gltfCache[carDef.glb];
    if (!cached) {
      var errMsg = gltfErrors[carDef.glb] || ('3D model not loaded: ' + carDef.glb);
      return {
        root: root,
        bodyGroup: bodyGroup,
        hoodCamPos: new THREE.Object3D(),
        hoodCamLook: new THREE.Object3D(),
        error: errMsg,
        setHeadlights: function () {},
        isHeadlightsOn: function () { return false; },
        updateVisuals: function () {}
      };
    }

    var scale = carDef.scale || 1.0;
    var modelWrap = new THREE.Group();
    modelWrap.rotation.y = Math.PI; // Model front points +Z; rotate 180 deg to align with -Z forward
    modelWrap.scale.set(scale, scale, scale);
    bodyGroup.add(modelWrap);

    var clone = cached.clone();
    modelWrap.add(clone);

    // Wire up steering pivots on separated front wheel groups
    var flWheel = clone.getObjectByName('wheel-front-left') || null;
    var frWheel = clone.getObjectByName('wheel-front-right') || null;
    var rlWheel = clone.getObjectByName('wheel-back-left') || null;
    var rrWheel = clone.getObjectByName('wheel-back-right') || null;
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

    // Center horizontally & align tire bottoms cleanly to Y = 0
    clone.updateMatrixWorld(true);
    var rawBox = new THREE.Box3().setFromObject(clone);
    if (!rawBox.isEmpty()) {
      var rawCenter = new THREE.Vector3();
      rawBox.getCenter(rawCenter);
      clone.position.x -= rawCenter.x;
      clone.position.y -= rawBox.min.y;
      clone.position.z -= rawCenter.z;
    }

    modelWrap.updateMatrixWorld(true);
    var worldBox = new THREE.Box3().setFromObject(modelWrap);
    var sizeVec = new THREE.Vector3(2.1, 1.5, 4.7);
    var boxMinZ = -2.35;
    if (!worldBox.isEmpty()) {
      worldBox.getSize(sizeVec);
      boxMinZ = worldBox.min.z;
    }

    // Dynamic road headlight illumination beam (no extra meshes covering original lights)
    var headlightBeam = null;
    var headlightsOn = true;
    if (!isTraffic) {
      headlightBeam = new THREE.SpotLight(0xfffbeb, 1.2, 46, Math.PI / 5.2, 0.55, 1.3);
      headlightBeam.position.set(0, sizeVec.y * 0.45, boxMinZ + 0.08);
      var targetObj = new THREE.Object3D();
      targetObj.position.set(0, 0, boxMinZ - 20);
      bodyGroup.add(headlightBeam, targetObj);
      headlightBeam.target = targetObj;
    }

    // First-person roof/hood camera above windshield so cabin never blocks road view
    var hoodCamPos = new THREE.Object3D();
    hoodCamPos.position.set(0, sizeVec.y + 0.14, boxMinZ + sizeVec.z * 0.36);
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
      setHeadlights: function (on) {
        headlightsOn = !!on;
        if (headlightBeam) headlightBeam.intensity = headlightsOn ? 1.2 : 0;
      },
      isHeadlightsOn: function () {
        return headlightsOn;
      },
      updateVisuals: function (steerAngle, forwardDist, isBraking, isReversing, pitch, roll) {
        if (flPivot) flPivot.rotation.y = steerAngle;
        if (frPivot) frPivot.rotation.y = steerAngle;

        var deltaSpin = forwardDist / wheelRadius;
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
    preloadAllModels: preloadAllModels,
    createCarMesh: createCarMesh,
    getLoadErrors: getLoadErrors
  };
})(window);
