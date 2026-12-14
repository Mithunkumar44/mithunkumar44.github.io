(function () {
  'use strict';

  var canvas = document.getElementById('scene');
  if (!canvas) return;

  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function hasWebGL() {
    try {
      var c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
    } catch (e) { return false; }
  }
  if (!hasWebGL()) { root.classList.add('no-3d'); return; }

  // three.js loads after the page is usable so it never blocks first paint
  var THREE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
  function load() {
    var s = document.createElement('script');
    s.src = THREE_URL;
    s.async = true;
    s.onload = init;
    s.onerror = function () { root.classList.add('no-3d'); };
    document.head.appendChild(s);
  }
  if ('requestIdleCallback' in window) requestIdleCallback(load, { timeout: 1200 });
  else setTimeout(load, 250);

  function init() {
    var T = window.THREE;
    if (!T) { root.classList.add('no-3d'); return; }

    var N = document.querySelectorAll('.panel').length;
    var SEC = 26;                         // world units between sections
    var LEN = (N - 1) * SEC;
    var CAM_START = 8;
    var small = window.innerWidth < 900;

    var renderer = new T.WebGLRenderer({ canvas: canvas, antialias: !small, alpha: true, powerPreference: 'high-performance' });
    renderer.setClearColor(0x000000, 0);
    renderer.outputEncoding = T.sRGBEncoding;

    var scene = new T.Scene();
    var camera = new T.PerspectiveCamera(62, 1, 0.1, 400);
    camera.position.set(0, 0, CAM_START);

    scene.add(new T.AmbientLight(0xffc9cf, 0.5));
    var lamp = new T.PointLight(0xff2a40, 2.2, 46);
    scene.add(lamp);

    function rand(a, b) { return a + Math.random() * (b - a); }

    function dotTexture(inner, outer, size) {
      var c = document.createElement('canvas');
      c.width = c.height = size;
      var x = c.getContext('2d');
      var g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      g.addColorStop(0, inner);
      g.addColorStop(0.35, outer);
      g.addColorStop(1, 'rgba(255,40,60,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, size, size);
      return new T.CanvasTexture(c);
    }

    /* embers floating in the tunnel */
    function makeEmbers(count, color, size) {
      var pos = new Float32Array(count * 3);
      var speed = new Float32Array(count);
      for (var i = 0; i < count; i++) {
        pos[i * 3] = rand(-20, 20);
        pos[i * 3 + 1] = rand(-11, 11);
        pos[i * 3 + 2] = CAM_START + 6 - Math.random() * (LEN + 60);
        speed[i] = rand(0.08, 0.5);
      }
      var geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(pos, 3));
      var mat = new T.PointsMaterial({
        size: size, map: dotTexture('rgba(255,255,255,1)', 'rgba(255,80,70,0.9)', 64),
        color: color, transparent: true, depthWrite: false, blending: T.AdditiveBlending
      });
      var pts = new T.Points(geo, mat);
      pts.frustumCulled = false;
      scene.add(pts);
      return { geo: geo, pos: pos, speed: speed, n: count };
    }
    var embers = [
      makeEmbers(small ? 220 : 520, 0xff3a3a, 0.34),
      makeEmbers(small ? 80 : 180, 0xffa14a, 0.28)
    ];

    /* soft red light orbs */
    var orbTex = dotTexture('rgba(255,70,80,0.55)', 'rgba(200,20,40,0.22)', 128);
    var orbs = [];
    var orbSpots = [
      [3.5, 0.5, -8, 26], [-9, 2, -SEC * 0.5, 22], [9, -3, -SEC * 1.2, 24],
      [-6, -2, -SEC * 2.0, 24], [8, 3, -SEC * 2.8, 26], [-8, 1, -SEC * 3.6, 22],
      [5, -2, -SEC * 4.4, 26], [0, 0, -SEC * 5.0 - 6, 30]
    ];
    orbSpots.forEach(function (o) {
      if (o[2] < -LEN - 40) return;
      var sp = new T.Sprite(new T.SpriteMaterial({ map: orbTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.9 }));
      sp.position.set(o[0], o[1], o[2]);
      sp.scale.set(o[3], o[3], 1);
      scene.add(sp);
      orbs.push(sp);
    });

    /* glowing gates the camera passes through between sections */
    var gates = [];
    for (var g = 0; g < N - 1; g++) {
      var grp = new T.Group();
      grp.position.set(0, 0, CAM_START - SEC * (g + 0.5));
      grp.add(new T.Mesh(new T.TorusGeometry(8.5, 0.045, 8, 120), new T.MeshBasicMaterial({ color: 0xff4d5e })));
      grp.add(new T.Mesh(new T.TorusGeometry(8.5, 0.35, 8, 120), new T.MeshBasicMaterial({ color: 0xe0192f, transparent: true, opacity: 0.14, blending: T.AdditiveBlending, depthWrite: false })));
      var inner = new T.Mesh(new T.TorusGeometry(6.2, 0.025, 8, 120), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }));
      inner.rotation.x = 0.35;
      grp.add(inner);
      // small markers around the ring
      for (var m = 0; m < 16; m++) {
        var a = (m / 16) * Math.PI * 2;
        var mk = new T.Mesh(new T.BoxGeometry(0.12, 0.5, 0.12), new T.MeshBasicMaterial({ color: 0xff4d5e }));
        mk.position.set(Math.cos(a) * 8.5, Math.sin(a) * 8.5, 0);
        mk.rotation.z = a;
        grp.add(mk);
      }
      scene.add(grp);
      gates.push(grp);
    }

    /* floating shapes around the path */
    var shapes = [];
    var shapeCount = small ? 8 : 22;
    var geos = [
      new T.IcosahedronGeometry(0.9, 0), new T.OctahedronGeometry(0.8, 0),
      new T.BoxGeometry(1, 1, 1), new T.TorusGeometry(0.7, 0.18, 10, 28),
      new T.TetrahedronGeometry(0.9, 0)
    ];
    for (var i = 0; i < shapeCount; i++) {
      var geo = geos[i % geos.length];
      var solid = i % 3 === 0;
      var mat = solid
        ? new T.MeshStandardMaterial({ color: 0x2a0d12, roughness: 0.3, metalness: 0.7, emissive: 0xe0192f, emissiveIntensity: 0.45 })
        : new T.MeshBasicMaterial({ color: i % 2 ? 0xff4d5e : 0xffffff, wireframe: true, transparent: true, opacity: 0.7 });
      var mesh = new T.Mesh(geo, mat);
      var side = i % 2 ? 1 : -1;
      mesh.position.set(side * rand(5, 13), rand(-6, 6), CAM_START - Math.random() * (LEN + 20));
      var sc = rand(0.6, 1.8);
      mesh.scale.set(sc, sc, sc);
      mesh.userData = { rx: rand(-0.5, 0.5), ry: rand(-0.6, 0.6), base: mesh.position.y, ph: rand(0, 6.28) };
      scene.add(mesh);
      shapes.push(mesh);
    }

    /* state from the scroll controller */
    var st = { s: 0, mx: 0, my: 0 };
    document.addEventListener('fly:update', function (e) {
      st.s = e.detail.s; st.mx = e.detail.mx; st.my = e.detail.my;
      if (reduce) renderFrame(0);
    });

    function resize() {
      var w = window.innerWidth, h = window.innerHeight;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      if (reduce) renderFrame(0);
    }
    var rt;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(resize, 120); });

    var time = 0;
    function renderFrame(dt) {
      time += dt;
      var camZ = CAM_START - st.s * SEC;
      camera.position.set(st.mx * 0.9, -st.my * 0.55, camZ);
      camera.rotation.y = -st.mx * 0.035;
      camera.rotation.x = -st.my * 0.025;
      lamp.position.set(0, 1, camZ - 3);

      if (dt > 0) {
        embers.forEach(function (e) {
          var p = e.pos;
          for (var i = 0; i < e.n; i++) {
            p[i * 3 + 1] += e.speed[i] * dt;
            p[i * 3] += Math.sin(time * 0.4 + i) * 0.002;
            if (p[i * 3 + 1] > 11) p[i * 3 + 1] = -11;
          }
          e.geo.attributes.position.needsUpdate = true;
        });
        shapes.forEach(function (m) {
          var u = m.userData;
          m.rotation.x += u.rx * dt;
          m.rotation.y += u.ry * dt;
          m.position.y = u.base + Math.sin(time * 0.5 + u.ph) * 0.5;
        });
        gates.forEach(function (gr, i) { gr.rotation.z = time * 0.08 * (i % 2 ? 1 : -1); });
      }
      renderer.render(scene, camera);
    }

    resize();
    renderFrame(0);
    root.classList.add('has-3d');
    if (reduce) return;

    var last = performance.now();
    function frame(now) {
      var dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      renderFrame(dt);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
})();
