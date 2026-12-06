/**
 * GLB Vehicle Asset Loader & Instance Builder (Kenney Car Kit CC0 1.0)
 * Preloads & caches each .glb model once, clones instances with shared geometries,
 * performs non-destructive colormap swatch recoloring, adds racing stripes,
 * configures front-wheel steering pivots, rolling rotation, headlights & brake lights.
 */
(function (global) {
  'use strict';

  var gltfCache = {}; // url -> { scene, bounds }
  var recoloredMatCache = {}; // cacheKey -> MeshStandardMaterial
  var loader = null;

  function getLoader() {
    if (!loader && typeof THREE.GLTFLoader === 'function') {
      loader = new THREE.GLTFLoader();
    }
    return loader;
  }

  function preloadAllModels(cars, onProgress) {
    var gltfLoader = getLoader();
    if (!gltfLoader) return Promise.resolve();

    var uniqueUrls = [];
    cars.forEach(function (c) {
      if (c.glb && uniqueUrls.indexOf(c.glb) === -1) uniqueUrls.push(c.glb);
    });

    var done = 0;
    var promises = uniqueUrls.map(function (url) {
      return new Promise(function (resolve) {
        gltfLoader.load(
          url,
          function (gltf) {
            gltf.scene.traverse(function (child) {
              if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
              }
            });
            gltfCache[url] = gltf.scene;
            done++;
            if (onProgress) onProgress(done, uniqueUrls.length);
            resolve();
          },
          undefined,
          function (err) {
            console.warn('Failed to load GLB:', url, err);
            done++;
            if (onProgress) onProgress(done, uniqueUrls.length);
            resolve();
          }
        );
      });
    });

    return Promise.all(promises);
  }

  function parseHexValue(colorInput) {
    if (typeof colorInput === 'number' && isFinite(colorInput)) return colorInput >>> 0;
    if (typeof colorInput === 'string') {
      var clean = colorInput.trim().replace(/^#/, '');
      if (/^[0-9a-fA-F]{6}$/.test(clean)) return parseInt(clean, 16);
    }
    return 0xdc2626;
  }

  function hexToRgb(hex) {
    var val = parseHexValue(hex);
    return {
      r: (val >> 16) & 255,
      g: (val >> 8) & 255,
      b: val & 255
    };
  }

  function createRecoloredMaterial(sourceMat, swatch, colorHex) {
    if (!sourceMat || !sourceMat.map || !sourceMat.map.image) return sourceMat;
    var normHex = parseHexValue(colorHex);
    var img = sourceMat.map.image;
    var w = img.width || 512;
    var h = img.height || 512;
    var key = (sourceMat.map.uuid || 'tex') + '_' + swatch[0] + '_' + swatch[1] + '_' + normHex;
    if (recoloredMatCache[key]) return recoloredMatCache[key];

    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    var ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);

    // Kenney colormap is an 8x4 grid. GLTF flipY=false uses top-to-bottom V, so row index in canvas:
    var cellW = Math.floor(w / 8);
    var cellH = Math.floor(h / 4);
    var sx = swatch[0] * cellW;
    var sy = swatch[1] * cellH;

    var rgb = hexToRgb(normHex);
    var lightCss = 'rgb(' + Math.min(255, Math.round(rgb.r * 1.12 + 12)) + ',' +
      Math.min(255, Math.round(rgb.g * 1.12 + 12)) + ',' +
      Math.min(255, Math.round(rgb.b * 1.12 + 12)) + ')';
    var shadeCss = 'rgb(' + Math.max(0, Math.round(rgb.r * 0.80)) + ',' +
      Math.max(0, Math.round(rgb.g * 0.80)) + ',' +
      Math.max(0, Math.round(rgb.b * 0.80)) + ')';

    // Preserve Kenney's 2-half swatch shading inside the target cell (body paint cell only)
    ctx.fillStyle = lightCss;
    ctx.fillRect(sx, sy, Math.ceil(cellW * 0.5), cellH);
    ctx.fillStyle = shadeCss;
    ctx.fillRect(sx + Math.floor(cellW * 0.5), sy, Math.ceil(cellW * 0.5), cellH);

    var newTex = new THREE.CanvasTexture(c);
    newTex.flipY = sourceMat.map.flipY;
    newTex.encoding = sourceMat.map.encoding || THREE.sRGBEncoding;
    newTex.magFilter = sourceMat.map.magFilter;
    newTex.minFilter = sourceMat.map.minFilter;
    newTex.needsUpdate = true;

    var mat = sourceMat.clone();
    mat.map = newTex;
    mat.roughness = 0.42;
    mat.metalness = 0.12;
    mat.needsUpdate = true;

    recoloredMatCache[key] = mat;
    return mat;
  }

  function snapshotOriginalMaterials(modelGroup) {
    modelGroup.traverse(function (child) {
      if (child.isMesh && child.material && !child.userData._origMat) {
        child.userData._origMat = child.material;
      }
    });
  }

  function restoreUntouchedGLBMaterials(modelGroup) {
    modelGroup.traverse(function (child) {
      if (child.isMesh && child.userData._origMat) {
        child.material = child.userData._origMat;
      }
    });
  }

  function applyVehicleColor(modelGroup, carDef, colorHex) {
    if (!carDef.swatch || !carDef.allowCustomColor) {
      restoreUntouchedGLBMaterials(modelGroup);
      return;
    }
    modelGroup.traverse(function (child) {
      if (!child.isMesh || !child.material) return;
      if (!child.userData._origMat) child.userData._origMat = child.material;
      // Preserve wheels and grilles strictly on their original GLB material
      if (child.name && (child.name.indexOf('wheel-') === 0 || child.name === 'grill')) {
        child.material = child.userData._origMat;
        return;
      }
      child.material = createRecoloredMaterial(child.userData._origMat, carDef.swatch, colorHex);
    });
  }

  function restoreOriginalColor(modelGroup, carDef) {
    if (carDef.factoryHex != null && carDef.swatch && carDef.allowCustomColor) {
      applyVehicleColor(modelGroup, carDef, carDef.factoryHex);
    } else {
      restoreUntouchedGLBMaterials(modelGroup);
    }
  }

  function applyColorSpec(modelGroup, carDef, colorSpec) {
    if (!colorSpec || colorSpec === 'original') {
      restoreOriginalColor(modelGroup, carDef);
      return;
    }
    if (typeof colorSpec === 'object') {
      if (colorSpec.mode !== 'custom' || !carDef.allowCustomColor || !carDef.swatch) {
        restoreOriginalColor(modelGroup, carDef);
      } else {
        applyVehicleColor(modelGroup, carDef, colorSpec.hex || carDef.factoryHex || 0xdc2626);
      }
      return;
    }
    if (carDef.swatch && carDef.allowCustomColor) {
      applyVehicleColor(modelGroup, carDef, colorSpec);
    } else {
      restoreOriginalColor(modelGroup, carDef);
    }
  }

  function createCarMesh(carDef, colorSpec, isTraffic) {
    var root = new THREE.Group();
    var bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    var scale = carDef.scale || 1.9;
    var scaleZ = carDef.scaleZ || 1.0;

    var cached = gltfCache[carDef.glb];
    var modelWrap = new THREE.Group();
    modelWrap.rotation.y = Math.PI; // Kenney models face +Z; rotate to match game -Z forward
    modelWrap.scale.set(scale, scale, scale * scaleZ);
    bodyGroup.add(modelWrap);

    var flWheel = null;
    var frWheel = null;
    var rlWheel = null;
    var rrWheel = null;
    var flPivot = new THREE.Group();
    var frPivot = new THREE.Group();

    var sizeVec = new THREE.Vector3(1.9, 1.3, 4.0);
    var boxMinZ = -2.0;
    var boxMaxZ = 2.0;

    if (cached) {
      var clone = cached.clone();
      modelWrap.add(clone);

      // Snapshot untouched original GLB materials before any customization
      snapshotOriginalMaterials(clone);
      applyColorSpec(clone, carDef, colorSpec);

      // Wire up steering pivots on front wheels without breaking GLB hierarchy
      var wheelsByName = {};
      clone.traverse(function (node) {
        if (node.name === 'wheel-front-left' || node.name === 'wheel-front-right' ||
            node.name === 'wheel-back-left' || node.name === 'wheel-back-right') {
          wheelsByName[node.name] = node;
        }
      });

      function wrapFrontWheel(wheelNode, pivot) {
        if (!wheelNode || !wheelNode.parent) return;
        var parent = wheelNode.parent;
        pivot.position.copy(wheelNode.position);
        wheelNode.position.set(0, 0, 0);
        parent.add(pivot);
        pivot.add(wheelNode);
      }

      flWheel = wheelsByName['wheel-front-left'];
      frWheel = wheelsByName['wheel-front-right'];
      rlWheel = wheelsByName['wheel-back-left'];
      rrWheel = wheelsByName['wheel-back-right'];
      wrapFrontWheel(flWheel, flPivot);
      wrapFrontWheel(frWheel, frPivot);

      // Ground alignment using bounding box
      clone.updateMatrixWorld(true);
      var box = new THREE.Box3().setFromObject(modelWrap);
      if (isFinite(box.min.y)) {
        modelWrap.position.y -= box.min.y;
      }
      box.setFromObject(modelWrap);
      box.getSize(sizeVec);
      boxMinZ = box.min.z;
      boxMaxZ = box.max.z;

      // Racing stripes decal for White Striped Sports Car (#15)
      if (carDef.racingStripes) {
        var stripeMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35 });
        var hoodStripeL = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.025, sizeVec.z * 0.22), stripeMat);
        hoodStripeL.position.set(-0.15, sizeVec.y * 0.56, boxMinZ + sizeVec.z * 0.20);
        var hoodStripeR = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.025, sizeVec.z * 0.22), stripeMat);
        hoodStripeR.position.set(0.15, sizeVec.y * 0.56, boxMinZ + sizeVec.z * 0.20);
        var roofStripeL = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.025, sizeVec.z * 0.26), stripeMat);
        roofStripeL.position.set(-0.15, sizeVec.y + 0.008, boxMinZ + sizeVec.z * 0.54);
        var roofStripeR = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.025, sizeVec.z * 0.26), stripeMat);
        roofStripeR.position.set(0.15, sizeVec.y + 0.008, boxMinZ + sizeVec.z * 0.54);
        bodyGroup.add(hoodStripeL, hoodStripeR, roofStripeL, roofStripeR);
      }
    } else {
      var fallbackHex = (colorSpec && typeof colorSpec === 'object') ? parseHexValue(colorSpec.hex || 0x2563eb) : parseHexValue(colorSpec || 0x2563eb);
      var fallback = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 1.1, 4.0),
        new THREE.MeshStandardMaterial({ color: fallbackHex })
      );
      fallback.position.y = 0.7;
      bodyGroup.add(fallback);
    }

    // Dynamic working brake lights + headlights aligned cleanly to GLB bounds
    var tailMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xff1111,
      emissiveIntensity: 0.55,
      roughness: 0.2
    });
    var headlightBeam = null;
    var headMat = null;
    var headlightsOn = true;

    var hw = sizeVec.x * 0.5;

    if (!isTraffic) {
      var tlGeo = new THREE.BoxGeometry(0.28, 0.10, 0.04);
      var tlL = new THREE.Mesh(tlGeo, tailMat);
      tlL.position.set(-hw * 0.58, sizeVec.y * 0.44, boxMaxZ - 0.02);
      var tlR = new THREE.Mesh(tlGeo, tailMat);
      tlR.position.set(hw * 0.58, sizeVec.y * 0.44, boxMaxZ - 0.02);
      bodyGroup.add(tlL, tlR);

      headMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xfffbeb,
        emissiveIntensity: 1.5
      });
      var hlGeo = new THREE.BoxGeometry(0.26, 0.10, 0.04);
      var hlL = new THREE.Mesh(hlGeo, headMat);
      hlL.position.set(-hw * 0.58, sizeVec.y * 0.42, boxMinZ + 0.03);
      var hlR = new THREE.Mesh(hlGeo, headMat);
      hlR.position.set(hw * 0.58, sizeVec.y * 0.42, boxMinZ + 0.03);
      bodyGroup.add(hlL, hlR);

      headlightBeam = new THREE.SpotLight(0xfffbeb, 1.15, 42, Math.PI / 5.5, 0.55, 1.35);
      headlightBeam.position.set(0, sizeVec.y * 0.52, boxMinZ + 0.05);
      var targetObj = new THREE.Object3D();
      targetObj.position.set(0, 0, boxMinZ - 18);
      bodyGroup.add(headlightBeam, targetObj);
      headlightBeam.target = targetObj;
    }

    // First-person hood/roof camera mounted cleanly above windshield so cabin never blocks view!
    var hoodCamPos = new THREE.Object3D();
    hoodCamPos.position.set(0, sizeVec.y + 0.14, boxMinZ + sizeVec.z * 0.36);
    var hoodCamLook = new THREE.Object3D();
    hoodCamLook.position.set(0, sizeVec.y * 0.72, boxMinZ - 14);
    bodyGroup.add(hoodCamPos, hoodCamLook);

    var wheelRadius = 0.32 * scale;

    return {
      root: root,
      bodyGroup: bodyGroup,
      hoodCamPos: hoodCamPos,
      hoodCamLook: hoodCamLook,
      setColor: function (hex) {
        if (!carDef.swatch || !carDef.allowCustomColor) return;
        applyVehicleColor(modelWrap, carDef, hex);
      },
      setOriginalColor: function () {
        restoreOriginalColor(modelWrap, carDef);
      },
      setColorPref: function (spec) {
        applyColorSpec(modelWrap, carDef, spec);
      },
      setHeadlights: function (on) {
        headlightsOn = !!on;
        if (headlightBeam) headlightBeam.intensity = headlightsOn ? 1.15 : 0;
        if (headMat) headMat.emissiveIntensity = headlightsOn ? 1.4 : 0.15;
      },
      isHeadlightsOn: function () {
        return headlightsOn;
      },
      updateVisuals: function (steerAngle, forwardDist, isBraking, isReversing, pitch, roll) {
        // Because modelWrap is rotated Math.PI around Y, negate steerAngle for matching visual turn
        if (flPivot) flPivot.rotation.y = steerAngle;
        if (frPivot) frPivot.rotation.y = steerAngle;

        var deltaSpin = forwardDist / wheelRadius;
        if (flWheel) flWheel.rotation.x += deltaSpin;
        if (frWheel) frWheel.rotation.x += deltaSpin;
        if (rlWheel) rlWheel.rotation.x += deltaSpin;
        if (rrWheel) rrWheel.rotation.x += deltaSpin;

        bodyGroup.rotation.x = pitch;
        bodyGroup.rotation.z = roll;
        if (tailMat) tailMat.emissiveIntensity = isBraking ? 3.2 : 0.45;
      }
    };
  }

  global.CarFactory = {
    preloadAllModels: preloadAllModels,
    createCarMesh: createCarMesh
  };
})(window);
