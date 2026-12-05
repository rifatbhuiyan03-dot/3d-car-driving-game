/**
 * High-Detail Procedural Canvas Texture Factory
 * Generates crisp asphalt, bump maps, sidewalks, parking stalls, architectural facades,
 * tire treads, soft contact shadows, and traffic signs with zero external files.
 */
(function (global) {
  'use strict';

  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function paintAsphaltBase(ctx, w, h) {
    ctx.fillStyle = '#262b33';
    ctx.fillRect(0, 0, w, h);

    // Subtle tonal patches for weathered asphalt
    for (var p = 0; p < 45; p++) {
      var px = Math.random() * w;
      var py = Math.random() * h;
      var pr = 18 + Math.random() * 44;
      var g = ctx.createRadialGradient(px, py, 2, px, py, pr);
      g.addColorStop(0, Math.random() > 0.5 ? 'rgba(255,255,255,0.028)' : 'rgba(0,0,0,0.055)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
    }

    // Fine aggregate stone grain
    for (var i = 0; i < 4200; i++) {
      var bright = Math.random();
      if (bright > 0.65) ctx.fillStyle = 'rgba(203, 213, 225, 0.065)';
      else if (bright < 0.35) ctx.fillStyle = 'rgba(2, 6, 23, 0.14)';
      else ctx.fillStyle = 'rgba(100, 116, 139, 0.05)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
    }
  }

  function createAsphaltBumpTexture() {
    var s = 256;
    var c = makeCanvas(s, s);
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, s, s);
    for (var i = 0; i < 3600; i++) {
      var v = Math.floor(90 + Math.random() * 85);
      ctx.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
      ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 4);
    return tex;
  }

  function createRoadTexture(isHorizontal, isRingRoad) {
    var w = 512;
    var h = 512;
    var c = makeCanvas(w, h);
    var ctx = c.getContext('2d');

    paintAsphaltBase(ctx, w, h);

    if (isHorizontal) {
      // Subtle darker tire-wear tracks in both lanes
      ctx.fillStyle = 'rgba(10, 14, 20, 0.16)';
      ctx.fillRect(0, h * 0.22, w, 26);
      ctx.fillRect(0, h * 0.36, w, 24);
      ctx.fillRect(0, h * 0.60, w, 24);
      ctx.fillRect(0, h * 0.74, w, 26);

      // Shoulder curb transition shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.fillRect(0, 0, w, 12);
      ctx.fillRect(0, h - 12, w, 12);

      // Solid outer edge lines
      ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
      ctx.fillRect(0, 22, w, 9);
      ctx.fillRect(0, h - 31, w, 9);

      // Center divider: double yellow on boulevards/ring, dashed white/yellow
      if (isRingRoad) {
        ctx.fillStyle = '#eab308';
        ctx.fillRect(0, h / 2 - 11, w, 7);
        ctx.fillRect(0, h / 2 + 4, w, 7);
      } else {
        ctx.fillStyle = '#facc15';
        for (var x = 16; x < w; x += 96) {
          ctx.fillRect(x, h / 2 - 5, 52, 10);
        }
      }
    } else {
      ctx.fillStyle = 'rgba(10, 14, 20, 0.16)';
      ctx.fillRect(w * 0.22, 0, 26, h);
      ctx.fillRect(w * 0.36, 0, 24, h);
      ctx.fillRect(w * 0.60, 0, 24, h);
      ctx.fillRect(w * 0.74, 0, 26, h);

      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.fillRect(0, 0, 12, h);
      ctx.fillRect(w - 12, 0, 12, h);

      ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
      ctx.fillRect(22, 0, 9, h);
      ctx.fillRect(w - 31, 0, 9, h);

      if (isRingRoad) {
        ctx.fillStyle = '#eab308';
        ctx.fillRect(w / 2 - 11, 0, 7, h);
        ctx.fillRect(w / 2 + 4, 0, 7, h);
      } else {
        ctx.fillStyle = '#facc15';
        for (var y = 16; y < h; y += 96) {
          ctx.fillRect(w / 2 - 5, y, 10, 52);
        }
      }
    }

    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 8;
    return tex;
  }

  function createIntersectionTexture() {
    var s = 512;
    var c = makeCanvas(s, s);
    var ctx = c.getContext('2d');

    paintAsphaltBase(ctx, s, s);

    // Subtle darker center box wear
    ctx.fillStyle = 'rgba(10, 14, 20, 0.14)';
    ctx.fillRect(88, 88, s - 176, s - 176);

    // Stop lines
    ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
    ctx.fillRect(46, 68, s / 2 - 56, 9);
    ctx.fillRect(s / 2 + 10, s - 77, s / 2 - 56, 9);
    ctx.fillRect(68, s / 2 + 10, 9, s / 2 - 56);
    ctx.fillRect(s - 77, 46, 9, s / 2 - 56);

    // Crisp zebra crosswalk stripes on 4 sides
    ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
    for (var p = 46; p <= s - 66; p += 40) {
      ctx.fillRect(p, 16, 22, 42);
      ctx.fillRect(p, s - 58, 22, 42);
      ctx.fillRect(16, p, 42, 22);
      ctx.fillRect(s - 58, p, 42, 22);
    }

    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 8;
    return tex;
  }

  function createSidewalkTexture() {
    var s = 256;
    var c = makeCanvas(s, s);
    var ctx = c.getContext('2d');

    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(0, 0, s, s);

    for (var i = 0; i < 1600; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)';
      ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
    }

    // Concrete paving slab joints
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.35)';
    ctx.lineWidth = 2;
    for (var g = 0; g <= s; g += 64) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, s);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, g);
      ctx.lineTo(s, g);
      ctx.stroke();
    }

    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 16);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createGrassTexture() {
    var s = 512;
    var c = makeCanvas(s, s);
    var ctx = c.getContext('2d');

    ctx.fillStyle = '#365b32';
    ctx.fillRect(0, 0, s, s);

    // Organic soil & foliage patches
    for (var p = 0; p < 60; p++) {
      var x = Math.random() * s;
      var y = Math.random() * s;
      var r = 20 + Math.random() * 55;
      var grad = ctx.createRadialGradient(x, y, 2, x, y, r);
      grad.addColorStop(0, Math.random() > 0.45 ? 'rgba(74, 118, 56, 0.35)' : 'rgba(40, 68, 35, 0.35)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }

    // Fine grass blades / speckles
    for (var i = 0; i < 4500; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(101, 148, 72, 0.28)' : 'rgba(26, 48, 24, 0.26)';
      ctx.fillRect(Math.random() * s, Math.random() * s, 2, 4);
    }

    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(32, 32);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createParkingLotTexture() {
    var s = 1024;
    var c = makeCanvas(s, s);
    var ctx = c.getContext('2d');

    paintAsphaltBase(ctx, s, s);

    // Subtle drainage/expansion seams
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.lineWidth = 2;
    for (var seam = 128; seam < s; seam += 128) {
      ctx.beginPath();
      ctx.moveTo(seam, 0);
      ctx.lineTo(seam, s);
      ctx.stroke();
    }

    // Perimeter safety line
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
    ctx.lineWidth = 8;
    ctx.strokeRect(24, 24, s - 48, s - 48);

    // Crisp parking stalls along North & South edges
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.88)';
    ctx.lineWidth = 6;
    var stallW = 88;
    var stallH = 156;
    for (var x = 84; x <= s - 172; x += stallW) {
      ctx.strokeRect(x, 42, stallW, stallH);
      ctx.strokeRect(x, s - 42 - stallH, stallW, stallH);
    }

    // Center drive-aisle dashed line
    ctx.fillStyle = 'rgba(248, 250, 252, 0.45)';
    for (var dx = 100; dx < s - 120; dx += 64) {
      ctx.fillRect(dx, s / 2 - 4, 34, 8);
    }

    // Subtle "P" pavement marking
    ctx.fillStyle = 'rgba(248, 250, 252, 0.14)';
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, 86, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.font = 'bold 104px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('P', s / 2, s / 2 + 6);

    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 8;
    return tex;
  }

  function createBuildingFacadeTexture(baseHex, accentHex, rows, cols) {
    var w = 512;
    var h = 1024;
    var c = makeCanvas(w, h);
    var ctx = c.getContext('2d');

    // Architectural concrete / metal cladding base
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);

    // Vertical & horizontal panel seams
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    for (var sy = 0; sy < h; sy += Math.floor(h / rows)) {
      ctx.fillRect(0, sy, w, 4);
    }

    var padX = 24;
    var padY = 26;
    var cellW = (w - padX * 2) / cols;
    var cellH = (h - padY * 2) / rows;

    for (var r = 0; r < rows; r++) {
      // Spandrel band
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.fillRect(0, padY + r * cellH - 4, w, 8);

      for (var col = 0; col < cols; col++) {
        var wx = padX + col * cellW + 7;
        var wy = padY + r * cellH + 8;
        var ww = cellW - 14;
        var wh = cellH - 18;

        // Window frame
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);

        // Realistic glass gradient with interior blinds/reflection hint
        var g = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
        var lit = Math.random() > 0.35;
        if (lit) {
          g.addColorStop(0, '#1e3a5f');
          g.addColorStop(0.55, accentHex);
          g.addColorStop(1, '#334155');
        } else {
          g.addColorStop(0, '#0f172a');
          g.addColorStop(0.6, '#1e293b');
          g.addColorStop(1, '#334155');
        }
        ctx.fillStyle = g;
        ctx.fillRect(wx, wy, ww, wh);

        // Diagonal sky reflection sheen + mullion
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + ww * 0.65, wy);
        ctx.lineTo(wx, wy + wh * 0.55);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
        ctx.fillRect(wx + ww * 0.48, wy, 3, wh);
      }
    }

    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 8;
    return tex;
  }

  function createRoofShingleTexture(baseHex) {
    var s = 256;
    var c = makeCanvas(s, s);
    var ctx = c.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);
    for (var y = 0; y < s; y += 16) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(0, y, s, 2);
      var offset = (y / 16) % 2 === 0 ? 0 : 16;
      for (var x = offset; x < s; x += 32) {
        ctx.fillRect(x, y, 2, 16);
      }
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createTireTreadTexture() {
    var w = 256;
    var h = 256;
    var c = makeCanvas(w, h);
    var ctx = c.getContext('2d');

    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, w, h);

    // Circumferential grooves
    ctx.fillStyle = '#09090b';
    ctx.fillRect(w * 0.25, 0, 12, h);
    ctx.fillRect(w * 0.5 - 6, 0, 12, h);
    ctx.fillRect(w * 0.75 - 12, 0, 12, h);

    // Angled tread blocks so wheel spin is clearly visible
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 8;
    for (var y = -32; y < h + 32; y += 26) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w * 0.45, y + 18);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(w, y);
      ctx.lineTo(w * 0.55, y + 18);
      ctx.stroke();

      // Subtle rubber highlight
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(8, y + 4, w - 16, 4);
    }

    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 3);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createContactShadowTexture() {
    var w = 256;
    var h = 256;
    var c = makeCanvas(w, h);
    var ctx = c.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    var g = ctx.createRadialGradient(w / 2, h / 2, 24, w / 2, h / 2, w / 2 - 8);
    g.addColorStop(0, 'rgba(2, 6, 23, 0.68)');
    g.addColorStop(0.55, 'rgba(2, 6, 23, 0.42)');
    g.addColorStop(1, 'rgba(2, 6, 23, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    return new THREE.CanvasTexture(c);
  }

  function createBarrierTexture() {
    var w = 256;
    var h = 128;
    var c = makeCanvas(w, h);
    var ctx = c.getContext('2d');

    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, w, h);

    // Concrete grain
    for (var i = 0; i < 600; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }

    // Top reflective hazard stripe band
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 10, w, 34);
    ctx.fillStyle = '#dc2626';
    for (var x = -64; x < w + 64; x += 44) {
      ctx.beginPath();
      ctx.moveTo(x, 10);
      ctx.lineTo(x + 22, 10);
      ctx.lineTo(x + 42, 44);
      ctx.lineTo(x + 20, 44);
      ctx.closePath();
      ctx.fill();
    }

    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createSignTexture(kind) {
    var s = 256;
    var c = makeCanvas(s, s);
    var ctx = c.getContext('2d');

    ctx.clearRect(0, 0, s, s);
    if (kind === 'stop') {
      ctx.fillStyle = '#b91c1c';
      ctx.beginPath();
      for (var i = 0; i < 8; i++) {
        var a = (i * Math.PI) / 4 + Math.PI / 8;
        var rx = s / 2 + Math.cos(a) * 112;
        var ry = s / 2 + Math.sin(a) * 112;
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 10;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 58px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('STOP', s / 2, s / 2 + 3);
    } else if (kind === 'speed') {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(s / 2, s / 2, 110, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 20;
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 92px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('60', s / 2, s / 2 + 5);
    } else {
      ctx.fillStyle = '#0369a1';
      ctx.beginPath();
      ctx.arc(s / 2, s / 2, 110, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 9;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 112px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('↑', s / 2, s / 2 + 6);
    }

    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  global.TextureFactory = {
    createAsphaltBumpTexture: createAsphaltBumpTexture,
    createRoadTexture: createRoadTexture,
    createIntersectionTexture: createIntersectionTexture,
    createSidewalkTexture: createSidewalkTexture,
    createGrassTexture: createGrassTexture,
    createParkingLotTexture: createParkingLotTexture,
    createBuildingFacadeTexture: createBuildingFacadeTexture,
    createRoofShingleTexture: createRoofShingleTexture,
    createTireTreadTexture: createTireTreadTexture,
    createContactShadowTexture: createContactShadowTexture,
    createBarrierTexture: createBarrierTexture,
    createSignTexture: createSignTexture
  };
})(window);
