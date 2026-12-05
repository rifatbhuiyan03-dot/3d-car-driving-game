/**
 * Procedural Canvas Texture Factory
 * Generates lightweight, sharp textures for roads, buildings, parking bays, signs, and grass.
 */
(function (global) {
  'use strict';

  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function createRoadTexture(isHorizontal, isRingRoad) {
    var w = 256;
    var h = 256;
    var c = makeCanvas(w, h);
    var ctx = c.getContext('2d');

    // Asphalt base
    ctx.fillStyle = '#2d333b';
    ctx.fillRect(0, 0, w, h);

    // Subtle asphalt grain
    for (var i = 0; i < 900; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }

    // Edge lines
    ctx.fillStyle = '#e2e8f0';
    if (isHorizontal) {
      ctx.fillRect(0, 10, w, 6);
      ctx.fillRect(0, h - 16, w, 6);
      // Dashed yellow/white center line
      ctx.fillStyle = isRingRoad ? '#facc15' : '#f8fafc';
      for (var x = 12; x < w; x += 64) {
        ctx.fillRect(x, h / 2 - 4, 34, 8);
      }
    } else {
      ctx.fillRect(10, 0, 6, h);
      ctx.fillRect(w - 16, 0, 6, h);
      ctx.fillStyle = isRingRoad ? '#facc15' : '#f8fafc';
      for (var y = 12; y < h; y += 64) {
        ctx.fillRect(w / 2 - 4, y, 8, 34);
      }
    }

    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  }

  function createIntersectionTexture() {
    var s = 256;
    var c = makeCanvas(s, s);
    var ctx = c.getContext('2d');

    ctx.fillStyle = '#2d333b';
    ctx.fillRect(0, 0, s, s);

    for (var i = 0; i < 650; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.07)';
      ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
    }

    // Crosswalk stripes on 4 edges
    ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
    for (var p = 24; p < s - 24; p += 26) {
      ctx.fillRect(p, 8, 14, 24);
      ctx.fillRect(p, s - 32, 14, 24);
      ctx.fillRect(8, p, 24, 14);
      ctx.fillRect(s - 32, p, 24, 14);
    }

    var tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
  }

  function createGrassTexture() {
    var s = 256;
    var c = makeCanvas(s, s);
    var ctx = c.getContext('2d');

    ctx.fillStyle = '#3c8d40';
    ctx.fillRect(0, 0, s, s);

    for (var i = 0; i < 1200; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(92, 178, 96, 0.22)' : 'rgba(34, 94, 38, 0.22)';
      ctx.fillRect(Math.random() * s, Math.random() * s, 4, 4);
    }

    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(36, 36);
    return tex;
  }

  function createParkingLotTexture() {
    var s = 512;
    var c = makeCanvas(s, s);
    var ctx = c.getContext('2d');

    ctx.fillStyle = '#333b46';
    ctx.fillRect(0, 0, s, s);

    for (var i = 0; i < 1400; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
    }

    // Outer border
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 6;
    ctx.strokeRect(14, 14, s - 28, s - 28);

    // Painted parking stalls along North & South edges of the lot
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    var stallW = 54;
    var stallH = 84;
    for (var x = 44; x <= s - 98; x += stallW) {
      // Top row
      ctx.strokeRect(x, 24, stallW, stallH);
      // Bottom row
      ctx.strokeRect(x, s - 24 - stallH, stallW, stallH);
    }

    // Center "P" emblem
    ctx.fillStyle = 'rgba(248, 250, 252, 0.16)';
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('P', s / 2, s / 2 + 4);

    var tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
  }

  function createBuildingFacadeTexture(baseHex, windowHex, rows, cols) {
    var w = 256;
    var h = 512;
    var c = makeCanvas(w, h);
    var ctx = c.getContext('2d');

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);

    // Subtle horizontal floor bands
    var padX = 16;
    var padY = 18;
    var cellW = (w - padX * 2) / cols;
    var cellH = (h - padY * 2) / rows;

    for (var r = 0; r < rows; r++) {
      for (var col = 0; col < cols; col++) {
        var wx = padX + col * cellW + 5;
        var wy = padY + r * cellH + 5;
        var ww = cellW - 10;
        var wh = cellH - 12;

        // Randomly lit or reflective windows
        var lit = Math.random() > 0.28;
        ctx.fillStyle = lit ? windowHex : '#1e293b';
        ctx.fillRect(wx, wy, ww, wh);

        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(wx, wy, ww, 3);
      }
    }

    var tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
  }

  function createBarrierTexture() {
    var w = 128;
    var h = 64;
    var c = makeCanvas(w, h);
    var ctx = c.getContext('2d');

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ef4444';
    for (var x = -64; x < w + 64; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 16, 0);
      ctx.lineTo(x + 48, h);
      ctx.lineTo(x + 32, h);
      ctx.closePath();
      ctx.fill();
    }

    var tex = new THREE.CanvasTexture(c);
    return tex;
  }

  function createSignTexture(kind) {
    var s = 128;
    var c = makeCanvas(s, s);
    var ctx = c.getContext('2d');

    ctx.clearRect(0, 0, s, s);
    if (kind === 'stop') {
      ctx.fillStyle = '#dc2626';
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
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('STOP', s / 2, s / 2 + 2);
    } else if (kind === 'speed') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(s / 2, s / 2, 54, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 11;
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 46px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('60', s / 2, s / 2 + 3);
    } else {
      ctx.fillStyle = '#0284c7';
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

    return new THREE.CanvasTexture(c);
  }

  global.TextureFactory = {
    createRoadTexture: createRoadTexture,
    createIntersectionTexture: createIntersectionTexture,
    createGrassTexture: createGrassTexture,
    createParkingLotTexture: createParkingLotTexture,
    createBuildingFacadeTexture: createBuildingFacadeTexture,
    createBarrierTexture: createBarrierTexture,
    createSignTexture: createSignTexture
  };
})(window);
