import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const { sin, cos, PI, pow, abs } = Math,
  tau = 2 * PI;
const v = (...xyz) => new T.Vector3(...xyz);
const signed = (x, n) => Math.sign(x) * pow(abs(x), n);
const material = (color, roughness = 0.5, metalness = 0, options = {}) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, ...options });

function studio(scene, renderer) {
  // Analytic softboxes give the dark shell long, curved specular highlights.
  const w = 256,
    h = 128,
    pixels = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const a = ((x + 0.5) / w - 0.5) * tau,
        b = ((y + 0.5) / h - 0.5) * PI;
      const u = cos(a) * cos(b),
        n = sin(b),
        z = sin(a) * cos(b);
      const top = n > 0.78 && z < 0.35 ? 3 : 0;
      const key =
        abs(u + 0.55) < 0.22 && n > 0.19 && n < 0.82 && z > 0.25 ? 7 : 0;
      const strip = u > 0.6 && z < 0.2 && z > -0.36 && n > -0.1 ? 6 : 0;
      const floor = Math.max(0, -n) * 0.36;
      const at = (y * w + x) * 4,
        s = 0.13 + key + top + strip;
      pixels.set(
        [s + floor, s + floor * 0.72, s + strip * 0.28 + floor * 0.28, 1],
        at,
      );
    }
  const sky = new T.DataTexture(pixels, w, h, T.RGBAFormat, T.FloatType);
  sky.mapping = T.EquirectangularReflectionMapping;
  sky.needsUpdate = true;
  const gen = new T.PMREMGenerator(renderer),
    env = gen.fromEquirectangular(sky);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.58;
  gen.dispose();
  sky.dispose();
  const sun = new T.DirectionalLight(0xfff6ea, 1.52);
  sun.position.set(-4, 8, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -5,
    right: 5,
    top: 7,
    bottom: -4,
    near: 0.1,
    far: 20,
  });
  sun.shadow.normalBias = 0.018;
  sun.shadow.bias = -0.00035;
  sun.shadow.radius = 3;
  scene.add(sun);
  const rim = new T.DirectionalLight(0xffe2ae, 2.5);
  rim.position.set(3, 5, -4);
  scene.add(rim, new T.HemisphereLight(0xfff9ff, 0xffdea4, 0.64));
  return env;
}
function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function mesh(parent, geometry, mat, x = 0, y = 0, z = 0) {
  const obj = new T.Mesh(geometry, mat);
  obj.position.set(x, y, z);
  obj.castShadow = obj.receiveShadow = true;
  parent.add(obj);
  return obj;
}
function box(g, m, x, y, z, w, h, d, r = 0.05, segments = 3) {
  return mesh(g, new RoundedBoxGeometry(w, h, d, segments, r), m, x, y, z);
}
const globe = new T.SphereGeometry(1, 32, 20);
function orb(g, m, x, y, z, rx, ry = rx, rz = rx) {
  const o = mesh(g, globe, m, x, y, z);
  o.scale.set(rx, ry, rz);
  return o;
}
function stroke(g, m, pts, r, round = true) {
  const path = new T.CatmullRomCurve3(pts.map((p) => v(...p)));
  const line = mesh(
    g,
    new T.TubeGeometry(path, Math.max(6, pts.length * 5), r, 12, false),
    m,
  );
  if (round) {
    orb(g, m, ...pts[0], r);
    orb(g, m, ...pts[pts.length - 1], r);
  }
  return line;
}
function relief(g, m, pts, thickness = 0.08, bevel = 0.025) {
  const path = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y)));
  path.closePath();
  return mesh(
    g,
    new T.ExtrudeGeometry(path, {
      depth: thickness,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 4,
    }),
    m,
  );
}
function disc(g, m, r, z, d) {
  const o = mesh(g, new T.CylinderGeometry(r, r, d, 64), m, 0, 0, z);
  o.rotation.x = PI / 2;
  return o;
}
function badgeStar(g, m, r) {
  const points = Array.from({ length: 10 }, (_, i) => {
    const a = PI / 2 + (tau * i) / 10,
      s = i % 2 ? r * 0.51 : r;
    return [s * cos(a), s * sin(a)];
  });
  return relief(g, m, points, 0.04, 0.023);
}
// A convex, lightly squared visor. UVs stay attached to the surface during turns.
const surface = (x, y) =>
  1.65 - 0.25 * ((abs(x) / 1.99) ** 2.25 + (abs(y) / 1.81) ** 2.25);
function visor() {
  const positions = [],
    uvs = [],
    idx = [],
    N = 112,
    R = 24;
  for (let j = 0; j <= R; j++)
    for (let i = 0; i < N; i++) {
      const a = (tau * i) / N,
        q = j / R,
        x = q * 1.99 * signed(cos(a), 0.89),
        y = q * 1.81 * signed(sin(a), 0.89);
      positions.push(x, y, surface(x, y));
      uvs.push(0.5 + x / 4, 0.5 + y / 3.66);
      if (j) {
        const b = (j - 1) * N + i,
          c = (j - 1) * N + ((i + 1) % N);
        idx.push(b, b + N, c + N, b, c + N, c);
      }
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
function ovalRing(parent, mat, xr, yr, z, r) {
  const points = Array.from({ length: 96 }, (_, i) =>
    v(
      xr * signed(cos((tau * i) / 96), 0.89),
      yr * signed(sin((tau * i) / 96), 0.89),
      z,
    ),
  );
  return mesh(
    parent,
    new T.TubeGeometry(new T.CatmullRomCurve3(points, true), 144, r, 12, true),
    mat,
  );
}
function shade(parent, x, y, z, rx, rz, alpha) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d"),
    gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "rgba(52,20,0,1)");
  gradient.addColorStop(0.55, "rgba(52,20,0,.63)");
  gradient.addColorStop(1, "rgba(52,20,0,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const o = mesh(
    parent,
    new T.PlaneGeometry(rx * 2, rz * 2),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(c),
      transparent: true,
      opacity: alpha,
      depthWrite: false,
    }),
    x,
    y,
    z,
  );
  o.rotation.x = -PI / 2;
  o.castShadow = o.receiveShadow = false;
}
function makeModel(scene, paint) {
  const shell = material(0x15161c, 0.38),
    ink = material(0x090a0e, 0.52),
    eyes = material(0x060408, 0.23),
    graphite = material(0x343138, 0.43),
    glass = material(0xfff9f4, 0.62, 0, {
      map: paint,
      envMapIntensity: 0.27,
      emissive: 0xffffff,
      emissiveMap: paint,
      emissiveIntensity: 0.095,
    }),
    cream = material(0xfff1ce, 0.51),
    edge = material(0xcfc3ab, 0.47, 0.16),
    gold = material(0xffb614, 0.37, 0.1),
    rose = material(0xff346d, 0.37),
    sky = material(0x2778fb, 0.35),
    warm = material(0xff8c66, 0.4),
    glint = new T.MeshBasicMaterial({ color: 0xffffff });
  const body = group(scene, 0.5, 0, -0.37);
  box(body, shell, 0, 1.03, 0, 4.4, 2.15, 2.4, 0.86, 7);
  shade(scene, 0.28, 0.002, 0.58, 4.05, 2.75, 0.35);
  shade(scene, 0.52, 0.008, -0.21, 2.82, 1.85, 0.68);
  shade(scene, -0.75, 0.012, 1.46, 2.84, 1.91, 0.5);
  const head = group(body, 0, 3.04, 0);
  box(head, shell, 0, 0, 0, 4.94, 4.24, 2.8, 1.35, 14);
  // Deep black gasket behind the painted face, then a fine rolled edge.
  const gasket = mesh(head, visor(), ink);
  gasket.scale.set(1.08, 1.1, 1);
  gasket.position.z = -0.06;
  ovalRing(head, shell, 2.025, 1.84, 1.315, 0.128);
  ovalRing(head, ink, 1.985, 1.807, 1.395, 0.045);
  mesh(head, visor(), glass);
  const antenna = group(head, -0.03, 2.05, -0.03);
  stroke(
    antenna,
    ink,
    [
      [0, 0, 0],
      [0.025, 0.25, 0],
      [0.15, 0.51, 0.01],
      [0.34, 0.64, 0],
    ],
    0.133,
  );
  for (const side of [-1, 1]) {
    const ear = group(head, side * 2.405, 0.05, 0);
    box(ear, ink, side * 0.19, 0, 0, 0.56, 0.32, 0.46, 0.115, 5);
    box(ear, graphite, side * 0.03, 0, 0, 0.18, 0.54, 0.67, 0.085);
  }
  const dots = [-1, 1].map((side) => {
    const eye = group(head);
    orb(eye, eyes, 0, 0, 0, 0.154, 0.165, 0.094);
    orb(eye, glint, -0.038, 0.057, 0.085, 0.022);
    return { eye, side };
  });
  const mouth = group(head);
  box(mouth, ink, 0, 0, 0, 0.76, 0.132, 0.118, 0.066, 6);
  const deck = group(scene, -0.69, 0.145, 1.29);
  deck.rotation.y = -0.56;
  box(deck, edge, 0, 0, 0, 3.86, 0.23, 2.28, 0.104);
  box(deck, cream, 0, 0.073, 0, 3.84, 0.18, 2.26, 0.084);
  box(deck, graphite, 0, 0.156, 0.21, 3.49, 0.043, 1.36, 0.021);
  const keycap = new RoundedBoxGeometry(0.255, 0.098, 0.24, 2, 0.037);
  const keys = new T.InstancedMesh(keycap, material(0xffffff, 0.52), 48);
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 12; i++) {
      keys.setMatrixAt(
        12 * j + i,
        new T.Matrix4().makeTranslation(
          (i - 5.5) * 0.282,
          0.215,
          0.66 - j * 0.297,
        ),
      );
      keys.setColorAt(12 * j + i, j === 0 && i === 11 ? gold.color : ink.color);
    }
  keys.castShadow = keys.receiveShadow = true;
  deck.add(keys);
  box(deck, edge, 0, 0.159, -0.72, 1.36, 0.012, 0.56, 0.006);
  box(deck, cream, 0, 0.164, -0.72, 1.31, 0.012, 0.51, 0.006);
  for (let i = 0; i < 2; i++)
    box(deck, ink, 1.929, 0.01, 0.42 - i * 0.38, 0.016, 0.066, 0.242, 0.008);
  orb(deck, rose, 1.94, 0.01, -0.69, 0.032);
  const hinge = group(deck, 0, 0.095, 1.02);
  hinge.rotation.x = 0.235;
  box(hinge, graphite, 0, 1.226, -0.015, 3.91, 2.52, 0.17, 0.084, 5);
  box(hinge, cream, 0, 1.227, 0.041, 3.86, 2.475, 0.186, 0.092, 6);
  const coin = group(hinge, 0.02, 1.245, 0.154);
  disc(coin, ink, 0.754, 0.013, 0.044);
  disc(coin, gold, 0.697, 0.052, 0.054);
  mesh(coin, new T.TorusGeometry(0.676, 0.022, 10, 64), gold, 0, 0, 0.08);
  const symbol = group(coin, 0, 0, 0.089);
  relief(
    symbol,
    ink,
    [
      [-0.3, 0.36],
      [0.309, 0.36],
      [0.309, 0.227],
      [-0.119, -0.225],
      [0.315, -0.225],
      [0.315, -0.36],
      [-0.31, -0.36],
      [-0.31, -0.223],
      [0.123, 0.225],
      [-0.3, 0.225],
    ],
    0.033,
    0.011,
  );
  for (const side of [-1, 1])
    box(symbol, ink, 0, 0.416 * side, 0.016, 0.156, 0.17, 0.052, 0.019);
  const star = group(hinge, -1.33, 1.94, 0.144);
  star.rotation.z = 0.21;
  badgeStar(star, ink, 0.327);
  badgeStar(star, rose, 0.234).position.z = 0.04;
  const branch = group(hinge, 1.348, 0.615, 0.158);
  branch.rotation.z = -0.19;
  stroke(
    branch,
    ink,
    [
      [-0.22, -0.28, 0],
      [-0.22, 0.215, 0],
    ],
    0.043,
  );
  stroke(
    branch,
    ink,
    [
      [-0.22, -0.205, 0],
      [-0.12, -0.034, 0],
      [0.165, 0.096, 0],
      [0.204, 0.311, 0],
    ],
    0.042,
  );
  for (const [x, y] of [
    [-0.22, -0.28],
    [-0.22, 0.215],
    [0.204, 0.311],
  ]) {
    const dot = group(branch, x, y, 0);
    disc(dot, ink, 0.119, 0.03, 0.066);
    disc(dot, warm, 0.071, 0.068, 0.023);
  }
  // Rounded sleeves reaching from behind the screen to the keyboard.
  stroke(
    body,
    shell,
    [
      [2.02, 1.37, 0.22],
      [2.13, 0.999, 1.13],
      [1.66, 0.95, 1.905],
      [0.538, 0.69, 2.132],
    ],
    0.332,
  );
  orb(body, ink, 0.485, 0.668, 2.161, 0.428, 0.29, 0.372);
  stroke(
    body,
    shell,
    [
      [-2.05, 1.44, 0.25],
      [-2.28, 1.05, 1.03],
      [-1.94, 0.63, 1.7],
    ],
    0.29,
  );
  const charms = [];
  function charm(x, y, z, rotZ, rotY) {
    const g = group(scene, x, y, z);
    g.rotation.set(-0.1, rotY, rotZ);
    charms.push({ g, x, y, rotZ, rotY });
    return g;
  }
  const bolt = charm(3.98, 4.58, 0.02, -0.12, -0.48);
  const lightning = [
    [-0.13, 0.88],
    [0.51, 0.92],
    [0.087, 0.22],
    [0.615, 0.27],
    [-0.43, -1.04],
    [-0.146, -0.12],
    [-0.588, -0.19],
  ];
  relief(bolt, ink, lightning, 0.151, 0.09);
  const boltFace = relief(
    bolt,
    material(0xffd634, 0.37),
    lightning,
    0.024,
    0.014,
  );
  boltFace.position.z = 0.245;
  const tag = charm(-3.18, 4.23, -0.17, 0.11, 0.25);
  for (const s of [-1, 1])
    stroke(
      tag,
      ink,
      [
        [0.58 * s, 0.366, 0],
        [0.985 * s, 0.0, 0],
        [0.58 * s, -0.366, 0],
      ],
      0.096,
    );
  stroke(
    tag,
    ink,
    [
      [0.25, 0.54, 0],
      [-0.25, -0.54, 0],
    ],
    0.101,
  );
  for (const [x, y, size] of [
    [-2.14, 5.27, 0.27],
    [-3.99, 3.05, 0.205],
    [4.045, 2.28, 0.23],
  ]) {
    const g = charm(x, y, 0.04, 0.23, -0.25);
    for (let i = 0; i < 3; i++) {
      const bar = box(
        g,
        rose,
        0,
        0,
        0,
        size * 2.2,
        size * 0.43,
        size * 0.48,
        size * 0.205,
      );
      bar.rotation.z = (i * PI) / 3;
    }
  }
  const spring = charm(3.73, 1.19, 0.28, -0.55, -0.2);
  stroke(
    spring,
    sky,
    Array.from({ length: 48 }, (_, i) => {
      const t = i / 47,
        a = t * tau * 2.44;
      return [-0.65 + t * 1.29, 0.34 * sin(a), 0.28 * cos(a)];
    }),
    0.084,
  );
  return function pose(x, y, lookX, lookY, blink) {
    head.rotation.set(
      -0.077 - y * 0.165,
      -0.112 + x * 0.372,
      -0.043 - x * 0.046,
    );
    antenna.rotation.z = -x * 0.16;
    for (const { eye, side } of dots) {
      const px = side * 1.275 + lookX * 0.185,
        py = 0.135 + lookY * 0.135;
      eye.position.set(px, py, surface(px, py) + 0.031);
      eye.scale.y = 1 - blink * 0.88;
      eye.rotation.y = side * 0.15;
    }
    mouth.position.set(lookX * 0.082, -0.247 + lookY * 0.036, 1.684);
    for (const { g, x: cx, y: cy, rotZ, rotY } of charms) {
      g.position.x = cx + x * 0.077;
      g.position.y = cy + y * 0.067;
      g.rotation.y = rotY + x * 0.27;
      g.rotation.z = rotZ - y * 0.091;
    }
  };
}

export async function mount(host) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-5.07, 5.07, 3.38, -3.38, 0.1, 65);
  camera.position.set(0, 7.615, 22);
  camera.lookAt(0, 2.825, 0.66);
  const paint = await new T.TextureLoader().loadAsync(
    new URL("./crayon.webp", import.meta.url).href,
  );
  paint.colorSpace = T.SRGBColorSpace;
  paint.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const env = studio(scene, renderer),
    pose = makeModel(scene, paint);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let px = 0,
    py = 0,
    x = 0,
    y = 0,
    gx = 0,
    gy = 0,
    blinkAt = 0,
    blinkTimer = 0,
    raf = 0,
    then = 0,
    visible = true,
    lost = false;
  const schedule = () => {
    if (!raf && visible && !lost && !document.hidden)
      raf = requestAnimationFrame(draw);
  };
  function draw(now) {
    raf = 0;
    if (!visible || document.hidden || lost) return;
    const dt = Math.min(60, now - then || 16);
    then = now;
    const ease = (a, b, delay) =>
      abs(a - b) < 0.0008 ? b : b + (a - b) * Math.exp(-dt / delay);
    gx = ease(gx, px, 53);
    gy = ease(gy, py, 53);
    x = ease(x, px, 144);
    y = ease(y, py, 144);
    const time = now - blinkAt;
    const blink = blinkAt && time < 174 ? sin((PI * time) / 174) ** 2 : 0;
    pose(x, y, gx, gy, blink);
    renderer.render(scene, camera);
    if (x !== px || y !== py || gx !== px || gy !== py || blink) schedule();
  }
  function size() {
    const width = Math.min(
      1536,
      Math.max(
        2,
        Math.round(host.clientWidth * Math.min(devicePixelRatio, 2.25)),
      ),
    );
    renderer.setSize(width, Math.round((width * 2) / 3), false);
    schedule();
  }
  function reset() {
    px = py = 0;
    schedule();
  }
  function point(e) {
    if (
      !visible ||
      motion.matches ||
      e.isPrimary === false ||
      (e.pointerType === "touch" && !host.contains(e.target))
    )
      return;
    const r = host.getBoundingClientRect();
    px = Math.tanh((e.clientX - r.left - r.width * 0.54) / (r.width * 0.41));
    py = Math.tanh((r.top + r.height * 0.42 - e.clientY) / (r.height * 0.48));
    schedule();
  }
  function blinkLater() {
    clearTimeout(blinkTimer);
    if (!motion.matches && visible && !document.hidden && !lost)
      blinkTimer = setTimeout(
        () => {
          blinkAt = performance.now();
          schedule();
          blinkLater();
        },
        3800 + Math.random() * 4400,
      );
  }
  function state() {
    reset();
    blinkAt = 0;
    blinkLater();
  }
  const hero = host.closest(".hero"),
    cleanup = new AbortController();
  const listen = (el, event, fn) =>
    el.addEventListener(event, fn, { passive: true, signal: cleanup.signal });
  size();
  pose(0, 0, 0, 0, 0);
  renderer.render(scene, camera);
  if (renderer.getContext().isContextLost()) {
    renderer.dispose();
    return;
  }
  host.append(canvas);
  host.classList.add("glReady");
  listen(hero, "pointermove", point);
  listen(host, "pointerdown", point);
  listen(hero, "pointerleave", reset);
  listen(hero, "pointercancel", reset);
  listen(hero, "pointerup", (e) => {
    if (e.pointerType !== "mouse") reset();
  });
  listen(window, "blur", reset);
  listen(document, "visibilitychange", state);
  listen(motion, "change", state);
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    state();
  });
  const ro = new ResizeObserver(size);
  io.observe(host);
  ro.observe(host);
  listen(canvas, "webglcontextlost", () => {
    lost = true;
    host.classList.remove("glReady");
    clearTimeout(blinkTimer);
  });
  listen(canvas, "webglcontextrestored", () => {
    lost = false;
    state();
    host.classList.add("glReady");
  });
  listen(window, "pagehide", (e) => {
    if (e.persisted) return;
    cleanup.abort();
    io.disconnect();
    ro.disconnect();
    clearTimeout(blinkTimer);
    cancelAnimationFrame(raf);
    scene.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      o.material.map?.dispose();
      o.material.dispose();
    });
    env.dispose();
    renderer.dispose();
  });
}
