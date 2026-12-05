/**
 * Realistic Procedural 3D Car Builder
 * Uses sculpted ExtrudeGeometry silhouettes, wheel-arch cutouts, tapered cabin glass,
 * multi-spoke alloy wheels with brake calipers & treaded tires, clearcoat metallic paint,
 * headlights with live illumination toggle, dynamic brake/reverse lights, and contact shadow.
 */
(function (global) {
  'use strict';

  var sharedTreadTex = null;
  var sharedShadowTex = null;

  function getTreadTexture() {
    if (!sharedTreadTex) sharedTreadTex = global.TextureFactory.createTireTreadTexture();
    return sharedTreadTex;
  }

  function getShadowTexture() {
    if (!sharedShadowTex) sharedShadowTex = global.TextureFactory.createContactShadowTexture();
    return sharedShadowTex;
  }

  function buildRealisticWheel(radius, width, rimColor, caliperColor) {
    var wheelGroup = new THREE.Group();
    var spinGroup = new THREE.Group();
    wheelGroup.add(spinGroup);

    // Treaded rubber tire cylinder
    var tireGeo = new THREE.CylinderGeometry(radius, radius, width * 0.86, 22);
    tireGeo.rotateZ(Math.PI / 2);
    var tireMat = new THREE.MeshStandardMaterial({
      color: 0x1c1e22,
      map: getTreadTexture(),
      roughness: 0.86,
      metalness: 0.08
    });
    var tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    tire.receiveShadow = true;
    spinGroup.add(tire);

    // Rounded rubber sidewall shoulders
    var sidewallMat = new THREE.MeshStandardMaterial({
      color: 0x16181d,
      roughness: 0.78,
      metalness: 0.06
    });
    var torusGeo = new THREE.TorusGeometry(radius * 0.80, radius * 0.19, 10, 22);
    torusGeo.rotateY(Math.PI / 2);
    var swOuter = new THREE.Mesh(torusGeo, sidewallMat);
    swOuter.position.x = width * 0.30;
    var swInner = new THREE.Mesh(torusGeo, sidewallMat);
    swInner.position.x = -width * 0.30;
    spinGroup.add(swOuter, swInner);

    // Brake disc rotor (inside rim)
    var rotorGeo = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, 0.04, 18);
    rotorGeo.rotateZ(Math.PI / 2);
    var rotorMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.32 });
    var rotor = new THREE.Mesh(rotorGeo, rotorMat);
    spinGroup.add(rotor);

    // Outer metallic rim barrel
    var barrelGeo = new THREE.CylinderGeometry(radius * 0.66, radius * 0.66, width * 0.78, 20, 1, true);
    barrelGeo.rotateZ(Math.PI / 2);
    var rimMat = new THREE.MeshStandardMaterial({
      color: rimColor || 0xe2e8f0,
      metalness: 0.88,
      roughness: 0.22
    });
    var barrel = new THREE.Mesh(barrelGeo, rimMat);
    spinGroup.add(barrel);

    // 5-Twin-Spoke Alloy Rim Pattern
    var spokeGeo = new THREE.BoxGeometry(0.035, radius * 0.60, 0.038);
    for (var s = 0; s < 5; s++) {
      var baseAngle = (s / 5) * Math.PI * 2;
      for (var pair = -1; pair <= 1; pair += 2) {
        var a = baseAngle + pair * 0.13;
        var spoke = new THREE.Mesh(spokeGeo, rimMat);
        spoke.position.set(
          width * 0.36,
          Math.cos(a) * radius * 0.33,
          Math.sin(a) * radius * 0.33
        );
        spoke.rotation.x = a - pair * 0.18;
        spinGroup.add(spoke);
      }
    }

    // Center hub cap
    var hubGeo = new THREE.CylinderGeometry(radius * 0.17, radius * 0.19, 0.07, 14);
    hubGeo.rotateZ(Math.PI / 2);
    var hub = new THREE.Mesh(hubGeo, new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 }));
    hub.position.x = width * 0.36;
    spinGroup.add(hub);

    // Stationary Performance Brake Caliper
    var calGeo = new THREE.BoxGeometry(0.08, radius * 0.28, radius * 0.22);
    var calMat = new THREE.MeshStandardMaterial({ color: caliperColor || 0xdc2626, roughness: 0.35, metalness: 0.5 });
    var caliper = new THREE.Mesh(calGeo, calMat);
    caliper.position.set(0.04, radius * 0.36, -radius * 0.22);
    wheelGroup.add(caliper);

    wheelGroup.userData.spinGroup = spinGroup;
    return wheelGroup;
  }

  function createBodyProfileShape(len, wheelR, frontAxleZ, rearAxleZ, style) {
    // Profile drawn in (sx, sy) where sx = -len/2 (FRONT) to +len/2 (REAR)
    var hl = len * 0.5;
    var archR = wheelR * 1.24;
    var archY = wheelR * 0.92;
    var groundY = wheelR * 0.42;

    var s = new THREE.Shape();

    if (style === 'suv') {
      s.moveTo(-hl + 0.12, groundY + 0.08);
      s.lineTo(frontAxleZ - archR, groundY + 0.06);
      s.absarc(frontAxleZ, archY, archR, Math.PI, 0, true);
      s.lineTo(rearAxleZ - archR, groundY + 0.06);
      s.absarc(rearAxleZ, archY, archR, Math.PI, 0, true);
      s.lineTo(hl - 0.08, groundY + 0.10);
      // Rear bumper -> upright tailgate -> SUV roof line
      s.quadraticCurveTo(hl + 0.05, groundY + 0.35, hl - 0.04, 1.06);
      s.lineTo(hl - 0.24, 1.58);
      s.quadraticCurveTo(hl - 0.34, 1.72, hl - 0.58, 1.72);
      s.lineTo(-hl * 0.24, 1.72);
      s.quadraticCurveTo(-hl * 0.44, 1.32, -hl * 0.52, 1.16);
      s.quadraticCurveTo(-hl * 0.85, 1.12, -hl + 0.06, 0.96);
      s.quadraticCurveTo(-hl - 0.06, 0.65, -hl + 0.12, groundY + 0.08);
      return s;
    }

    if (style === 'hatch') {
      s.moveTo(-hl + 0.10, groundY + 0.02);
      s.lineTo(frontAxleZ - archR, groundY);
      s.absarc(frontAxleZ, archY, archR, Math.PI, 0, true);
      s.lineTo(rearAxleZ - archR, groundY);
      s.absarc(rearAxleZ, archY, archR, Math.PI, 0, true);
      s.lineTo(hl - 0.06, groundY + 0.05);
      s.quadraticCurveTo(hl + 0.05, 0.45, hl - 0.06, 0.92);
      s.lineTo(hl - 0.30, 1.38);
      s.quadraticCurveTo(hl - 0.46, 1.44, -hl * 0.18, 1.44);
      s.quadraticCurveTo(-hl * 0.42, 1.10, -hl * 0.50, 0.96);
      s.quadraticCurveTo(-hl * 0.86, 0.90, -hl + 0.04, 0.72);
      s.quadraticCurveTo(-hl - 0.06, 0.44, -hl + 0.10, groundY + 0.02);
      return s;
    }

    if (style === 'supercar') {
      // Wedge supercar lower body
      s.moveTo(-hl + 0.05, groundY);
      s.lineTo(frontAxleZ - archR, groundY);
      s.absarc(frontAxleZ, archY, archR, Math.PI, 0, true);
      s.lineTo(rearAxleZ - archR, groundY);
      s.absarc(rearAxleZ, archY, archR, Math.PI, 0, true);
      s.lineTo(hl - 0.04, groundY + 0.04);
      s.quadraticCurveTo(hl + 0.06, 0.42, hl - 0.02, 0.84);
      s.lineTo(hl - 0.36, 0.92);
      s.quadraticCurveTo(hl - 0.85, 1.04, -hl * 0.32, 0.92);
      s.quadraticCurveTo(-hl * 0.72, 0.82, -hl + 0.02, 0.56);
      s.quadraticCurveTo(-hl - 0.06, 0.32, -hl + 0.05, groundY);
      return s;
    }

    // Default: Modern Sports Sedan lower sculpted body (from splitter -> beltline -> trunk)
    s.moveTo(-hl + 0.06, groundY);
    s.lineTo(frontAxleZ - archR, groundY);
    s.absarc(frontAxleZ, archY, archR, Math.PI, 0, true);
    s.lineTo(rearAxleZ - archR, groundY);
    s.absarc(rearAxleZ, archY, archR, Math.PI, 0, true);
    s.lineTo(hl - 0.06, groundY + 0.04);
    // Sculpted rear bumper & trunk decklid
    s.quadraticCurveTo(hl + 0.06, 0.42, hl - 0.02, 0.92);
    s.lineTo(hl - 0.52, 0.98);
    s.lineTo(-hl * 0.44, 0.95);
    // Curved hood slope & aggressive sports sedan nose
    s.quadraticCurveTo(-hl * 0.84, 0.86, -hl + 0.02, 0.64);
    s.quadraticCurveTo(-hl - 0.06, 0.36, -hl + 0.06, groundY);
    return s;
  }

  function createCabinShape(len, style) {
    var hl = len * 0.5;
    var s = new THREE.Shape();
    if (style === 'supercar') {
      s.moveTo(-hl * 0.42, 0.86);
      s.quadraticCurveTo(-hl * 0.16, 1.18, 0.18, 1.17);
      s.quadraticCurveTo(hl * 0.58, 1.10, hl * 0.72, 0.88);
      s.lineTo(-hl * 0.42, 0.86);
      return s;
    }
    // Sleek Sports Sedan greenhouse (raked windshield + fastback C-pillar)
    s.moveTo(-hl * 0.46, 0.91);
    s.quadraticCurveTo(-hl * 0.22, 1.36, -hl * 0.02, 1.38);
    s.lineTo(hl * 0.28, 1.37);
    s.quadraticCurveTo(hl * 0.56, 1.24, hl * 0.74, 0.95);
    s.lineTo(-hl * 0.46, 0.91);
    return s;
  }

  function extrudeSymmetric(shape, width, bevel) {
    var b = bevel || 0.05;
    var geo = new THREE.ExtrudeGeometry(shape, {
      depth: width - b * 2,
      bevelEnabled: true,
      bevelThickness: b,
      bevelSize: b,
      bevelSegments: 3,
      curveSegments: 10
    });
    geo.translate(0, 0, -(width - b * 2) * 0.5);
    geo.rotateY(-Math.PI / 2); // Maps sx -> +Z (front=-Z, rear=+Z), sz -> -X
    return geo;
  }

  function createCarMesh(carDef, colorHex) {
    var root = new THREE.Group();
    var bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    var d = carDef.dimensions;
    var w = d.width;
    var len = d.length;
    var wheelR = d.wheelRadius;
    var wheelW = d.wheelWidth;
    var frontAxleZ = -len * 0.31;
    var rearAxleZ = len * 0.31;

    var style = carDef.id === 'titan_suv' ? 'suv'
      : (carDef.id === 'urban_hatch' ? 'hatch'
      : (carDef.id === 'hyperion_v12' ? 'supercar' : 'sedan'));

    // Ground contact shadow plane (soft AO beneath chassis)
    var contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 1.35, len * 1.18).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        map: getShadowTexture(),
        transparent: true,
        opacity: 0.85,
        depthWrite: false
      })
    );
    contactShadow.position.y = 0.025;
    root.add(contactShadow);

    // Clearcoat Metallic Automotive Paint
    var paintMat = new THREE.MeshPhysicalMaterial({
      color: colorHex,
      metalness: 0.68,
      roughness: 0.20,
      clearcoat: 0.92,
      clearcoatRoughness: 0.10,
      envMapIntensity: 1.25
    });

    var darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.62,
      metalness: 0.28
    });

    var wheelWellMat = new THREE.MeshStandardMaterial({
      color: 0x09090b,
      roughness: 0.95,
      metalness: 0.05
    });

    var glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      metalness: 0.25,
      roughness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.5,
      transparent: true,
      opacity: 0.88
    });

    var chromeMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.16,
      metalness: 0.94
    });

    var headMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfffbeb,
      emissiveIntensity: 1.5,
      roughness: 0.1
    });

    var drlMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0xbae6fd,
      emissiveIntensity: 1.2,
      roughness: 0.1
    });

    var tailMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      emissive: 0xff1e1e,
      emissiveIntensity: 0.55,
      roughness: 0.18
    });

    var reverseMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xffffff,
      emissiveIntensity: 0.0,
      roughness: 0.2
    });

    // Sculpted Lower Body Shell
    var lowerShape = createBodyProfileShape(len, wheelR, frontAxleZ, rearAxleZ, style);
    var lowerGeo = extrudeSymmetric(lowerShape, w, 0.06);
    var lowerMesh = new THREE.Mesh(lowerGeo, paintMat);
    lowerMesh.castShadow = true;
    lowerMesh.receiveShadow = true;
    bodyGroup.add(lowerMesh);

    // Tapered Cabin / Greenhouse (for Sedan & Supercar; SUV/Hatch have integrated full-height body + glass band)
    var beltY = style === 'supercar' ? 0.88 : (style === 'sedan' ? 0.94 : 0.96);
    var roofY = style === 'suv' ? 1.72 : (style === 'hatch' ? 1.44 : (style === 'supercar' ? 1.18 : 1.38));

    if (style === 'sedan' || style === 'supercar') {
      var cabinShape = createCabinShape(len, style);
      var cabinPaintMesh = new THREE.Mesh(extrudeSymmetric(cabinShape, w * 0.78, 0.05), paintMat);
      cabinPaintMesh.castShadow = true;
      cabinPaintMesh.receiveShadow = true;
      bodyGroup.add(cabinPaintMesh);

      // Slightly wider glass shell peeking out on front/rear/sides for realistic A/B/C pillar framing
      var glassMesh = new THREE.Mesh(extrudeSymmetric(cabinShape, w * 0.81, 0.03), glassMat);
      glassMesh.scale.set(1.0, 0.92, 0.96);
      glassMesh.position.y = 0.06;
      bodyGroup.add(glassMesh);
    } else {
      // Recessed tinted window wraparound for SUV & Hatch
      var winLen = style === 'suv' ? len * 0.66 : len * 0.58;
      var winZ = style === 'suv' ? len * 0.08 : len * 0.09;
      var winH = (roofY - beltY) * 0.68;
      var sideWin = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, winH, winLen), glassMat);
      sideWin.position.set(0, beltY + winH * 0.56, winZ);
      bodyGroup.add(sideWin);

      // Angled front windshield
      var ws = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, (roofY - beltY) * 0.95, 0.06), glassMat);
      ws.position.set(0, beltY + (roofY - beltY) * 0.45, -len * (style === 'suv' ? 0.20 : 0.19));
      ws.rotation.x = -0.58;
      bodyGroup.add(ws);
    }

    // Dark side skirts & lower front splitter / rear diffuser
    var skirtGeo = new THREE.BoxGeometry(w + 0.04, 0.09, len * 0.56);
    var skirts = new THREE.Mesh(skirtGeo, darkTrimMat);
    skirts.position.set(0, wheelR * 0.44, 0);
    bodyGroup.add(skirts);

    var splitter = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 0.07, 0.34), darkTrimMat);
    splitter.position.set(0, wheelR * 0.43, -len * 0.5 + 0.10);
    bodyGroup.add(splitter);

    var diffuser = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.16, 0.24), darkTrimMat);
    diffuser.position.set(0, wheelR * 0.48, len * 0.5 - 0.08);
    bodyGroup.add(diffuser);

    // Wheel-well dark inner liners + body-colored flared wheel arches
    var archCoords = [
      [-w * 0.44, frontAxleZ], [w * 0.44, frontAxleZ],
      [-w * 0.44, rearAxleZ], [w * 0.44, rearAxleZ]
    ];
    var wellGeo = new THREE.CylinderGeometry(wheelR * 1.21, wheelR * 1.21, wheelW * 1.35, 16, 1, false, 0, Math.PI);
    wellGeo.rotateZ(Math.PI / 2);
    wellGeo.rotateX(-Math.PI / 2);

    var flareGeo = new THREE.TorusGeometry(wheelR * 1.24, 0.055, 8, 16, Math.PI);
    flareGeo.rotateY(Math.PI / 2);

    for (var ac = 0; ac < archCoords.length; ac++) {
      var well = new THREE.Mesh(wellGeo, wheelWellMat);
      well.position.set(archCoords[ac][0] * 0.88, wheelR * 0.92, archCoords[ac][1]);
      bodyGroup.add(well);

      var flare = new THREE.Mesh(flareGeo, style === 'suv' ? darkTrimMat : paintMat);
      flare.position.set(archCoords[ac][0] * 1.12, wheelR * 0.92, archCoords[ac][1]);
      bodyGroup.add(flare);
    }

    // Front Bumper Grille + Chrome Surround + Lower Intake
    var grilleY = wheelR * 0.92 + 0.14;
    var grilleSurround = new THREE.Mesh(new THREE.BoxGeometry(w * 0.50, 0.24, 0.08), chromeMat);
    grilleSurround.position.set(0, grilleY, -len * 0.5 - 0.01);
    var grilleCore = new THREE.Mesh(new THREE.BoxGeometry(w * 0.46, 0.20, 0.09), darkTrimMat);
    grilleCore.position.set(0, grilleY, -len * 0.5 - 0.015);
    var badge = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 12), chromeMat);
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0, grilleY + 0.02, -len * 0.5 - 0.065);
    var lowerIntake = new THREE.Mesh(new THREE.BoxGeometry(w * 0.64, 0.14, 0.08), darkTrimMat);
    lowerIntake.position.set(0, wheelR * 0.58, -len * 0.5 - 0.01);
    bodyGroup.add(grilleSurround, grilleCore, badge, lowerIntake);

    // Detailed LED Headlights + DRL strips
    var hlY = grilleY + 0.07;
    var hlGeo = new THREE.BoxGeometry(w * 0.22, 0.11, 0.12);
    var drlGeo = new THREE.BoxGeometry(w * 0.23, 0.03, 0.13);
    var hlLeft = new THREE.Mesh(hlGeo, headMat);
    hlLeft.position.set(-w * 0.35, hlY, -len * 0.5 + 0.02);
    hlLeft.rotation.y = 0.18;
    var hlRight = new THREE.Mesh(hlGeo, headMat);
    hlRight.position.set(w * 0.35, hlY, -len * 0.5 + 0.02);
    hlRight.rotation.y = -0.18;

    var drlL = new THREE.Mesh(drlGeo, drlMat);
    drlL.position.set(-w * 0.35, hlY - 0.06, -len * 0.5 + 0.025);
    drlL.rotation.y = 0.18;
    var drlR = new THREE.Mesh(drlGeo, drlMat);
    drlR.position.set(w * 0.35, hlY - 0.06, -len * 0.5 + 0.025);
    drlR.rotation.y = -0.18;
    bodyGroup.add(hlLeft, hlRight, drlL, drlR);

    // Real Forward Headlight SpotLight (toggleable with 'L' / HUD)
    var headlightBeam = new THREE.SpotLight(0xfffbeb, 1.35, 42, Math.PI / 5.5, 0.55, 1.4);
    headlightBeam.position.set(0, hlY + 0.1, -len * 0.48);
    var headlightTarget = new THREE.Object3D();
    headlightTarget.position.set(0, 0.0, -len * 0.5 - 18);
    bodyGroup.add(headlightBeam, headlightTarget);
    headlightBeam.target = headlightTarget;

    // Wrap-around LED Taillights + Reverse Pips + License Plate
    var tlY = beltY - 0.14;
    var tlGeo = new THREE.BoxGeometry(w * 0.27, 0.11, 0.10);
    var tlLeft = new THREE.Mesh(tlGeo, tailMat);
    tlLeft.position.set(-w * 0.33, tlY, len * 0.5 - 0.01);
    var tlRight = new THREE.Mesh(tlGeo, tailMat);
    tlRight.position.set(w * 0.33, tlY, len * 0.5 - 0.01);
    var revGeo = new THREE.BoxGeometry(w * 0.09, 0.05, 0.11);
    var revL = new THREE.Mesh(revGeo, reverseMat);
    revL.position.set(-w * 0.25, tlY - 0.04, len * 0.5 - 0.01);
    var revR = new THREE.Mesh(revGeo, reverseMat);
    revR.position.set(w * 0.25, tlY - 0.04, len * 0.5 - 0.01);
    var plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.14, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
    );
    plate.position.set(0, tlY - 0.18, len * 0.5 + 0.01);
    bodyGroup.add(tlLeft, tlRight, revL, revR, plate);

    // Chrome Dual Exhaust Tips
    var exhGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.22, 12);
    exhGeo.rotateX(Math.PI / 2);
    var exhPositions = [-w * 0.31, -w * 0.23, w * 0.23, w * 0.31];
    for (var ex = 0; ex < exhPositions.length; ex++) {
      var tip = new THREE.Mesh(exhGeo, chromeMat);
      tip.position.set(exhPositions[ex], wheelR * 0.46, len * 0.5 - 0.02);
      bodyGroup.add(tip);
    }

    // Doors: Subtle Seam Lines + Sculpted Door Handles + Side Mirrors
    var seamMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.8 });
    var handleMat = style === 'sedan' ? chromeMat : paintMat;
    var handleGeo = new THREE.BoxGeometry(0.06, 0.04, 0.19);
    for (var side = -1; side <= 1; side += 2) {
      // Side mirror stalk + housing
      var mirrorPod = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.11, 0.16), paintMat);
      mirrorPod.position.set(side * (w * 0.5 + 0.07), beltY + 0.04, -len * 0.14);
      var mirrorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.02), chromeMat);
      mirrorGlass.position.set(side * (w * 0.5 + 0.07), beltY + 0.04, -len * 0.14 + 0.08);
      bodyGroup.add(mirrorPod, mirrorGlass);

      // Door B-pillar shut line
      var bSeam = new THREE.Mesh(new THREE.BoxGeometry(0.015, beltY - wheelR * 0.52, 0.015), seamMat);
      bSeam.position.set(side * (w * 0.5 + 0.004), (beltY + wheelR * 0.52) * 0.5, 0.05);
      bodyGroup.add(bSeam);

      // Front door handle
      var fh = new THREE.Mesh(handleGeo, handleMat);
      fh.position.set(side * (w * 0.5 + 0.015), beltY - 0.14, -0.08);
      bodyGroup.add(fh);

      // Rear door handle for 4-door sedan & SUV
      if (style === 'sedan' || style === 'suv') {
        var rh = new THREE.Mesh(handleGeo, handleMat);
        rh.position.set(side * (w * 0.5 + 0.015), beltY - 0.14, len * 0.18);
        bodyGroup.add(rh);
      }
    }

    // Model-specific Aero / Trim
    if (style === 'sedan') {
      // Subtle integrated trunk lip spoiler
      var lip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.055, 0.18), darkTrimMat);
      lip.position.set(0, beltY + 0.04, len * 0.45);
      bodyGroup.add(lip);
    } else if (style === 'hatch') {
      var roofWing = new THREE.Mesh(new THREE.BoxGeometry(w * 0.80, 0.06, 0.24), darkTrimMat);
      roofWing.position.set(0, roofY + 0.02, len * 0.38);
      bodyGroup.add(roofWing);
    } else if (style === 'suv') {
      var railGeo = new THREE.BoxGeometry(0.07, 0.07, len * 0.52);
      var rL = new THREE.Mesh(railGeo, chromeMat);
      rL.position.set(-w * 0.36, roofY + 0.04, len * 0.06);
      var rR = new THREE.Mesh(railGeo, chromeMat);
      rR.position.set(w * 0.36, roofY + 0.04, len * 0.06);
      bodyGroup.add(rL, rR);
    } else if (style === 'supercar') {
      // Carbon GT rear wing
      var wing = new THREE.Mesh(new THREE.BoxGeometry(w * 1.02, 0.05, 0.32), darkTrimMat);
      wing.position.set(0, beltY + 0.34, len * 0.44);
      wing.castShadow = true;
      var stL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.32, 0.16), darkTrimMat);
      stL.position.set(-w * 0.28, beltY + 0.17, len * 0.44);
      var stR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.32, 0.16), darkTrimMat);
      stR.position.set(w * 0.28, beltY + 0.17, len * 0.44);
      bodyGroup.add(wing, stL, stR);
    }

    // Wheels
    var trackHalf = w * 0.5 - wheelW * 0.32;
    var rimColor = carDef.id === 'hyperion_v12' ? 0xfacc15 : 0xe2e8f0;
    var caliperColor = carDef.id === 'urban_hatch' ? 0x0ea5e9 : 0xdc2626;

    var flPivot = new THREE.Group();
    flPivot.position.set(-trackHalf, wheelR, frontAxleZ);
    var flWheel = buildRealisticWheel(wheelR, wheelW, rimColor, caliperColor);
    flWheel.rotation.y = Math.PI; // face spokes outward (-X)
    flPivot.add(flWheel);

    var frPivot = new THREE.Group();
    frPivot.position.set(trackHalf, wheelR, frontAxleZ);
    var frWheel = buildRealisticWheel(wheelR, wheelW, rimColor, caliperColor);
    frPivot.add(frWheel);

    var rlWheel = buildRealisticWheel(wheelR, wheelW, rimColor, caliperColor);
    rlWheel.position.set(-trackHalf, wheelR, rearAxleZ);
    rlWheel.rotation.y = Math.PI;

    var rrWheel = buildRealisticWheel(wheelR, wheelW, rimColor, caliperColor);
    rrWheel.position.set(trackHalf, wheelR, rearAxleZ);

    root.add(flPivot, frPivot, rlWheel, rrWheel);

    // First-person hood/driver camera anchors
    var hoodCamPos = new THREE.Object3D();
    hoodCamPos.position.set(0, roofY - 0.16, -len * 0.12);
    var hoodCamLook = new THREE.Object3D();
    hoodCamLook.position.set(0, roofY - 0.22, -len * 2.5);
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
        paintMat.color.setHex(hex);
      },
      setHeadlights: function (on) {
        headlightsOn = !!on;
        headlightBeam.intensity = headlightsOn ? 1.35 : 0;
        headMat.emissiveIntensity = headlightsOn ? 1.5 : 0.15;
        drlMat.emissiveIntensity = headlightsOn ? 1.2 : 0.35;
      },
      isHeadlightsOn: function () {
        return headlightsOn;
      },
      updateVisuals: function (steerAngle, forwardDist, isBraking, isReversing, pitch, roll) {
        flPivot.rotation.y = steerAngle;
        frPivot.rotation.y = steerAngle;
        var deltaSpin = forwardDist / wheelR;
        // Left wheels are rotated Math.PI around Y, so spin signs mirror; caliper stays stationary
        flWheel.userData.spinGroup.rotation.x += deltaSpin;
        rlWheel.userData.spinGroup.rotation.x += deltaSpin;
        frWheel.userData.spinGroup.rotation.x -= deltaSpin;
        rrWheel.userData.spinGroup.rotation.x -= deltaSpin;

        bodyGroup.rotation.x = pitch;
        bodyGroup.rotation.z = roll;
        tailMat.emissiveIntensity = isBraking ? 2.8 : 0.55;
        reverseMat.emissiveIntensity = isReversing ? 2.2 : 0.0;
      }
    };
  }

  global.CarFactory = {
    createCarMesh: createCarMesh
  };
})(window);
