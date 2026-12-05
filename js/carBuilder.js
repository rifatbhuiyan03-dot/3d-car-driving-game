/**
 * Procedural 3D Car Builder
 * Builds 4 distinct detailed car models with animated wheels, steering pivots,
 * dynamic brake/reverse lights, and live paint color swapping.
 */
(function (global) {
  'use strict';

  function buildWheel(radius, width, rimColor) {
    var wheelGroup = new THREE.Group();

    // Tire
    var tireGeo = new THREE.CylinderGeometry(radius, radius, width, 18);
    tireGeo.rotateZ(Math.PI / 2);
    var tireMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.85,
      metalness: 0.1
    });
    var tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    tire.receiveShadow = true;
    wheelGroup.add(tire);

    // Alloy rim
    var rimGeo = new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width + 0.02, 12);
    rimGeo.rotateZ(Math.PI / 2);
    var rimMat = new THREE.MeshStandardMaterial({
      color: rimColor || 0xd4d4d8,
      roughness: 0.3,
      metalness: 0.78
    });
    var rim = new THREE.Mesh(rimGeo, rimMat);
    wheelGroup.add(rim);

    // Cross spokes so wheel rotation is clearly visible
    var spokeMat = new THREE.MeshStandardMaterial({
      color: 0x27272a,
      roughness: 0.4,
      metalness: 0.6
    });
    var spokeGeo1 = new THREE.BoxGeometry(width + 0.03, radius * 1.12, radius * 0.18);
    var spokeGeo2 = new THREE.BoxGeometry(width + 0.03, radius * 0.18, radius * 1.12);
    wheelGroup.add(new THREE.Mesh(spokeGeo1, spokeMat));
    wheelGroup.add(new THREE.Mesh(spokeGeo2, spokeMat));

    return wheelGroup;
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

    var paintMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.28,
      metalness: 0.55
    });

    var darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.7,
      metalness: 0.25
    });

    var glassMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.12,
      metalness: 0.85,
      transparent: true,
      opacity: 0.86
    });

    var chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.2,
      metalness: 0.9
    });

    var headMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfffbeb,
      emissiveIntensity: 0.9,
      roughness: 0.15
    });

    var tailMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xff1111,
      emissiveIntensity: 0.45,
      roughness: 0.2
    });

    var reverseMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xffffff,
      emissiveIntensity: 0.0,
      roughness: 0.2
    });

    var groundClearance = wheelR * 0.62;
    var chassisH = carDef.id === 'titan_suv' ? 0.68 : (carDef.id === 'hyperion_v12' ? 0.44 : 0.52);
    var chassisY = groundClearance + chassisH * 0.5;

    // Lower underbody skirt / bumper trim
    var underGeo = new THREE.BoxGeometry(w * 0.98, 0.16, len * 0.98);
    var under = new THREE.Mesh(underGeo, darkTrimMat);
    under.position.y = groundClearance + 0.04;
    under.castShadow = true;
    bodyGroup.add(under);

    // Main lower chassis body
    var chassisGeo = new THREE.BoxGeometry(w, chassisH, len);
    var chassis = new THREE.Mesh(chassisGeo, paintMat);
    chassis.position.y = chassisY;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    bodyGroup.add(chassis);

    // Sculpted hood slope
    var hoodH = 0.12;
    var hoodGeo = new THREE.BoxGeometry(w * 0.86, hoodH, len * 0.34);
    var hood = new THREE.Mesh(hoodGeo, paintMat);
    hood.position.set(0, chassisY + chassisH * 0.5 + 0.01, -len * 0.25);
    hood.rotation.x = 0.06;
    hood.castShadow = true;
    bodyGroup.add(hood);

    // Cabin / Greenhouse tailored per car model
    var cabinW = w * (carDef.id === 'titan_suv' ? 0.88 : 0.82);
    var cabinH = carDef.id === 'titan_suv' ? 0.66 : (carDef.id === 'urban_hatch' ? 0.56 : (carDef.id === 'hyperion_v12' ? 0.40 : 0.46));
    var cabinLen = carDef.id === 'titan_suv' ? len * 0.58 : (carDef.id === 'urban_hatch' ? len * 0.56 : len * 0.46);
    var cabinZ = carDef.id === 'urban_hatch' ? len * 0.08 : (carDef.id === 'titan_suv' ? len * 0.06 : len * 0.05);
    var cabinY = chassisY + chassisH * 0.5 + cabinH * 0.48;

    // Cabin frame
    var cabinGeo = new THREE.BoxGeometry(cabinW, cabinH, cabinLen);
    var cabin = new THREE.Mesh(cabinGeo, paintMat);
    cabin.position.set(0, cabinY, cabinZ);
    cabin.castShadow = true;
    cabin.receiveShadow = true;
    bodyGroup.add(cabin);

    // Windshield & rear glass
    var glassGeo = new THREE.BoxGeometry(cabinW + 0.03, cabinH * 0.72, cabinLen * 0.88);
    var glass = new THREE.Mesh(glassGeo, glassMat);
    glass.position.set(0, cabinY + 0.02, cabinZ);
    bodyGroup.add(glass);

    // Front windshield angled panel for sleekness
    var windGeo = new THREE.BoxGeometry(cabinW * 0.94, cabinH * 0.82, 0.08);
    var wind = new THREE.Mesh(windGeo, glassMat);
    wind.position.set(0, cabinY - 0.02, cabinZ - cabinLen * 0.5 - 0.06);
    wind.rotation.x = -0.52;
    bodyGroup.add(wind);

    // Side mirrors
    var mirrorGeo = new THREE.BoxGeometry(0.18, 0.1, 0.16);
    var leftMirror = new THREE.Mesh(mirrorGeo, paintMat);
    leftMirror.position.set(-w * 0.54, chassisY + chassisH * 0.48, -len * 0.10);
    var rightMirror = new THREE.Mesh(mirrorGeo, paintMat);
    rightMirror.position.set(w * 0.54, chassisY + chassisH * 0.48, -len * 0.10);
    bodyGroup.add(leftMirror, rightMirror);

    // Front Grille
    var grilleGeo = new THREE.BoxGeometry(w * 0.52, chassisH * 0.42, 0.08);
    var grille = new THREE.Mesh(grilleGeo, darkTrimMat);
    grille.position.set(0, chassisY - 0.05, -len * 0.5 - 0.01);
    bodyGroup.add(grille);

    // Headlights (front -Z)
    var hlGeo = new THREE.BoxGeometry(w * 0.20, 0.13, 0.08);
    var hlLeft = new THREE.Mesh(hlGeo, headMat);
    hlLeft.position.set(-w * 0.34, chassisY + 0.06, -len * 0.5 - 0.01);
    var hlRight = new THREE.Mesh(hlGeo, headMat);
    hlRight.position.set(w * 0.34, chassisY + 0.06, -len * 0.5 - 0.01);
    bodyGroup.add(hlLeft, hlRight);

    // Taillights (rear +Z)
    var tlGeo = new THREE.BoxGeometry(w * 0.24, 0.13, 0.08);
    var tlLeft = new THREE.Mesh(tlGeo, tailMat);
    tlLeft.position.set(-w * 0.33, chassisY + 0.08, len * 0.5 + 0.01);
    var tlRight = new THREE.Mesh(tlGeo, tailMat);
    tlRight.position.set(w * 0.33, chassisY + 0.08, len * 0.5 + 0.01);
    bodyGroup.add(tlLeft, tlRight);

    // Reverse light pips
    var revGeo = new THREE.BoxGeometry(w * 0.09, 0.09, 0.09);
    var revL = new THREE.Mesh(revGeo, reverseMat);
    revL.position.set(-w * 0.17, chassisY + 0.08, len * 0.5 + 0.015);
    var revR = new THREE.Mesh(revGeo, reverseMat);
    revR.position.set(w * 0.17, chassisY + 0.08, len * 0.5 + 0.015);
    bodyGroup.add(revL, revR);

    // Twin exhaust tips
    var exhGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.16, 10);
    exhGeo.rotateX(Math.PI / 2);
    var exhL = new THREE.Mesh(exhGeo, chromeMat);
    exhL.position.set(-w * 0.28, groundClearance + 0.08, len * 0.5 + 0.02);
    var exhR = new THREE.Mesh(exhGeo, chromeMat);
    exhR.position.set(w * 0.28, groundClearance + 0.08, len * 0.5 + 0.02);
    bodyGroup.add(exhL, exhR);

    // Model-specific signature details
    if (carDef.id === 'apex_gt') {
      // Sport rear lip spoiler + racing stripe accent
      var lip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.08, 0.24), darkTrimMat);
      lip.position.set(0, chassisY + chassisH * 0.5 + 0.06, len * 0.44);
      bodyGroup.add(lip);
    } else if (carDef.id === 'urban_hatch') {
      // Roof spoiler + sporty roof rails
      var hatchWing = new THREE.Mesh(new THREE.BoxGeometry(cabinW * 0.96, 0.08, 0.26), darkTrimMat);
      hatchWing.position.set(0, cabinY + cabinH * 0.5 + 0.03, cabinZ + cabinLen * 0.5 + 0.04);
      bodyGroup.add(hatchWing);
    } else if (carDef.id === 'titan_suv') {
      // Roof rails + front skid guard
      var railGeo = new THREE.BoxGeometry(0.08, 0.08, cabinLen * 0.85);
      var railL = new THREE.Mesh(railGeo, chromeMat);
      railL.position.set(-cabinW * 0.40, cabinY + cabinH * 0.5 + 0.05, cabinZ);
      var railR = new THREE.Mesh(railGeo, chromeMat);
      railR.position.set(cabinW * 0.40, cabinY + cabinH * 0.5 + 0.05, cabinZ);
      var skid = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.22, 0.14), chromeMat);
      skid.position.set(0, groundClearance + 0.12, -len * 0.5 - 0.04);
      bodyGroup.add(railL, railR, skid);
    } else if (carDef.id === 'hyperion_v12') {
      // Tall GT Wing + rear diffuser + roof scoop
      var wingDeck = new THREE.Mesh(new THREE.BoxGeometry(w * 1.02, 0.06, 0.34), darkTrimMat);
      wingDeck.position.set(0, chassisY + chassisH * 0.5 + 0.36, len * 0.43);
      wingDeck.castShadow = true;
      var strutGeo = new THREE.BoxGeometry(0.06, 0.34, 0.18);
      var strutL = new THREE.Mesh(strutGeo, darkTrimMat);
      strutL.position.set(-w * 0.28, chassisY + chassisH * 0.5 + 0.18, len * 0.43);
      var strutR = new THREE.Mesh(strutGeo, darkTrimMat);
      strutR.position.set(w * 0.28, chassisY + chassisH * 0.5 + 0.18, len * 0.43);
      var scoop = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.56), darkTrimMat);
      scoop.position.set(0, cabinY + cabinH * 0.5 + 0.04, cabinZ + 0.1);
      bodyGroup.add(wingDeck, strutL, strutR, scoop);
    }

    // Wheel placement
    var trackHalf = w * 0.5 - wheelW * 0.22;
    var frontAxleZ = -len * 0.31;
    var rearAxleZ = len * 0.31;
    var rimColor = carDef.id === 'hyperion_v12' ? 0xfacc15 : 0xe4e4e7;

    var flPivot = new THREE.Group();
    flPivot.position.set(-trackHalf, wheelR, frontAxleZ);
    var flWheel = buildWheel(wheelR, wheelW, rimColor);
    flPivot.add(flWheel);

    var frPivot = new THREE.Group();
    frPivot.position.set(trackHalf, wheelR, frontAxleZ);
    var frWheel = buildWheel(wheelR, wheelW, rimColor);
    frPivot.add(frWheel);

    var rlWheel = buildWheel(wheelR, wheelW, rimColor);
    rlWheel.position.set(-trackHalf, wheelR, rearAxleZ);

    var rrWheel = buildWheel(wheelR, wheelW, rimColor);
    rrWheel.position.set(trackHalf, wheelR, rearAxleZ);

    root.add(flPivot, frPivot, rlWheel, rrWheel);

    // First-person cockpit/hood camera anchor (mounted on bodyGroup so it feels suspension movement!)
    var hoodCamPos = new THREE.Object3D();
    hoodCamPos.position.set(0, cabinY + cabinH * 0.22, -len * 0.16);
    var hoodCamLook = new THREE.Object3D();
    hoodCamLook.position.set(0, cabinY + cabinH * 0.16, -len * 2.4);
    bodyGroup.add(hoodCamPos, hoodCamLook);

    return {
      root: root,
      bodyGroup: bodyGroup,
      paintMat: paintMat,
      tailMat: tailMat,
      reverseMat: reverseMat,
      flPivot: flPivot,
      frPivot: frPivot,
      wheels: [flWheel, frWheel, rlWheel, rrWheel],
      wheelRadius: wheelR,
      hoodCamPos: hoodCamPos,
      hoodCamLook: hoodCamLook,
      setColor: function (hex) {
        paintMat.color.setHex(hex);
      },
      updateVisuals: function (steerAngle, forwardDist, isBraking, isReversing, pitch, roll) {
        flPivot.rotation.y = steerAngle;
        frPivot.rotation.y = steerAngle;
        var deltaSpin = forwardDist / wheelR;
        for (var i = 0; i < 4; i++) {
          this.wheels[i].rotation.x -= deltaSpin;
        }
        bodyGroup.rotation.x = pitch;
        bodyGroup.rotation.z = roll;
        tailMat.emissiveIntensity = isBraking ? 2.2 : 0.45;
        reverseMat.emissiveIntensity = isReversing ? 1.8 : 0.0;
      }
    };
  }

  global.CarFactory = {
    createCarMesh: createCarMesh
  };
})(window);
