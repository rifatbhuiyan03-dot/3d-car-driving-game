/**
 * Photorealistic Procedural City & Automotive Texture Factory
 * Generates weathered asphalt, bump maps, brick/concrete/glass architectural facades,
 * sidewalks, muted realistic grass, parking bays, carbon fiber, tire treads, and signs.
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
    ctx.fillStyle = '#1b1f25';
    ctx.fillRect(0, 0, w, h);

    // Subtle weathered tonal patches
    for (var p = 0; p < 38; p++) {
      var px = Math.random() * w;
      var py = Math.random() * h;
      var pr = 16 + Math.random() * 40;
      var g = ctx.createRadialGradient(px, py, 2, px, py, pr);
      g.addColorStop(0, Math.random() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.065)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
    }

    // Fine stone aggregate grain
    for (var i = 0; i < 3800; i++) {
      var b = Math.random();
      ctx.fillStyle = b > 0.62 ? 'rgba(203, 213, 225, 0.055)' : 'rgba(2, 6, 23, 0.14)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
    }
  }

  function createAsphaltBumpTexture() {
    var s = 256;
    var c = makeCanvas(s, s);
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, s, s);
    for (var i = 0; i < 3000; i++) {
      var v = Math.floor(92 + Math.random() * 82);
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
      ctx.fillStyle = 'rgba(8, 11, 16, 0.18)';
      ctx.fillRect(0, h * 0.22, w, 28);
      ctx.fillRect(0, h * 0.36, w, 24);
      ctx.fillRect(0, h * 0.60, w, 24);
      ctx.fillRect(0, h * 0.74, w, 28);

      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.fillRect(0, 0, w, 12);
      ctx.fillRect(0, h - 12, w, 12);

      ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
      ctx.fillRect(0, 22, w, 8);
      ctx.fillRect(0, h - 30, w, 8);

      if (isRingRoad) {
        ctx.fillStyle = '#eab308';
        ctx.fillRect(0, h / 2 - 10, w, 6);
        ctx.fillRect(0, h / 2 + 4, w, 6);
      } else {
        ctx.fillStyle = '#f8fafc';
        for (var x = 16; x < w; x += 96) {
          ctx.fillRect(x, h / 2 - 4, 52, 8);
        }
      }
    } else {
      ctx.fillStyle = 'rgba(8, 11, 16, 0.18)';
      ctx.fillRect(w * 0.22, 0, 28, h);
      ctx.fillRect(w * 0.36, 0, 24, h);
      ctx.fillRect(w * 0.60, 0, 24, h);
      ctx.fillRect(w * 0.74, 0, 28, h);

      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.fillRect(0, 0, 12, h);
      ctx.fillRect(w - 12, 0, 12, h);

      ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
      ctx.fillRect(22, 0, 8, h);
      ctx.fillRect(w - 30, 0, 8, h);

      if (isRingRoad) {
        ctx.fillStyle = '#eab308';
        ctx.fillRect(w / 2 - 10, 0, 6, h);
        ctx.fillRect(w / 2 + 4, 0, 6, h);
      } else {
        ctx.fillStyle = '#f8fafc';
        for (var y = 16; y < h; y += 96) {
          ctx.fillRect(w / 2 - 4, y, 8, 52);
        }
      }
    }

    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  function createIntersectionTexture() {
    var s = 512;
    var c = makeCanvas(s, s);
    var ctx = c.getContext('2d');
    paintAsphaltBase(ctx, s, s);

    ctx.fillStyle = 'rgba(8, 10, 15, 0.16)';
    ctx.fillRect(92, 92, s - 184, s - 184);

    // Stop bars
    ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
    ctx.fillRect(48, 68, s / 2 - 58, 9);
    ctx.fillRect(s / 2 + 10, s - 77, s / 2 - 58, 9);
    ctx.fillRect(68, s / 2 + 10, 9, s / 2 - 58);
    ctx.fillRect(s - 77, 48, 9, s / 2 - 58);

    // Pedestrian zebra crosswalks
    ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
    for (var p = 46; p <= s - 66; p += 40) {
      ctx.fillRect(p, 14, 22, 42);
      ctx.fillRect(p, s - 56, 22, 42);
      ctx.fillRect(14, p, 42, 22);
      ctx.fillRect(s - 56, p, 42, 22);
    }

    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  function createSidewalkTexture() {
    var s = 256;
    var c = makeCanvas(s, s);
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#8b929a';
    ctx.fillRect(0, 0, s, s);

    for (var i = 0; i < 1600; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(15,23,42,0.08)';
      ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
    }

    ctx.strokeStyle = 'rgba(30, 41, 59, 0.35)';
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
    var s = 256;
    var c = makeCanvas(s, s);
    var ctx = c.getContext('2d');
    // Natural muted olive-meadow grass (not cartoon bright green!)
    ctx.fillStyle = '#334d2c';
    ctx.fillRect(0, 0, s, s);

    for (var p = 0; p < 28; p++) {
      var x = Math.random() * s;
      var y = Math.random() * s;
      var r = 14 + Math.random() * 34;
      var grad = ctx.createRadialGradient(x, y, 2, x, y, r);
      grad.addColorStop(0, Math.random() > 0.5 ? 'rgba(72, 102, 54, 0.22)' : 'rgba(32, 46, 26, 0.22)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }

    for (var i = 0; i < 2400; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(85, 114, 62, 0.16)' : 'rgba(22, 34, 18, 0.18)';
      ctx.fillRect(Math.random() * s, Math.random() * s, 2, 3);
    }

    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(42, 42);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createParkingLotTexture() {
    var s = 512;
    var c = makeCanvas(s, s);
    var ctx = c.getContext('2d');
    paintAsphaltBase(ctx, s, s);

    ctx.strokeStyle = 'rgba(250, 204, 21, 0.80)';
    ctx.lineWidth = 6;
    ctx.strokeRect(14, 14, s - 28, s - 28);

    ctx.strokeStyle = 'rgba(241, 245, 249, 0.85)';
    ctx.lineWidth = 4;
    var stallW = 54;
    var stallH = 84;
    for (var x = 44; x <= s - 98; x += stallW) {
      ctx.strokeRect(x, 24, stallW, stallH);
      ctx.strokeRect(x, s - 24 - stallH, stallW, stallH);
    }

    ctx.fillStyle = 'rgba(248, 250, 252, 0.12)';
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.font = 'bold 58px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('P', s / 2, s / 2 + 4);

    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  function createArchitecturalFacadeTexture(style, baseHex, mortarHex, rows, cols) {
    var w = 512;
    var h = 1024;
    var c = makeCanvas(w, h);
    var ctx = c.getContext('2d');

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);

    // Subtle concrete/brick masonry texture across entire wall
    if (style === 'brick') {
      for (var by = 0; by < h; by += 14) {
        ctx.fillStyle = mortarHex || 'rgba(226, 232, 240, 0.18)';
        ctx.fillRect(0, by, w, 2);
        var off = (by / 14) % 2 === 0 ? 0 : 16;
        for (var bx = off; bx < w; bx += 32) {
          ctx.fillRect(bx, by, 2, 14);
        }
      }
    } else {
      // Architectural precast concrete / aluminum panel grid
      ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
      for (var py = 0; py < h; py += Math.floor(h / rows)) {
        ctx.fillRect(0, py, w, 5);
      }
      for (var px = 0; px < w; px += Math.floor(w / cols)) {
        ctx.fillRect(px, 0, 3, h);
      }
    }

    var padX = 24;
    var padY = 24;
    var cellW = (w - padX * 2) / cols;
    var cellH = (h - padY * 2) / rows;

    for (var r = 0; r < rows; r++) {
      // Floor slab spandrel band
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.fillRect(0, padY + r * cellH - 4, w, 8);

      for (var col = 0; col < cols; col++) {
        var wx = padX + col * cellW + 8;
        var wy = padY + r * cellH + 10;
        var ww = cellW - 16;
        var wh = cellH - 22;

        // Window frame / recessed shadow sill
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(wx - 4, wy + wh + 2, ww + 8, 5); // stone window sill

        // Realistic interior blinds + sky glass reflection
        var g = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
        var lit = Math.random() > 0.45;
        if (lit) {
          g.addColorStop(0, '#1e293b');
          g.addColorStop(0.5, '#334155');
          g.addColorStop(1, '#475569');
        } else {
          g.addColorStop(0, '#090d16');
          g.addColorStop(0.6, '#1e293b');
          g.addColorStop(1, '#334155');
        }
        ctx.fillStyle = g;
        ctx.fillRect(wx, wy, ww, wh);

        // Subtle warm interior light behind some residential windows
        if (Math.random() > 0.65) {
          ctx.fillStyle = 'rgba(253, 224, 71, 0.18)';
          ctx.fillRect(wx + 4, wy + wh * 0.4, ww - 8, wh * 0.55);
        }

        // Glass mullion & subtle reflection
        ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + ww * 0.55, wy);
        ctx.lineTo(wx, wy + wh * 0.48);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#1e293b';
        ctx.fillRect(wx + ww * 0.48, wy, 4, wh);
      }
    }

    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    return tex;
  }

  function createRoofShingleTexture(baseHex) {
    var s = 256;
    var c = makeCanvas(s, s);
    var ctx = c.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);
    for (var y = 0; y < s; y += 16) {
      ctx.fillStyle = 'rgba(0,0,0,0.24)';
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

  function createCarbonTexture() {
    var s = 64;
    var c = makeCanvas(s, s);
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#14161a';
    ctx.fillRect(0, 0, s, s);
    for (var y = 0; y < s; y += 4) {
      for (var x = 0; x < s; x += 4) {
        ctx.fillStyle = ((x + y) / 4) % 2 === 0 ? '#272b33' : '#101215';
        ctx.fillRect(x, y, 4, 4);
      }
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(14, 18);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createTireTreadTexture() {
    var s = 128;
    var c = makeCanvas(s, s);
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#17191d';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#090a0c';
    ctx.fillRect(s * 0.25, 0, 7, s);
    ctx.fillRect(s * 0.5 - 3, 0, 6, s);
    ctx.fillRect(s * 0.75 - 7, 0, 7, s);
    ctx.strokeStyle = '#090a0c';
    ctx.lineWidth = 5;
    for (var y = -16; y < s + 16; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(s * 0.45, y + 10);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(s, y);
      ctx.lineTo(s * 0.55, y + 10);
      ctx.stroke();
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 4);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createContactShadowTexture() {
    var s = 128;
    var c = makeCanvas(s, s);
    var ctx = c.getContext('2d');
    var g = ctx.createRadialGradient(s / 2, s / 2, 12, s / 2, s / 2, s / 2 - 4);
    g.addColorStop(0, 'rgba(2, 6, 23, 0.74)');
    g.addColorStop(0.55, 'rgba(2, 6, 23, 0.42)');
    g.addColorStop(1, 'rgba(2, 6, 23, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    return new THREE.CanvasTexture(c);
  }

  function createBarrierTexture() {
    var w = 128;
    var h = 64;
    var c = makeCanvas(w, h);
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 6, w, 20);
    ctx.fillStyle = '#dc2626';
    for (var x = -32; x < w + 32; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 6);
      ctx.lineTo(x + 14, 6);
      ctx.lineTo(x + 26, 26);
      ctx.lineTo(x + 12, 26);
      ctx.closePath();
      ctx.fill();
    }
    var tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createSignTexture(kind) {
    var s = 128;
    var c = makeCanvas(s, s);
    var ctx = c.getContext('2d');
    ctx.clearRect(0, 0, s, s);
    if (kind === 'stop') {
      ctx.fillStyle = '#b91c1c';
      ctx.beginPath();
      for (var i = 0; i < 8; i++) {
        var a = (i * Math.PI) / 4 + Math.PI / 8;
        var rx = s / 2 + Math.cos(a) * 56;
        var ry = s / 2 + Math.sin(a) * 56;
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('STOP', s / 2, s / 2 + 2);
    } else if (kind === 'speed') {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(s / 2, s / 2, 54, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 10;
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 46px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('60', s / 2, s / 2 + 3);
    } else {
      ctx.fillStyle = '#0369a1';
      ctx.beginPath();
      ctx.arc(s / 2, s / 2, 54, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 54px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('↑', s / 2, s / 2 + 3);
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
    createArchitecturalFacadeTexture: createArchitecturalFacadeTexture,
    createRoofShingleTexture: createRoofShingleTexture,
    createCarbonTexture: createCarbonTexture,
    createTireTreadTexture: createTireTreadTexture,
    createContactShadowTexture: createContactShadowTexture,
    createBarrierTexture: createBarrierTexture,
    createSignTexture: createSignTexture
  };
})(window);
