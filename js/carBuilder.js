/**
 * High-Craft Smooth Lofted 3D Automotive Builder (4-Door BMW M4 Sports Sedan & Garage Fleet)
 * Uses Catmull-Rom subdivided parametric BufferGeometry surfaces (zero cube/box body),
 * sculpted twin-kidney grille, curved LED headlights & L-shaped taillights, transparent windows,
 * 4 side doors with handles, visible interior & rotating steering wheel, and forged M wheels.
 */
(function (global) {
  'use strict';

  var sharedTreadTex = null;
  var sharedShadowTex = null;
  var sharedCarbonTex = null;

  function getTreadTex() {
    if (!sharedTreadTex) sharedTreadTex = global.TextureFactory.createTireTreadTexture();
    return sharedTreadTex;
  }

  function getShadowTex() {
    if (!sharedShadowTex) sharedShadowTex = global.TextureFactory.createContactShadowTexture();
    return sharedShadowTex;
  }

  function getCarbonTex() {
    if (!sharedCarbonTex) sharedCarbonTex = global.TextureFactory.createCarbonTexture();
    return sharedCarbonTex;
  }

  /**
   * Catmull-Rom smooth longitudinal interpolation of cross-section stations
   * so front bumper, hood, fenders, doors, and rear haunches have organic curvature.
   */
  function subdivideStationsSmooth(stations, outputCount) {
    var ptCount = stations[0].pts.length;
    var curves = [];
    for (var c = 0; c < ptCount; c++) {
      var ctrl = [];
      for (var r = 0; r < stations.length; r++) {
        ctrl.push(new THREE.Vector3(stations[r].pts[c][0], stations[r].pts[c][1], stations[r].z));
      }
      curves.push(new THREE.CatmullRomCurve3(ctrl, false, 'catmullrom', 0.45));
    }

    var out = [];
    for (var i = 0; i < outputCount; i++) {
      var u = i / (outputCount - 1);
      var pts = [];
      var zSum = 0;
      for (var k = 0; k < ptCount; k++) {
        var v = curves[k].getPointAt(u);
        pts.push([v.x, v.y]);
        zSum += v.z;
      }
      out.push({ z: zSum / ptCount, pts: pts });
    }
    return out;
  }

  function buildLoftedMeshGeometry(stations) {
    var cols = stations[0].pts.length;
    var rows = stations.length;
    var positions = [];
    var uvs = [];
    var indices = [];

    // Right half (+X)
    for (var r = 0; r < rows; r++) {
      var st = stations[r];
      var v = r / (rows - 1);
      for (var c = 0; c < cols; c++) {
        positions.push(st.pts[c][0], st.pts[c][1], st.z);
        uvs.push(c / (cols - 1), v);
      }
    }
    for (var r2 = 0; r2 < rows - 1; r2++) {
      for (var c2 = 0; c2 < cols - 1; c2++) {
        var a = r2 * cols + c2;
        var b = (r2 + 1) * cols + c2;
        var d = (r2 + 1) * cols + (c2 + 1);
        var e = r2 * cols + (c2 + 1);
        indices.push(a, e, d, a, d, b);
      }
    }

    // Left half (-X mirrored)
    var leftOffset = rows * cols;
    for (var lr = 0; lr < rows; lr++) {
      var lst = stations[lr];
      var lv = lr / (rows - 1);
      for (var lc = 0; lc < cols; lc++) {
        positions.push(-lst.pts[lc][0], lst.pts[lc][1], lst.z);
        uvs.push(lc / (cols - 1), lv);
      }
    }
    for (var lr2 = 0; lr2 < rows - 1; lr2++) {
      for (var lc2 = 0; lc2 < cols - 1; lc2++) {
        var la = leftOffset + lr2 * cols + lc2;
        var lb = leftOffset + (lr2 + 1) * cols + lc2;
        var ld = leftOffset + (lr2 + 1) * cols + (lc2 + 1);
        var le = leftOffset + lr2 * cols + (lc2 + 1);
        indices.push(la, ld, le, la, lb, ld);
      }
    }

    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  function buildBodyStations(len, w, wheelR, style) {
    var hl = len * 0.5;
    var hw = w * 0.5;
    var frontAxle = -len * 0.31;
    var rearAxle = len * 0.31;
    var isSUV = style === 'suv';
    var isSuper = style === 'supercar';
    var isHatch = style === 'hatch';

    var baseClearance = isSUV ? wheelR * 0.54 : wheelR * 0.40;
    var beltBase = isSUV ? 1.06 : (isSuper ? 0.79 : 0.91);
    var hoodPeak = isSUV ? 1.02 : (isSuper ? 0.72 : 0.86);

    function archLift(z) {
      var df = Math.abs(z - frontAxle);
      var dr = Math.abs(z - rearAxle);
      var r = wheelR * 1.24;
      var lift = 0;
      if (df < r) lift = Math.max(lift, Math.sqrt(Math.max(0, r * r - df * df)) * 0.90);
      if (dr < r) lift = Math.max(lift, Math.sqrt(Math.max(0, r * r - dr * dr)) * 0.90);
      return lift;
    }

    var defs = [
      { z: -hl - 0.03, wScale: 0.56, bot: baseClearance + 0.05, midY: 0.42, belt: 0.50, hood: 0.54, dome: 0.56 },
      { z: -hl + 0.14, wScale: 0.86, bot: baseClearance + 0.02, midY: 0.48, belt: 0.65, hood: 0.69, dome: 0.73 },
      { z: -hl + 0.42, wScale: 0.98, bot: baseClearance + archLift(-hl + 0.42), midY: 0.55, belt: 0.77, hood: hoodPeak * 0.91, dome: hoodPeak * 0.96 },
      { z: frontAxle,  wScale: 1.03, bot: baseClearance + archLift(frontAxle),  midY: 0.68, belt: 0.85, hood: hoodPeak, dome: hoodPeak + 0.05 },
      { z: -len * 0.18, wScale: 0.99, bot: baseClearance + archLift(-len * 0.18), midY: 0.54, belt: beltBase - 0.03, hood: hoodPeak + 0.02, dome: hoodPeak + 0.06 },
      { z: -len * 0.08, wScale: 0.96, bot: baseClearance, midY: 0.52, belt: beltBase - 0.01, hood: beltBase, dome: beltBase + 0.02 },
      { z: 0.0,         wScale: 0.96, bot: baseClearance, midY: 0.53, belt: beltBase, hood: beltBase + 0.01, dome: beltBase + 0.01 },
      { z: len * 0.16,  wScale: 1.00, bot: baseClearance + archLift(len * 0.16), midY: 0.56, belt: beltBase + 0.03, hood: beltBase + 0.03, dome: beltBase + 0.02 },
      { z: rearAxle,    wScale: 1.04, bot: baseClearance + archLift(rearAxle),  midY: 0.70, belt: beltBase + 0.06, hood: beltBase + 0.06, dome: beltBase + 0.05 },
      { z: hl - 0.34,   wScale: 0.98, bot: baseClearance + 0.05, midY: 0.56, belt: beltBase + 0.04, hood: beltBase + 0.05, dome: beltBase + 0.04 },
      { z: hl - 0.08,   wScale: 0.86, bot: baseClearance + 0.08, midY: 0.52, belt: beltBase - 0.01, hood: beltBase, dome: beltBase },
      { z: hl + 0.03,   wScale: 0.64, bot: baseClearance + 0.10, midY: 0.46, belt: beltBase - 0.07, hood: beltBase - 0.05, dome: beltBase - 0.05 }
    ];

    if (isHatch || isSUV) {
      defs[9].belt += 0.05;
      defs[10].belt += 0.04;
    }

    var raw = defs.map(function (d) {
      var xMax = hw * d.wScale;
      var yMid = Math.max(d.bot + 0.04, d.midY);
      return {
        z: d.z,
        pts: [
          [0, d.bot],
          [xMax * 0.78, d.bot + 0.01],
          [xMax * 0.97, d.bot + (yMid - d.bot) * 0.45],
          [xMax, yMid],
          [xMax * 0.94, (yMid + d.belt) * 0.52],
          [xMax * 0.90, d.belt],
          [xMax * 0.70, d.hood],
          [0, d.dome]
        ]
      };
    });

    return subdivideStationsSmooth(raw, 26);
  }

  function buildCabinGlassStations(len, w, style) {
    var hl = len * 0.5;
    var hw = w * 0.5;
    var isSUV = style === 'suv';
    var isSuper = style === 'supercar';
    var isHatch = style === 'hatch';

    var beltY = isSUV ? 1.04 : (isSuper ? 0.78 : 0.90);
    var roofY = isSUV ? 1.68 : (isHatch ? 1.43 : (isSuper ? 1.18 : 1.39));

    var defs = isSUV ? [
      { z: -hl * 0.44, wScale: 0.80, bot: beltY, top: beltY + 0.06 },
      { z: -hl * 0.18, wScale: 0.74, bot: beltY + 0.02, top: roofY },
      { z: hl * 0.35,  wScale: 0.74, bot: beltY + 0.04, top: roofY },
      { z: hl * 0.76,  wScale: 0.73, bot: beltY + 0.05, top: roofY - 0.02 },
      { z: hl * 0.88,  wScale: 0.66, bot: beltY + 0.06, top: beltY + 0.12 }
    ] : isHatch ? [
      { z: -hl * 0.44, wScale: 0.80, bot: beltY, top: beltY + 0.05 },
      { z: -hl * 0.14, wScale: 0.73, bot: beltY + 0.01, top: roofY },
      { z: hl * 0.46,  wScale: 0.72, bot: beltY + 0.03, top: roofY - 0.02 },
      { z: hl * 0.80,  wScale: 0.66, bot: beltY + 0.04, top: beltY + 0.10 }
    ] : isSuper ? [
      { z: -hl * 0.44, wScale: 0.80, bot: beltY, top: beltY + 0.04 },
      { z: -hl * 0.10, wScale: 0.72, bot: beltY + 0.01, top: roofY },
      { z: hl * 0.22,  wScale: 0.71, bot: beltY + 0.03, top: roofY - 0.01 },
      { z: hl * 0.56,  wScale: 0.68, bot: beltY + 0.05, top: beltY + (roofY - beltY) * 0.52 },
      { z: hl * 0.75,  wScale: 0.62, bot: beltY + 0.04, top: beltY + 0.08 }
    ] : [
      // 4-Door BMW M4 Sports Sedan greenhouse
      { z: -hl * 0.45, wScale: 0.81, bot: beltY, top: beltY + 0.04 },
      { z: -hl * 0.14, wScale: 0.73, bot: beltY + 0.01, top: roofY },
      { z: hl * 0.26,  wScale: 0.72, bot: beltY + 0.03, top: roofY - 0.01 },
      { z: hl * 0.58,  wScale: 0.70, bot: beltY + 0.05, top: beltY + (roofY - beltY) * 0.52 },
      { z: hl * 0.77,  wScale: 0.64, bot: beltY + 0.04, top: beltY + 0.08 }
    ];

    var raw = defs.map(function (d) {
      var xB = hw * d.wScale;
      var xT = xB * 0.85;
      return {
        z: d.z,
        pts: [
          [xB, d.bot],
          [xB * 0.96, (d.bot + d.top) * 0.5],
          [xT, d.top - 0.02],
          [0, d.top]
        ]
      };
    });

    return subdivideStationsSmooth(raw, 14);
  }

  function buildKidneyGrilleBezel(width, height, depth) {
    // Sculpted hexagonal-rounded BMW kidney bezel shape
    var hw = width * 0.5;
    var hh = height * 0.5;
    var s = new THREE.Shape();
    s.moveTo(-hw * 0.72, hh);
    s.lineTo(hw * 0.72, hh);
    s.quadraticCurveTo(hw * 1.04, hh * 0.85, hw, 0);
    s.quadraticCurveTo(hw * 0.92, -hh * 0.88, hw * 0.55, -hh);
    s.lineTo(-hw * 0.55, -hh);
    s.quadraticCurveTo(-hw * 0.92, -hh * 0.88, -hw, 0);
    s.quadraticCurveTo(-hw * 1.04, hh * 0.85, -hw * 0.72, hh);

    return new THREE.ExtrudeGeometry(s, {
      depth: depth,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.018,
      bevelSegments: 2,
      curveSegments: 8
    });
  }

  function buildForgedWheel(radius, width, rimColor, caliperColor) {
    var wheelGroup = new THREE.Group();
    var spinGroup = new THREE.Group();
    wheelGroup.add(spinGroup);

    var tireGeo = new THREE.CylinderGeometry(radius, radius, width * 0.86, 26);
    tireGeo.rotateZ(Math.PI / 2);
    var tireMat = new THREE.MeshStandardMaterial({
      color: 0x15171b,
      map: getTreadTex(),
      roughness: 0.88,
      metalness: 0.05
    });
    var tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    spinGroup.add(tire);

    var swMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.8, metalness: 0.05 });
    var swGeo = new THREE.TorusGeometry(radius * 0.78, radius * 0.20, 10, 26);
    swGeo.rotateY(Math.PI / 2);
    var swOut = new THREE.Mesh(swGeo, swMat);
    swOut.position.x = width * 0.29;
    var swIn = new THREE.Mesh(swGeo, swMat);
    swIn.position.x = -width * 0.29;
    spinGroup.add(swOut, swIn);

    var rotorGeo = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, 0.035, 20);
    rotorGeo.rotateZ(Math.PI / 2);
    spinGroup.add(new THREE.Mesh(rotorGeo, new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.88, roughness: 0.28 })));

    var barrelGeo = new THREE.CylinderGeometry(radius * 0.66, radius * 0.66, width * 0.78, 24, 1, true);
    barrelGeo.rotateZ(Math.PI / 2);
    var rimMat = new THREE.MeshStandardMaterial({
      color: rimColor || 0xd4d4d8,
      metalness: 0.92,
      roughness: 0.16
    });
    spinGroup.add(new THREE.Mesh(barrelGeo, rimMat));

    // Forged Y-spoke M competition wheel (10 spokes)
    var spokeGeo = new THREE.BoxGeometry(0.032, radius * 0.62, 0.026);
    for (var s = 0; s < 5; s++) {
      var baseA = (s / 5) * Math.PI * 2;
      for (var pair = -1; pair <= 1; pair += 2) {
        var a = baseA + pair * 0.16;
        var spoke = new THREE.Mesh(spokeGeo, rimMat);
        spoke.position.set(width * 0.35, Math.cos(a) * radius * 0.34, Math.sin(a) * radius * 0.34);
        spoke.rotation.x = a - pair * 0.24;
        spinGroup.add(spoke);
      }
    }

    var hubGeo = new THREE.CylinderGeometry(radius * 0.16, radius * 0.18, 0.06, 14);
    hubGeo.rotateZ(Math.PI / 2);
    var hub = new THREE.Mesh(hubGeo, new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.75, roughness: 0.28 }));
    hub.position.x = width * 0.35;
    spinGroup.add(hub);

    var caliper = new THREE.Mesh(
      new THREE.BoxGeometry(0.075, radius * 0.28, radius * 0.22),
      new THREE.MeshStandardMaterial({ color: caliperColor || 0xc81d25, roughness: 0.3, metalness: 0.55 })
    );
    caliper.position.set(0.04, radius * 0.34, -radius * 0.22);
    wheelGroup.add(caliper);

    wheelGroup.userData.spinGroup = spinGroup;
    return wheelGroup;
  }

  function buildInterior(cabinGroup, w, len, beltY) {
    var darkInt = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.85 });
    var seatTrim = new THREE.MeshStandardMaterial({ color: 0x1f242c, roughness: 0.75 });
    var screenMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    // Dashboard, center console & curved infotainment screen
    var dash = new THREE.Mesh(new THREE.BoxGeometry(w * 0.66, 0.22, 0.42), darkInt);
    dash.position.set(0, beltY - 0.04, -len * 0.15);
    var consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, len * 0.42), darkInt);
    consoleBox.position.set(0, beltY - 0.22, 0.10);
    var gauge = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.09), screenMat);
    gauge.position.set(-0.28, beltY + 0.03, -len * 0.10 + 0.02);
    cabinGroup.add(dash, consoleBox, gauge);

    // Front M-Sport bucket seats + Rear bench seatbacks (visible through 4-door glass!)
    for (var s = -1; s <= 1; s += 2) {
      var sx = s * 0.33;
      var seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.54, 0.12), seatTrim);
      seatBack.position.set(sx, beltY + 0.02, 0.18);
      seatBack.rotation.x = 0.22;
      var headRest = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.17, 0.09), darkInt);
      headRest.position.set(sx, beltY + 0.33, 0.24);
      cabinGroup.add(seatBack, headRest);
    }
    var rearBench = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.42, 0.14), seatTrim);
    rearBench.position.set(0, beltY - 0.02, len * 0.22);
    rearBench.rotation.x = 0.25;
    cabinGroup.add(rearBench);

    // Rotating 3-Spoke M Steering Wheel
    var steerPivot = new THREE.Group();
    steerPivot.position.set(-0.34, beltY + 0.02, -len * 0.09);
    steerPivot.rotation.x = -0.35;
    var wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 8, 18), darkInt);
    var wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.03, 10), seatTrim);
    wheelHub.rotation.x = Math.PI / 2;
    var spokeBar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.028, 0.02), seatTrim);
    steerPivot.add(wheelRim, wheelHub, spokeBar);
    cabinGroup.add(steerPivot);

    return steerPivot;
  }

  function createCarMesh(carDef, colorHex) {
    var root = new THREE.Group();
    var bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    var d = carDef.dimensions;
    var w = d.width;
    var len = d.length;
    var hl = len * 0.5;
    var wheelR = d.wheelRadius;
    var wheelW = d.wheelWidth;
    var frontAxleZ = -len * 0.31;
    var rearAxleZ = len * 0.31;

    var style = carDef.id === 'titan_suv' ? 'suv'
      : (carDef.id === 'urban_hatch' ? 'hatch'
      : (carDef.id === 'hyperion_v12' ? 'supercar' : 'm4'));

    // Soft underbody contact shadow
    var contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 1.38, len * 1.18).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: getShadowTex(), transparent: true, opacity: 0.90, depthWrite: false })
    );
    contactShadow.position.y = 0.022;
    root.add(contactShadow);

    // Clearcoat Metallic Automotive Paint (sRGB -> Linear)
    var paintMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(colorHex).convertSRGBToLinear(),
      metalness: 0.64,
      roughness: 0.19,
      clearcoat: 0.96,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.30
    });

    var carbonMat = new THREE.MeshPhysicalMaterial({
      color: 0x1a1d24,
      map: getCarbonTex(),
      metalness: 0.38,
      roughness: 0.24,
      clearcoat: 0.85
    });

    var glossBlackMat = new THREE.MeshStandardMaterial({
      color: 0x0f1115,
      roughness: 0.22,
      metalness: 0.68
    });

    var wheelWellMat = new THREE.MeshStandardMaterial({
      color: 0x07080a,
      roughness: 0.95
    });

    var glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0a121f,
      metalness: 0.22,
      roughness: 0.05,
      clearcoat: 1.0,
      envMapIntensity: 1.5,
      transparent: true,
      opacity: 0.42
    });

    var chromeMat = new THREE.MeshStandardMaterial({
      color: 0xd4d4d8,
      metalness: 0.92,
      roughness: 0.16
    });

    var headMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfffbeb,
      emissiveIntensity: 1.8,
      roughness: 0.1
    });

    var drlMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0xe0f2fe,
      emissiveIntensity: 1.7,
      roughness: 0.1
    });

    var tailMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(0xdc2626).convertSRGBToLinear(),
      emissive: 0xff1414,
      emissiveIntensity: 0.95,
      roughness: 0.16
    });

    var reverseMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xffffff,
      emissiveIntensity: 0.0,
      roughness: 0.2
    });

    // 1) Smooth Catmull-Rom Lofted Curved Body Shell
    var bodyGeo = buildLoftedMeshGeometry(buildBodyStations(len, w, wheelR, style));
    var bodyMesh = new THREE.Mesh(bodyGeo, paintMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    bodyGroup.add(bodyMesh);

    // 2) Detailed Cabin Interior (4-door seating, dash, rotating steering wheel)
    var beltY = style === 'suv' ? 1.04 : (style === 'supercar' ? 0.78 : 0.90);
    var roofY = style === 'suv' ? 1.68 : (style === 'hatch' ? 1.43 : (style === 'supercar' ? 1.18 : 1.39));
    var steerWheelPivot = buildInterior(bodyGroup, w, len, beltY);

    // 3) Transparent Lofted Glass Canopy (Windshield, Side Windows, Rear Glass)
    var glassGeo = buildLoftedMeshGeometry(buildCabinGlassStations(len, w, style));
    var glassMesh = new THREE.Mesh(glassGeo, glassMat);
    bodyGroup.add(glassMesh);

    // 4) Smooth Lofted Carbon-Fiber Coupe Roof + Flush A/B/C Pillars
    var roofMat = style === 'm4' || style === 'supercar' ? carbonMat : paintMat;
    var roofStations = style === 'suv' ? [
      { z: -hl * 0.17, pts: [[0, roofY + 0.014], [w * 0.30, roofY - 0.006]] },
      { z: hl * 0.74,  pts: [[0, roofY - 0.006], [w * 0.29, roofY - 0.025]] }
    ] : style === 'hatch' ? [
      { z: -hl * 0.13, pts: [[0, roofY + 0.014], [w * 0.29, roofY - 0.006]] },
      { z: hl * 0.44,  pts: [[0, roofY - 0.006], [w * 0.28, roofY - 0.025]] }
    ] : [
      { z: -hl * 0.13, pts: [[0, roofY + 0.012], [w * 0.14, roofY + 0.018], [w * 0.29, roofY - 0.008]] },
      { z: hl * 0.08,  pts: [[0, roofY + 0.010], [w * 0.14, roofY + 0.015], [w * 0.29, roofY - 0.010]] },
      { z: hl * 0.26,  pts: [[0, roofY + 0.002], [w * 0.14, roofY + 0.006], [w * 0.27, roofY - 0.015]] }
    ];
    var roofMesh = new THREE.Mesh(buildLoftedMeshGeometry(roofStations), roofMat);
    roofMesh.castShadow = true;
    bodyGroup.add(roofMesh);

    var fin = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.11, 4), glossBlackMat);
    fin.rotation.x = -0.35;
    fin.position.set(0, roofY + 0.04, hl * 0.20);
    bodyGroup.add(fin);

    var cabinEdgeX = w * 0.5 * 0.62;
    for (var ps = -1; ps <= 1; ps += 2) {
      var aLen = len * 0.22;
      var aPil = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, aLen, 8), paintMat);
      aPil.position.set(ps * (cabinEdgeX * 0.94), (beltY + roofY) * 0.5 - 0.01, -hl * 0.28);
      aPil.rotation.x = Math.PI / 2 - 0.59;
      aPil.rotation.z = ps * 0.14;
      bodyGroup.add(aPil);

      var bPil = new THREE.Mesh(new THREE.BoxGeometry(0.028, roofY - beltY - 0.08, 0.065), glossBlackMat);
      bPil.position.set(ps * (w * 0.5 * 0.70), (beltY + roofY) * 0.5 - 0.02, 0.05);
      bodyGroup.add(bPil);

      var cLen = len * 0.24;
      var cPil = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.034, cLen, 8), paintMat);
      cPil.position.set(ps * (cabinEdgeX * 0.92), (beltY + roofY) * 0.5 - 0.03, hl * 0.47);
      cPil.rotation.x = -Math.PI / 2 + 0.48;
      cPil.rotation.z = ps * 0.15;
      bodyGroup.add(cPil);
    }

    // 5) Wheel Well Liners & Flared Arch Lips
    var archCoords = [
      [-w * 0.44, frontAxleZ], [w * 0.44, frontAxleZ],
      [-w * 0.44, rearAxleZ], [w * 0.44, rearAxleZ]
    ];
    var wellGeo = new THREE.CylinderGeometry(wheelR * 1.22, wheelR * 1.22, wheelW * 1.35, 18, 1, false, 0, Math.PI);
    wellGeo.rotateZ(Math.PI / 2);
    wellGeo.rotateX(-Math.PI / 2);
    var flareGeo = new THREE.TorusGeometry(wheelR * 1.23, 0.044, 8, 20, Math.PI);
    flareGeo.rotateY(Math.PI / 2);

    for (var ac = 0; ac < archCoords.length; ac++) {
      var well = new THREE.Mesh(wellGeo, wheelWellMat);
      well.position.set(archCoords[ac][0] * 0.88, wheelR * 0.92, archCoords[ac][1]);
      bodyGroup.add(well);
      var flare = new THREE.Mesh(flareGeo, style === 'suv' ? glossBlackMat : paintMat);
      flare.position.set(archCoords[ac][0] * 1.12, wheelR * 0.92, archCoords[ac][1]);
      bodyGroup.add(flare);
    }

    // 6) Sculpted BMW M4 Front Fascia: Extruded Twin-Kidney Grille + Side Air Curtains + LED Headlights
    var splitter = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.04, 0.28), carbonMat);
    splitter.position.set(0, wheelR * 0.43, -hl + 0.09);
    bodyGroup.add(splitter);

    var kidneyGeo = buildKidneyGrilleBezel(0.27, 0.36, 0.04);
    for (var ks = -1; ks <= 1; ks += 2) {
      var kx = ks * 0.165;
      var kidneyFrame = new THREE.Mesh(kidneyGeo, glossBlackMat);
      kidneyFrame.position.set(kx, 0.52, -hl - 0.03);
      kidneyFrame.rotation.y = ks * -0.10;
      bodyGroup.add(kidneyFrame);

      // Horizontal M grille slats
      for (var sl = -2; sl <= 2; sl++) {
        var slat = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.016, 0.06), chromeMat);
        slat.position.set(kx, 0.52 + sl * 0.056, -hl - 0.005);
        slat.rotation.y = ks * -0.10;
        bodyGroup.add(slat);
      }

      // Sculpted side air-curtain intake
      var intake = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.18, 6), glossBlackMat);
      intake.rotation.x = Math.PI / 2;
      intake.position.set(ks * (w * 0.34), 0.39, -hl + 0.06);
      intake.rotation.z = ks * -0.25;
      bodyGroup.add(intake);
    }

    // BMW Roundel emblem
    var roundel = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.02, 14), new THREE.MeshStandardMaterial({ color: 0x2563eb, metalness: 0.65 }));
    roundel.rotation.x = Math.PI / 2;
    roundel.position.set(0, 0.74, -hl + 0.08);
    bodyGroup.add(roundel);

    // Sculpted Twin-L Laser LED Headlights
    var hlY = 0.64;
    for (var hs = -1; hs <= 1; hs += 2) {
      var hx = hs * (w * 0.33);
      var hlHouse = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 0.36, 10), glossBlackMat);
      hlHouse.rotation.z = Math.PI / 2;
      hlHouse.rotation.y = hs * -0.28;
      hlHouse.position.set(hx, hlY, -hl + 0.08);

      var hlLens = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.14, 10), headMat);
      hlLens.rotation.x = Math.PI / 2;
      hlLens.position.set(hx - hs * 0.04, hlY + 0.005, -hl + 0.06);

      var drlBar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.18, 0.02, 0.12), drlMat);
      drlBar.position.set(hx, hlY - 0.036, -hl + 0.075);
      drlBar.rotation.y = hs * -0.26;
      bodyGroup.add(hlHouse, hlLens, drlBar);
    }

    var headlightBeam = new THREE.SpotLight(0xfffbeb, 1.35, 48, Math.PI / 5.5, 0.55, 1.3);
    headlightBeam.position.set(0, hlY + 0.08, -hl);
    var headlightTarget = new THREE.Object3D();
    headlightTarget.position.set(0, 0, -hl - 20);
    bodyGroup.add(headlightBeam, headlightTarget);
    headlightBeam.target = headlightTarget;

    // 7) 4 Side Doors (Shut Lines + 4 Door Handles) & M-Horn Side Mirrors
    var skirt = new THREE.Mesh(new THREE.BoxGeometry(w * 0.98, 0.05, len * 0.52), carbonMat);
    skirt.position.set(0, wheelR * 0.42, 0);
    bodyGroup.add(skirt);

    var handleGeo = new THREE.BoxGeometry(0.045, 0.03, 0.17);
    var seamMat = new THREE.MeshStandardMaterial({ color: 0x090b0e, roughness: 0.9 });
    for (var side = -1; side <= 1; side += 2) {
      var mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.14), glossBlackMat);
      mirror.position.set(side * (w * 0.47 + 0.06), beltY + 0.02, -len * 0.15);
      var mGlass = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.065, 0.02), chromeMat);
      mGlass.position.set(side * (w * 0.47 + 0.06), beltY + 0.02, -len * 0.15 + 0.072);
      bodyGroup.add(mirror, mGlass);

      // Front & Rear Door Handles (4-door sports sedan!)
      var fh = new THREE.Mesh(handleGeo, paintMat);
      fh.position.set(side * (w * 0.475), beltY - 0.12, -0.05);
      var rh = new THREE.Mesh(handleGeo, paintMat);
      rh.position.set(side * (w * 0.475), beltY - 0.12, len * 0.18);

      // Subtle vertical door shut-line seams
      var bSeam = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.44, 0.012), seamMat);
      bSeam.position.set(side * (w * 0.475), beltY - 0.24, 0.05);
      bodyGroup.add(fh, rh, bSeam);
    }

    // 8) Sculpted Rear Bumper, L-Shaped OLED Taillights, Seamless Diffuser & Quad M Exhausts
    var tlY = beltY - 0.13;
    var rearZ = hl + 0.02;

    for (var ts = -1; ts <= 1; ts += 2) {
      var tx = ts * (w * 0.30);
      var tHouse = new THREE.Mesh(new THREE.BoxGeometry(w * 0.28, 0.115, 0.08), glossBlackMat);
      tHouse.position.set(tx, tlY, rearZ - 0.01);
      tHouse.rotation.y = ts * 0.14;

      var tBladeMain = new THREE.Mesh(new THREE.BoxGeometry(w * 0.25, 0.038, 0.09), tailMat);
      tBladeMain.position.set(tx, tlY - 0.014, rearZ);
      tBladeMain.rotation.y = ts * 0.14;

      var tBladeTop = new THREE.Mesh(new THREE.BoxGeometry(w * 0.10, 0.042, 0.09), tailMat);
      tBladeTop.position.set(ts * (w * 0.37), tlY + 0.024, rearZ - 0.01);
      tBladeTop.rotation.y = ts * 0.14;

      var revStrip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.08, 0.022, 0.092), reverseMat);
      revStrip.position.set(ts * (w * 0.22), tlY + 0.016, rearZ);
      bodyGroup.add(tHouse, tBladeMain, tBladeTop, revStrip);
    }

    var plate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.04), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 }));
    plate.position.set(0, tlY - 0.15, rearZ + 0.008);

    // Seamless rear diffuser integrated directly into lower rear bumper (no vertical gap!)
    var diffuser = new THREE.Mesh(new THREE.BoxGeometry(w * 0.80, 0.26, 0.30), glossBlackMat);
    diffuser.position.set(0, wheelR * 0.44 + 0.13, rearZ - 0.13);
    bodyGroup.add(plate, diffuser);

    for (var fi = -1.5; fi <= 1.5; fi += 1) {
      var finBlade = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.18, 0.12), carbonMat);
      finBlade.position.set(fi * 0.16, wheelR * 0.44 + 0.10, rearZ + 0.01);
      bodyGroup.add(finBlade);
    }

    var exhGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.22, 14);
    exhGeo.rotateX(Math.PI / 2);
    var exhXs = [-w * 0.28, -w * 0.19, w * 0.19, w * 0.28];
    for (var ex = 0; ex < exhXs.length; ex++) {
      var tip = new THREE.Mesh(exhGeo, chromeMat);
      tip.position.set(exhXs[ex], wheelR * 0.44 + 0.09, rearZ - 0.01);
      bodyGroup.add(tip);
    }

    if (style === 'm4') {
      var lip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.042, 0.14), carbonMat);
      lip.position.set(0, beltY + 0.02, hl - 0.10);
      bodyGroup.add(lip);
    } else if (style === 'supercar') {
      var wing = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 0.045, 0.28), carbonMat);
      wing.position.set(0, beltY + 0.32, hl - 0.14);
      var sL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.28, 0.12), glossBlackMat);
      sL.position.set(-w * 0.26, beltY + 0.16, hl - 0.14);
      var sR = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.28, 0.12), glossBlackMat);
      sR.position.set(w * 0.26, beltY + 0.16, hl - 0.14);
      bodyGroup.add(wing, sL, sR);
    }

    // 9) Four Detailed Alloy Wheels & Rubber Tires
    var trackHalf = w * 0.5 - wheelW * 0.24;
    var rimColor = carDef.id === 'bmw_m4' ? 0xd4d4d8 : (carDef.id === 'hyperion_v12' ? 0xfacc15 : 0xe2e8f0);
    var caliperColor = carDef.id === 'bmw_m4' ? 0xc81d25 : (carDef.id === 'urban_hatch' ? 0x0ea5e9 : 0xd97706);

    var flPivot = new THREE.Group();
    flPivot.position.set(-trackHalf, wheelR, frontAxleZ);
    var flWheel = buildForgedWheel(wheelR, wheelW, rimColor, caliperColor);
    flWheel.rotation.y = Math.PI;
    flPivot.add(flWheel);

    var frPivot = new THREE.Group();
    frPivot.position.set(trackHalf, wheelR, frontAxleZ);
    var frWheel = buildForgedWheel(wheelR, wheelW, rimColor, caliperColor);
    frPivot.add(frWheel);

    var rlWheel = buildForgedWheel(wheelR, wheelW, rimColor, caliperColor);
    rlWheel.position.set(-trackHalf, wheelR, rearAxleZ);
    rlWheel.rotation.y = Math.PI;

    var rrWheel = buildForgedWheel(wheelR, wheelW, rimColor, caliperColor);
    rrWheel.position.set(trackHalf, wheelR, rearAxleZ);

    root.add(flPivot, frPivot, rlWheel, rrWheel);

    // First-person driver view looking over the sculpted power-dome hood
    var hoodCamPos = new THREE.Object3D();
    hoodCamPos.position.set(-0.26, roofY - 0.18, -len * 0.04);
    var hoodCamLook = new THREE.Object3D();
    hoodCamLook.position.set(-0.18, roofY - 0.26, -len * 2.5);
    bodyGroup.add(hoodCamPos, hoodCamLook);

    var headlightsOn = true;

    return {
      root: root,
      bodyGroup: bodyGroup,
      paintMat: paintMat,
      tailMat: tailMat,
      reverseMat: reverseMat,
      headMat: headMat,
      drlMat: drlMat,
      headlightBeam: headlightBeam,
      flPivot: flPivot,
      frPivot: frPivot,
      wheels: [flWheel, frWheel, rlWheel, rrWheel],
      wheelRadius: wheelR,
      hoodCamPos: hoodCamPos,
      hoodCamLook: hoodCamLook,
      setColor: function (hex) {
        paintMat.color.setHex(hex).convertSRGBToLinear();
      },
      setHeadlights: function (on) {
        headlightsOn = !!on;
        headlightBeam.intensity = headlightsOn ? 1.35 : 0;
        headMat.emissiveIntensity = headlightsOn ? 1.8 : 0.15;
        drlMat.emissiveIntensity = headlightsOn ? 1.7 : 0.35;
      },
      isHeadlightsOn: function () {
        return headlightsOn;
      },
      updateVisuals: function (steerAngle, forwardDist, isBraking, isReversing, pitch, roll) {
        flPivot.rotation.y = steerAngle;
        frPivot.rotation.y = steerAngle;
        steerWheelPivot.rotation.z = steerAngle * 2.1;

        var deltaSpin = forwardDist / wheelR;
        flWheel.userData.spinGroup.rotation.x += deltaSpin;
        rlWheel.userData.spinGroup.rotation.x += deltaSpin;
        frWheel.userData.spinGroup.rotation.x -= deltaSpin;
        rrWheel.userData.spinGroup.rotation.x -= deltaSpin;

        bodyGroup.rotation.x = pitch;
        bodyGroup.rotation.z = roll;
        tailMat.emissiveIntensity = isBraking ? 3.5 : 0.95;
        reverseMat.emissiveIntensity = isReversing ? 2.5 : 0.0;
      }
    };
  }

  global.CarFactory = {
    createCarMesh: createCarMesh
  };
})(window);
