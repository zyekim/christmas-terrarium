import * as T from "three";
import {OrbitControls} from "three/addons/controls/OrbitControls.js";
import {CanvasRenderer} from "./canvas-renderer.js";
import {toggleMusic} from "../music.js";

const viewport = document.querySelector("#scene");
const status = document.querySelector("#status");
try {
  build();
} catch (error) {
  status.hidden = false;
  status.textContent =
    "3D 장면을 열 수 없어요. WebGL을 지원하는 브라우저에서 열어 주세요.";
  console.error(error);
}

function build() {
  const testCanvas = document.createElement("canvas");
  const context = testCanvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
  });
  const renderer = context
    ? new T.WebGLRenderer({
        canvas: testCanvas,
        context,
        antialias: true,
        alpha: true,
      })
    : new CanvasRenderer();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.27;
  viewport.append(renderer.domElement);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(34, 1, 0.1, 60);
  const target = new T.Vector3();
  const direction = new T.Vector3(0.28, 0.2, 1).normalize();
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.enableDamping = !matchMedia("(prefers-reduced-motion: reduce)")
    .matches;
  controls.minPolarAngle = 0.48;
  controls.maxPolarAngle = 1.65;
  function frame() {
    target.set(0, 1.72, 0);
    controls.target.copy(target);
    const distance = Math.max(8.7, 6.9 / camera.aspect);
    camera.position.copy(target).addScaledVector(direction, distance);
    controls.minDistance = Math.max(4.5, 3.35 / camera.aspect);
    controls.maxDistance = Math.max(19, camera.position.length() + 2);
    controls.update();
  }
  function resize() {
    const {clientWidth: width, clientHeight: height} = viewport;
    camera.aspect = width / Math.max(1, height);
    if (width >= 960)
      camera.setViewOffset(width, height, -width * 0.105, 0, width, height);
    else camera.clearViewOffset();
    renderer.setSize(width, height);
    frame();
  }
  new ResizeObserver(resize).observe(viewport);
  resize();

  scene.add(new T.HemisphereLight(0xe3f6ff, 0x4a452f, 1.47));
  const moon = new T.DirectionalLight(0xc0e5ff, 2.15);
  moon.position.set(-3, 6, 2);
  scene.add(moon);
  const warm = new T.PointLight(0xffa94c, 3.4, 2.2);
  warm.position.set(-0.55, 0.85, 0.7);
  scene.add(warm);

  let seed = 318;
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const material = (color) =>
    new T.MeshStandardMaterial({color, roughness: 0.88});
  const grain = document.createElement("canvas");
  grain.width = grain.height = 128;
  const ctx = grain.getContext("2d");
  const pixels = ctx.createImageData(128, 128);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const value = 95 + random() * 128;
    pixels.data.set([value, value, value, 255], i);
  }
  ctx.putImageData(pixels, 0, 0);
  const bump = new T.CanvasTexture(grain);
  bump.wrapS = bump.wrapT = T.RepeatWrapping;
  bump.repeat.set(3, 3);
  const textured = (color, amount) =>
    new T.MeshStandardMaterial({
      color,
      roughness: 0.96,
      bumpMap: bump,
      bumpScale: amount,
    });
  const snow = textured(0xe6f2eb, 0.035);
  const earth = textured(0x493728, 0.075);
  const wood = textured(0x765036, 0.09);
  const greens = [0x184b39, 0x25604a, 0x34745c, 0x426b52].map(material);
  // Paint the material at two scales: irregular patches and fine surface grain.
  function paintTexture(size, draw) {
    const surface = document.createElement("canvas");
    surface.width = surface.height = size;
    draw(surface.getContext("2d"), size);
    const texture = new T.CanvasTexture(surface);
    texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = Math.min(
      8,
      renderer.capabilities?.getMaxAnisotropy() ?? 1,
    );
    return texture;
  }
  let paintSeed = 69421;
  const speck = () => {
    paintSeed = (Math.imul(paintSeed, 1664525) + 1013904223) >>> 0;
    return paintSeed / 4294967296;
  };
  const feltMap = paintTexture(384, (brush, size) => {
    brush.fillStyle = "#e4ddd2";
    brush.fillRect(0, 0, size, size);
    brush.lineCap = "round";
    for (let i = 0; i < 16000; i++) {
      const x = speck() * size,
        y = speck() * size,
        angle = speck() * Math.PI * 2;
      const length = 1 + speck() * 5;
      brush.strokeStyle = ["#fff8ee55", "#9c918843", "#c5b6a657"][i % 3];
      brush.lineWidth = 0.45 + speck() * 0.75;
      brush.beginPath();
      brush.moveTo(x, y);
      brush.quadraticCurveTo(
        x + Math.cos(angle) * length * 0.5,
        y + Math.sin(angle) * length * 0.7,
        x + Math.cos(angle) * length,
        y + Math.sin(angle) * length,
      );
      brush.stroke();
    }
  });
  function felt(color, bumpScale) {
    return new T.MeshStandardMaterial({
      color,
      map: feltMap,
      bumpMap: feltMap,
      bumpScale,
      roughness: 1,
    });
  }
  const pineMap = paintTexture(512, (brush, size) => {
    brush.fillStyle = "#395c49";
    brush.fillRect(0, 0, size, size);
    for (let i = 0; i < 1000; i++) {
      const x = speck() * size,
        y = speck() * size;
      brush.fillStyle =
        ["#142b23", "#345a44", "#668373", "#849c88"][i % 4] + "59";
      brush.beginPath();
      brush.ellipse(
        x,
        y,
        5 + speck() * 17,
        2 + speck() * 7,
        speck() * 2 - 1,
        0,
        Math.PI * 2,
      );
      brush.fill();
    }
    for (let i = 0; i < 22000; i++) {
      const x = speck() * size,
        y = speck() * size;
      const snowy =
        y > size * (0.77 + 0.1 * Math.sin(x * 0.11)) && speck() > 0.48;
      brush.strokeStyle = snowy
        ? ["#a0b4aa", "#c1d2c6", "#d9e3d8"][i % 3]
        : ["#21392d", "#527b63", "#8f9a79", "#335541"][i % 4];
      brush.globalAlpha = snowy ? 0.69 : 0.65;
      brush.lineWidth = 0.45 + speck() * 1.45;
      brush.beginPath();
      brush.moveTo(x, y);
      brush.lineTo(x + (speck() - 0.5) * 8, y + 1 + speck() * 7);
      brush.stroke();
    }
  });
  pineMap.wrapS = T.RepeatWrapping;
  pineMap.repeat.x = 2;
  const needlesMaterials = [0xcfe6db, 0xbad4d1, 0xd7e4d5, 0xb9cebf].map(
    (color, index) =>
      new T.MeshStandardMaterial({
        color,
        map: pineMap,
        bumpMap: pineMap,
        bumpScale: 0.048,
        roughness: 0.98,
        userData: {fallbackColor: greens[index].color},
      }),
  );
  const groundMap = paintTexture(512, (brush, size) => {
    brush.fillStyle = "#dde5df";
    brush.fillRect(0, 0, size, size);
    for (let i = 0; i < 1600; i++) {
      const x = speck() * size,
        y = speck() * size;
      const worldX = (x / size - 0.5) * 2.66;
      const worldZ = (0.5 - y / size) * 2.66;
      const t = (worldZ - 0.64) / 0.48;
      const pathX = -0.5 + Math.sin(t * 1.46) * 0.74;
      const inPath =
        t > -0.06 &&
        t < 1.08 &&
        Math.abs(worldX - pathX) < 0.095 + Math.max(0, t) * 0.16;
      const exposed = inPath && speck() > 0.33;
      brush.fillStyle = exposed
        ? ["#5b564d", "#867967", "#aa9d8b", "#c0b6a9"][i % 4]
        : "rgba(163,180,178,.23)";
      const width = exposed ? 2 + speck() * 8 : 1 + speck() * 4;
      brush.beginPath();
      brush.ellipse(
        x,
        y,
        width,
        width * (0.32 + speck() * 0.44),
        speck() * Math.PI,
        0,
        Math.PI * 2,
      );
      brush.fill();
    }
    for (let i = 0; i < 28000; i++) {
      brush.fillStyle =
        i % 3 === 0 ? "rgba(255,255,255,.53)" : "rgba(112,134,138,.14)";
      brush.fillRect(
        speck() * size,
        speck() * size,
        0.6 + speck() * 1.5,
        0.5 + speck() * 1.6,
      );
    }
  });
  const rock = [0x534e48, 0x6e695e, 0x8a7963].map(material);
  const ball = new T.IcosahedronGeometry(1, 1);
  function mesh(geo, mat, x = 0, y = 0, z = 0) {
    const obj = new T.Mesh(geo, mat);
    obj.position.set(x, y, z);
    scene.add(obj);
    return obj;
  }
  function blob(mat, x, y, z, a, b, c) {
    const obj = mesh(ball, mat, x, y, z);
    obj.scale.set(a, b, c);
    obj.rotation.y = random() * Math.PI;
    return obj;
  }
  const substrate = [
    [0, 0.12],
    [0.67, 0.12],
    [0.83, 0.16],
    [0.99, 0.24],
    [1.14, 0.35],
    [1.24, 0.48],
    [1.28, 0.56],
  ];
  mesh(
    new T.LatheGeometry(
      substrate.map(([r, y]) => new T.Vector2(r, y)),
      100,
    ),
    earth,
  );
  const snowBank = [
    [1.2, 0.43],
    [1.25, 0.48],
    [1.3, 0.55],
    [1.31, 0.61],
    [0, 0.61],
  ];
  const bankGeometry = new T.LatheGeometry(
    snowBank.map(([r, y]) => new T.Vector2(r, y)),
    100,
  );
  const {position: bankPosition, uv: bankUV} = bankGeometry.attributes;
  for (let i = 0; i < bankPosition.count; i++) {
    bankUV.setXY(
      i,
      0.5 + bankPosition.getX(i) / 2.66,
      0.5 + bankPosition.getZ(i) / 2.66,
    );
  }
  const bankMaterial = snow.clone();
  bankMaterial.map = groundMap;
  bankMaterial.bumpMap = groundMap;
  bankMaterial.bumpScale = 0.027;
  const bank = mesh(bankGeometry, bankMaterial);
  bank.userData.snowFloor = true;
  for (let i = 0; i < 85; i++) {
    const a = random() * 6.283,
      y = 0.35 + random() * 0.17;
    const r = 1.1 + (y - 0.35) * 0.84;
    const s = 0.03 + random() * 0.06;
    blob(rock[i % 3], r * Math.sin(a), y, r * Math.cos(a), s, s * 0.7, s);
  }
  for (let i = 0; i < 96; i++) {
    const a = random() * 6.283,
      r = Math.sqrt(random()) * 1.16;
    const s = 0.045 + random() * 0.13;
    blob(
      i % 8 === 0 ? greens[i % 4] : snow,
      Math.sin(a) * r,
      0.61,
      Math.cos(a) * r,
      s,
      s * 0.27,
      s * 0.78,
    );
  }
  const moss = [0x414e27, 0x56663a, 0x74834b, 0x9b9d63].map((c) =>
    felt(c, 0.034),
  );
  for (const [x, z, w] of [
    [-0.89, 0.55, 0.34],
    [0.91, 0.49, 0.32],
    [-0.67, -0.66, 0.33],
    [0.57, -0.74, 0.34],
  ]) {
    blob(moss[0], x, 0.62, z, w, 0.13, w * 0.84);
    for (let j = 0; j < 34; j++) {
      const a = random() * 6.283,
        r = Math.sqrt(random()) * w * 0.92;
      const scale = 0.023 + random() * 0.054;
      blob(
        moss[j % 4],
        x + Math.cos(a) * r,
        0.64 + Math.sqrt(1 - r / w) * 0.106,
        z + Math.sin(a) * r * 0.79,
        scale,
        scale * (0.61 + random()),
        scale * 0.73,
      );
    }
  }
  for (const [x, z, s] of [
    [0.87, 0.48, 0.22],
    [-0.76, 0.53, 0.18],
    [0.43, -0.86, 0.25],
    [-0.99, -0.1, 0.16],
  ]) {
    blob(rock[1], x, 0.63, z, s, s * 0.67, s * 0.8);
    blob(snow, x, 0.71, z, s * 0.88, s * 0.37, s * 0.7);
  }

  const gold = new T.MeshStandardMaterial({
    color: 0xfbd898,
    emissive: 0xffa037,
    emissiveIntensity: 2.8,
  });
  const bulbColors = [0xff585e, 0xffcc67, 0x55f3c0, 0x63a8ff, 0xcc86ff];
  const treeLights = bulbColors.map(
    (color) =>
      new T.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 1.65,
        roughness: 0.24,
      }),
  );
  const glowMap = document.createElement("canvas");
  glowMap.width = glowMap.height = 32;
  const glowBrush = glowMap.getContext("2d");
  const halo = glowBrush.createRadialGradient(16, 16, 0, 16, 16, 16);
  halo.addColorStop(0, "#ffffffaf");
  halo.addColorStop(0.3, "#ffffff55");
  halo.addColorStop(1, "#ffffff00");
  glowBrush.fillStyle = halo;
  glowBrush.fillRect(0, 0, 32, 32);
  const glowTexture = new T.CanvasTexture(glowMap);
  const bulbHalos = treeLights.map(
    ({color}) =>
      new T.SpriteMaterial({
        color,
        map: glowTexture,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        opacity: 0.75,
      }),
  );
  const needles = new T.ConeGeometry(1, 1, 4);
  function pine(x, z, height, decorated = false) {
    const trunk = mesh(
      new T.CylinderGeometry(0.027, 0.05, height * 0.53, 8),
      wood,
      x,
      0.61 + height * 0.265,
      z,
    );
    trunk.rotation.z = 0.025;
    const crownHeight = height * 0.96;
    const crownBase = 0.77;
    const crownRadius = height * 0.237;
    for (let i = 0; i < 12; i++) {
      const t = i / 12;
      const y = crownBase + t * crownHeight;
      const radius = crownRadius * Math.pow(1 - t, 1.12);
      const boughCount = i < 5 ? 10 : i < 9 ? 8 : 5;
      for (let j = 0; j < boughCount; j++) {
        const a =
          (j * 2 * Math.PI) / boughCount + i * 2.399 + (random() - 0.5) * 0.24;
        const reach = radius * (0.55 + random() * 0.18);
        const px = x + Math.cos(a) * reach;
        const pz = z + Math.sin(a) * reach;
        const py = y + (random() - 0.5) * height * 0.047;
        const length = radius * (0.35 + random() * 0.2);
        const thickness = height * (0.04 + random() * 0.016) * (1 - 0.44 * t);
        const width = radius * (0.2 + random() * 0.075);
        const branch = blob(
          needlesMaterials[(i + j) % 4],
          px,
          py,
          pz,
          length,
          thickness,
          width,
        );
        branch.rotation.order = "YXZ";
        branch.rotation.y = -a;
        branch.rotation.z = -0.15 - random() * 0.28;
        if (random() < 0.64) {
          const drift = blob(
            snow,
            px - Math.cos(a) * length * 0.14,
            py + thickness * 0.62,
            pz - Math.sin(a) * length * 0.14,
            length * (0.46 + random() * 0.2),
            thickness * 0.3,
            width * 0.63,
          );
          drift.rotation.copy(branch.rotation);
        }
      }
      blob(
        needlesMaterials[i % 4],
        x,
        y + height * 0.036,
        z,
        radius * 0.58,
        height * 0.092,
        radius * 0.58,
      );
      if (decorated && i % 2 === 0) {
        for (let j = 0; j < 7; j++) {
          const a = (j * 2 * Math.PI) / 7 + i * 0.67;
          const tint = (j + i * 2) % treeLights.length;
          const r = radius * 0.99;
          const bulb = blob(
            treeLights[tint],
            x + Math.cos(a) * r,
            y + height * 0.041,
            z + Math.sin(a) * r,
            0.023,
            0.027,
            0.023,
          );
          const sprite = new T.Sprite(bulbHalos[tint]);
          sprite.position
            .copy(bulb.position)
            .add(new T.Vector3(Math.cos(a) * 0.018, 0, Math.sin(a) * 0.018));
          sprite.scale.setScalar(0.145);
          sprite.userData.bulbGlow = true;
          scene.add(sprite);
        }
      }
    }
    if (decorated) {
      const star = new T.Shape();
      for (let i = 0; i < 10; i++) {
        const a = Math.PI / 2 + (i * Math.PI) / 5,
          r = i % 2 ? 0.039 : 0.089;
        star[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
      }
      star.closePath();
      mesh(
        new T.ExtrudeGeometry(star, {depth: 0.023, bevelEnabled: false}),
        gold,
        x,
        crownBase + crownHeight + 0.085,
        z,
      );
    }
  }
  pine(0.32, -0.48, 2.29, true);
  pine(-0.69, -0.41, 1.55);
  pine(0.91, -0.25, 1.13);
  pine(-0.97, 0.09, 0.86);
  pine(-0.17, -0.89, 1.36);
  pine(0.99, 0.21, 0.59);

  const plaster = textured(0x865232, 0.065),
    roof = material(0x3e4847);
  const door = felt(0xa3543e, 0.033);
  const house = new T.Vector3(-0.5, 0.61, 0.37);
  mesh(
    new T.BoxGeometry(0.52, 0.35, 0.4),
    plaster,
    house.x,
    house.y + 0.175,
    house.z,
  );
  function gable(mat, width, peak, depth, y) {
    const shape = new T.Shape();
    shape.moveTo(-width / 2, 0);
    shape.lineTo(width / 2, 0);
    shape.lineTo(0, peak);
    shape.closePath();
    mesh(
      new T.ExtrudeGeometry(shape, {depth, bevelEnabled: false}),
      mat,
      house.x,
      y,
      house.z - depth / 2,
    );
  }
  gable(roof, 0.65, 0.24, 0.49, 0.956);
  const shingles = [0x785440, 0x926749, 0xa17b57].map((color) =>
    textured(color, 0.039),
  );
  const tile = new T.BoxGeometry(0.09, 0.018, 0.062);
  for (const side of [-1, 1]) {
    for (let row = 0; row < 5; row++) {
      const run = 0.026 + row * 0.065;
      for (let col = 0; col < 8; col++) {
        const z = house.z - 0.214 + col * 0.061 + (row % 2) * 0.008;
        const y = 1.208 - run * 0.738;
        const shingle = mesh(
          tile,
          shingles[(col + row * 2) % 3],
          house.x + side * run,
          y,
          z,
        );
        shingle.rotation.z = -side * 0.636;
        if ((row + col * 3) % 5 < 2) {
          const cap = blob(
            snow,
            house.x + side * run,
            y + 0.012,
            z,
            0.046,
            0.01,
            0.035,
          );
          cap.rotation.z = shingle.rotation.z;
        }
      }
    }
  }
  mesh(
    new T.BoxGeometry(0.082, 0.25, 0.091),
    earth,
    house.x + 0.17,
    1.125,
    house.z - 0.06,
  );
  blob(snow, house.x + 0.17, 1.254, house.z - 0.06, 0.059, 0.022, 0.055);
  mesh(new T.BoxGeometry(0.102, 0.21, 0.015), door, house.x, 0.716, 0.591);
  for (const x of [house.x - 0.153, house.x + 0.153]) {
    mesh(new T.BoxGeometry(0.096, 0.134, 0.019), wood, x, 0.801, 0.591);
    mesh(new T.BoxGeometry(0.071, 0.103, 0.021), gold, x, 0.801, 0.609);
    mesh(new T.BoxGeometry(0.01, 0.104, 0.024), door, x, 0.801, 0.62);
    mesh(new T.BoxGeometry(0.071, 0.01, 0.024), door, x, 0.801, 0.62);
  }
  const logMaterials = [0x6d462f, 0x865b3e, 0x785036].map((color) =>
    textured(color, 0.045),
  );
  const logGeometry = new T.CylinderGeometry(0.026, 0.026, 1, 9);
  for (let row = 0; row < 7; row++) {
    const y = house.y + 0.029 + row * 0.048;
    for (const side of [-1, 1]) {
      const sideLog = mesh(
        logGeometry,
        logMaterials[row % 3],
        house.x + side * 0.258,
        y,
        house.z,
      );
      sideLog.scale.y = 0.46;
      sideLog.rotation.x = Math.PI / 2;
      const frontLog = mesh(
        logGeometry,
        logMaterials[(row + 1) % 3],
        house.x + side * 0.233,
        y,
        house.z + 0.202,
      );
      frontLog.scale.y = 0.078;
      frontLog.rotation.z = Math.PI / 2;
    }
    const backLog = mesh(
      logGeometry,
      logMaterials[row % 3],
      house.x,
      y,
      house.z - 0.199,
    );
    backLog.scale.y = 0.55;
    backLog.rotation.z = Math.PI / 2;
  }
  blob(gold, house.x + 0.031, 0.711, 0.609, 0.008, 0.008, 0.007);
  const pathSnow = [0xd5cdc0, 0xe2dacb, 0xf2eee0].map((c) => felt(c, 0.021));
  for (let i = 0; i < 14; i++) {
    const t = i / 14;
    blob(
      pathSnow[i % 3],
      house.x + Math.sin(t * 1.46) * 0.74,
      0.615,
      house.z + 0.25 + t * 0.51,
      0.082 + t * 0.071,
      0.011,
      0.053,
    );
  }
  for (let i = 0; i < 82; i++) {
    const t = random();
    const spread = random() - 0.5;
    const x = house.x + Math.sin(t * 1.46) * 0.74 + spread * (0.19 + t * 0.4);
    const z = house.z + 0.27 + t * 0.48;
    const size = 0.022 + random() * 0.042;
    const edge = Math.abs(spread) > 0.33;
    blob(
      edge && i % 3 === 0 ? rock[i % 3] : pathSnow[i % 3],
      x,
      0.624 + random() * 0.018,
      z,
      size,
      0.012 + random() * 0.014,
      size * 0.68,
    );
  }
  for (const [x, z, size] of [
    [-0.72, 0.71, 0.13],
    [-0.51, 0.9, 0.095],
    [0.02, 0.93, 0.105],
    [-0.79, 0.54, 0.09],
  ]) {
    blob(rock[1], x, 0.64, z, size, size * 0.64, size * 0.77);
    blob(
      snow,
      x - 0.018,
      0.663 + size * 0.36,
      z - 0.01,
      size * 0.84,
      size * 0.24,
      size * 0.61,
    );
    for (let j = 0; j < 8; j++) {
      const a = j * 2.399;
      const r = 0.56 * size + random() * size * 0.39;
      const tuft = mesh(
        needles,
        moss[1 + (j % 3)],
        x + Math.cos(a) * r,
        0.659 + random() * 0.025,
        z + Math.sin(a) * r,
      );
      tuft.scale.set(0.014 + random() * 0.013, 0.055 + random() * 0.065, 0.013);
      tuft.rotation.set(Math.sin(a) * 0.45, 0, Math.cos(a) * 0.45);
    }
  }

  const buds = [0xdbad91, 0xe8d8a7, 0x9c9db7].map((color) =>
    felt(color, 0.024),
  );
  for (const [x, z, kind] of [
    [-0.78, 0.83, 0],
    [-0.6, 0.85, 2],
    [-0.42, 0.94, 1],
    [0.3, 0.94, 2],
    [0.51, 0.77, 0],
    [0.68, 0.69, 1],
  ]) {
    for (let j = 0; j < 4; j++) {
      const a = j * 2.4;
      const px = x + Math.cos(a) * 0.026,
        pz = z + Math.sin(a) * 0.022;
      const y = 0.673 + random() * 0.035;
      const stem = mesh(needles, moss[j % 4], px, y - 0.024, pz);
      stem.scale.set(0.008, 0.06, 0.008);
      blob(buds[kind], px, y + 0.012, pz, 0.014, 0.014, 0.013);
    }
  }

  // Small construction details read clearly even from the default camera.
  const foundation = [0x696963, 0x85837a, 0x9e9182].map((c) =>
    textured(c, 0.045),
  );
  const trim = textured(0x94684a, 0.054);
  const porchStone = new T.SphereGeometry(1, 12, 7);
  for (let i = 0; i < 8; i++) {
    const t = i / 8;
    const x = house.x + Math.sin(t * 1.46) * 0.7;
    const z = house.z + 0.28 + t * 0.46;
    const stone = mesh(porchStone, foundation[i % 3], x, 0.637, z);
    stone.scale.set(0.056 + t * 0.035, 0.018, 0.035 + t * 0.013);
    stone.rotation.y = ((i % 3) - 1) * 0.23;
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const stone = mesh(
        porchStone,
        foundation[i % 3],
        house.x + side * 0.262,
        0.628,
        house.z - 0.16 + i * 0.08,
      );
      stone.scale.set(0.024, 0.025, 0.052);
    }
    mesh(
      new T.BoxGeometry(0.023, 0.34, 0.022),
      trim,
      house.x + side * 0.247,
      0.797,
      house.z + 0.223,
    );
    const verge = mesh(
      new T.BoxGeometry(0.391, 0.032, 0.035),
      trim,
      house.x + side * 0.159,
      1.092,
      house.z + 0.253,
    );
    verge.rotation.z = -side * 0.64;
  }
  const atticY = 1.067,
    atticZ = house.z + 0.255;
  mesh(new T.TorusGeometry(0.035, 0.008, 8, 26), trim, house.x, atticY, atticZ);
  mesh(new T.CircleGeometry(0.031, 24), gold, house.x, atticY, atticZ - 0.003);
  mesh(
    new T.BoxGeometry(0.059, 0.005, 0.007),
    trim,
    house.x,
    atticY,
    atticZ + 0.004,
  );
  mesh(
    new T.BoxGeometry(0.005, 0.059, 0.007),
    trim,
    house.x,
    atticY,
    atticZ + 0.004,
  );
  for (let i = 0; i < 28; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const run = 0.07 + speck() * 0.24;
    const z = house.z + (speck() - 0.5) * 0.47;
    const n = 0.013 + speck() * 0.016;
    blob(
      moss[i % 4],
      house.x + side * run,
      1.247 - run * 0.744,
      z,
      n,
      n * 0.45,
      n * 0.8,
    );
  }
  const fiberPositions = [],
    fiberColors = [];
  const fiberPalette = [0xa8aa72, 0x8b985f, 0x54663d, 0xc3b591].map(
    (c) => new T.Color(c),
  );
  for (const [x, z, width] of [
    [-0.89, 0.55, 0.28],
    [0.91, 0.49, 0.27],
    [-0.43, 0.9, 0.08],
  ]) {
    for (let i = 0; i < 420; i++) {
      const angle = speck() * Math.PI * 2,
        r = Math.sqrt(speck()) * 0.94;
      const px = x + Math.cos(angle) * r * width,
        pz = z + Math.sin(angle) * r * width * 0.78;
      const y = 0.64 + Math.sqrt(1 - r) * 0.13;
      const length = 0.011 + speck() * 0.021;
      fiberPositions.push(
        px,
        y,
        pz,
        px + Math.cos(angle) * length * 0.64,
        y + length,
        pz + Math.sin(angle) * length * 0.64,
      );
      const color = fiberPalette[i % 4];
      fiberColors.push(color.r, color.g, color.b, color.r, color.g, color.b);
    }
  }
  const fibers = new T.BufferGeometry();
  fibers.setAttribute(
    "position",
    new T.Float32BufferAttribute(fiberPositions, 3),
  );
  fibers.setAttribute("color", new T.Float32BufferAttribute(fiberColors, 3));
  scene.add(
    new T.LineSegments(
      fibers,
      new T.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      }),
    ),
  );

  const coal = material(0x272421);
  const carrot = material(0xe79534);
  const scarf = felt(0xb05a45, 0.038);
  const wool = felt(0xfff7e8, 0.048);
  const twig = material(0x69442e);
  const sx = 0.31,
    sz = 0.66;
  const body = new T.SphereGeometry(1, 20, 14);
  for (const [y, r] of [
    [0.732, 0.123],
    [0.908, 0.094],
    [1.048, 0.081],
  ]) {
    mesh(body, wool, sx, y, sz).scale.setScalar(r);
  }
  const collar = mesh(
    new T.TorusGeometry(0.074, 0.017, 10, 28),
    scarf,
    sx,
    0.984,
    sz,
  );
  collar.rotation.x = Math.PI / 2;
  mesh(
    new T.BoxGeometry(0.042, 0.12, 0.019),
    scarf,
    sx + 0.047,
    0.934,
    sz + 0.072,
  ).rotation.z = 0.25;
  for (const x of [-0.027, 0.027])
    blob(coal, sx + x, 1.066, sz + 0.073, 0.011, 0.011, 0.01);
  mesh(
    new T.ConeGeometry(0.021, 0.079, 13),
    carrot,
    sx + 0.002,
    1.041,
    sz + 0.111,
  ).rotation.x = Math.PI / 2;
  for (const y of [0.863, 0.916])
    blob(coal, sx, y, sz + 0.086, 0.012, 0.012, 0.01);
  for (const sign of [-1, 1]) {
    const start = new T.Vector3(sx + sign * 0.065, 0.924, sz);
    const end = new T.Vector3(sx + sign * 0.177, 1.001, sz + 0.009);
    const branch = mesh(
      new T.CylinderGeometry(0.007, 0.011, start.distanceTo(end), 7),
      twig,
    );
    branch.position.copy(start).lerp(end, 0.5);
    branch.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      end.sub(start).normalize(),
    );
  }
  mesh(new T.CylinderGeometry(0.093, 0.093, 0.019, 28), coal, sx, 1.124, sz);
  mesh(new T.CylinderGeometry(0.051, 0.058, 0.063, 28), coal, sx, 1.158, sz);
  const mailboxX = 0.62,
    mailboxZ = 0.71;
  const mailRed = textured(0x9d352d, 0.018);
  const mailBrass = material(0xc09550);
  mesh(new T.BoxGeometry(0.047, 0.42, 0.046), trim, mailboxX, 0.819, mailboxZ);
  const mailBase = mesh(
    new T.BoxGeometry(0.195, 0.145, 0.228),
    mailRed,
    mailboxX,
    1.078,
    mailboxZ,
  );
  const arch = new T.Shape();
  arch.absarc(0, 0, 0.097, 0, Math.PI, false);
  arch.closePath();
  const mailTop = mesh(
    new T.ExtrudeGeometry(arch, {depth: 0.228, bevelEnabled: false}),
    mailRed,
    mailboxX,
    1.15,
    mailboxZ - 0.114,
  );
  const mailSlot = mesh(
    new T.BoxGeometry(0.106, 0.013, 0.006),
    coal,
    mailboxX,
    1.105,
    mailboxZ + 0.116,
  );
  mesh(
    new T.BoxGeometry(0.016, 0.016, 0.009),
    mailBrass,
    mailboxX,
    1.072,
    mailboxZ + 0.117,
  );
  mesh(
    new T.BoxGeometry(0.013, 0.113, 0.013),
    mailBrass,
    mailboxX + 0.104,
    1.185,
    mailboxZ - 0.053,
  );
  mesh(
    new T.BoxGeometry(0.013, 0.045, 0.056),
    mailRed,
    mailboxX + 0.104,
    1.222,
    mailboxZ - 0.029,
  );
  const mailSnow = blob(
    snow,
    mailboxX,
    1.242,
    mailboxZ - 0.005,
    0.078,
    0.012,
    0.092,
  );
  const mailTarget = [mailBase, mailTop, mailSlot, mailSnow];
  const raycaster = new T.Raycaster();
  const pointer = new T.Vector2();
  let tap;
  renderer.domElement.addEventListener("pointerdown", (event) => {
    tap =
      event.isPrimary && event.button === 0
        ? [event.clientX, event.clientY, event.pointerId]
        : null;
  });
  renderer.domElement.addEventListener("pointercancel", () => {
    tap = null;
  });
  renderer.domElement.addEventListener("pointerup", (event) => {
    const start = tap;
    tap = null;
    if (
      !start ||
      event.pointerId !== start[2] ||
      Math.hypot(event.clientX - start[0], event.clientY - start[1]) > 7
    )
      return;
    const bounds = renderer.domElement.getBoundingClientRect();
    pointer.set(
      (2 * (event.clientX - bounds.left)) / bounds.width - 1,
      1 - (2 * (event.clientY - bounds.top)) / bounds.height,
    );
    raycaster.setFromCamera(pointer, camera);
    if (raycaster.intersectObjects(mailTarget).length)
      document.querySelector("#open-card").click();
  });

  const print = material(0x6b7473);
  for (const [x, z] of [
    [-0.29, -0.82],
    [-0.18, -0.96],
  ]) {
    blob(print, x, 0.639, z, 0.038, 0.008, 0.031);
    for (let i = 0; i < 3; i++)
      blob(print, x + (i - 1) * 0.025, 0.639, z - 0.041, 0.012, 0.006, 0.013);
  }
  for (const [x, z] of [
    [0.72, 0.5],
    [0.61, 0.63],
  ]) {
    mesh(
      new T.CylinderGeometry(0.019, 0.024, 0.1, 8),
      material(0xe4c4a0),
      x,
      0.661,
      z,
    );
    blob(roof, x, 0.728, z, 0.069, 0.038, 0.067);
    blob(snow, x + 0.028, 0.748, z - 0.012, 0.013, 0.007, 0.014);
  }

  // Lathed glass with a grazing-angle reflection and soft vertical highlights.
  const profile = [
    [0.58, 0.1],
    [0.73, 0.11],
    [0.89, 0.16],
    [1.04, 0.25],
    [1.19, 0.39],
    [1.31, 0.55],
    [1.41, 0.77],
    [1.49, 1.01],
    [1.53, 1.27],
    [1.54, 1.55],
    [1.52, 1.85],
    [1.47, 2.16],
    [1.39, 2.48],
    [1.3, 2.75],
    [1.17, 3.03],
    [1.08, 3.19],
    [1.04, 3.26],
  ];
  const glass = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {},
    vertexShader: `varying vec3 normalView; varying vec3 eye; varying vec3 point;
      void main(){vec4 v=modelViewMatrix*vec4(position,1.); normalView=normalMatrix*normal; eye=-v.xyz; point=v.xyz; gl_Position=projectionMatrix*v;}`,
    fragmentShader: `varying vec3 normalView; varying vec3 eye; varying vec3 point;
      void main(){vec3 n=normalize(normalView); float edge=pow(1.-max(0.,dot(n,normalize(eye))),4.);
      float strip=exp(-pow((n.x+.67)*23.,2.))*smoothstep(.04,.75,n.z);
      float thin=exp(-pow((n.x-.73)*44.,2.))*smoothstep(.1,.64,n.z);
      float fade=smoothstep(-2.,-.8,point.y)*(1.-smoothstep(.83,1.8,point.y));
      gl_FragColor=vec4(.74,.92,.90,.018+edge*.31+(strip*.18+thin*.24)*fade);}`,
  });
  const shell = mesh(
    new T.LatheGeometry(
      profile.map(([x, y]) => new T.Vector2(x, y)),
      112,
    ),
    glass,
  );
  shell.renderOrder = 9;
  shell.userData.glassProfile = profile;
  const rim = new T.MeshBasicMaterial({
    color: 0xabcfc1,
    transparent: true,
    opacity: 0.41,
  });
  for (const [r, y, t] of [
    [0.65, 0.106, 0.012],
    [1.04, 3.26, 0.017],
    [1.05, 3.233, 0.008],
  ]) {
    const ring = mesh(new T.TorusGeometry(r, t, 10, 100), rim, 0, y);
    ring.rotation.x = Math.PI / 2;
  }

  const flakes = [];
  const positions = new Float32Array(225 * 3);
  for (let i = 0; i < 225; i++) {
    const a = random() * 6.283,
      r = Math.sqrt(random()) * 1.28;
    flakes.push({
      x: Math.sin(a) * r,
      z: Math.cos(a) * r,
      y: 0.64 + random() * 2.61,
      s: 0.1 + random() * 0.25,
      p: random() * 6.28,
    });
  }
  const flakeTexture = document.createElement("canvas");
  flakeTexture.width = flakeTexture.height = 32;
  const brush = flakeTexture.getContext("2d");
  const glow = brush.createRadialGradient(16, 16, 1, 16, 16, 15);
  glow.addColorStop(0, "white");
  glow.addColorStop(0.46, "#ffffffc4");
  glow.addColorStop(1, "#ffffff00");
  brush.fillStyle = glow;
  brush.fillRect(0, 0, 32, 32);
  const points = new T.BufferGeometry();
  points.setAttribute("position", new T.BufferAttribute(positions, 3));
  const fall = new T.Points(
    points,
    new T.PointsMaterial({
      color: 0xe5f7ff,
      size: 0.026,
      map: new T.CanvasTexture(flakeTexture),
      transparent: true,
      depthWrite: false,
      opacity: 0.89,
    }),
  );
  fall.frustumCulled = false;
  fall.userData.snow = true;
  scene.add(fall);

  const light = document.querySelector("#light");
  light.onclick = () => {
    const on = light.getAttribute("aria-pressed") !== "true";
    light.setAttribute("aria-pressed", on);
    light.textContent = on ? "✦ 조명 켜짐" : "✧ 조명 꺼짐";
    gold.emissiveIntensity = on ? 2.8 : 0;
    treeLights.forEach((mat, index) => {
      mat.emissiveIntensity = on ? 1.65 : 0;
      mat.color.setHex(bulbColors[index]).multiplyScalar(on ? 1 : 0.22);
    });
    bulbHalos.forEach((mat) => {
      mat.opacity = on ? 0.75 : 0;
    });
    gold.color.setHex(on ? 0xfbd898 : 0x755e46);
    warm.intensity = on ? 3.4 : 0;
    moon.intensity = on ? 2.15 : 1.34;
  };
  document.querySelector("#reset").onclick = frame;
  document.querySelector("#music").onclick = (event) =>
    toggleMusic(event.currentTarget);
  viewport.onkeydown = (event) => {
    const spherical = new T.Spherical().setFromVector3(
      camera.position.clone().sub(target),
    );
    switch (event.key) {
      case "ArrowLeft":
        spherical.theta -= 0.12;
        break;
      case "ArrowRight":
        spherical.theta += 0.12;
        break;
      case "ArrowUp":
        spherical.phi -= 0.08;
        break;
      case "ArrowDown":
        spherical.phi += 0.08;
        break;
      case "+":
      case "=":
        spherical.radius *= 0.9;
        break;
      case "-":
        spherical.radius *= 1.1;
        break;
      default:
        return;
    }
    event.preventDefault();
    camera.position.setFromSpherical(spherical).add(target);
    controls.update();
  };
  status.hidden = true;
  let previous = 0,
    elapsed = 0;
  renderer.setAnimationLoop((now) => {
    const dt = previous ? Math.min((now - previous) / 1000, 0.04) : 0;
    previous = now;
    elapsed += dt;
    flakes.forEach((f, i) => {
      const delta = controls.enableDamping ? dt : 0;
      f.y -= f.s * delta;
      if (f.y < 0.64) f.y = 3.22;
      const inset = 1 - Math.max(0, f.y - 2.35) * 0.25;
      positions[i * 3] = f.x * inset + Math.sin(elapsed * 0.7 + f.p) * 0.038;
      positions[i * 3 + 1] = f.y;
      positions[i * 3 + 2] =
        f.z * inset + Math.cos(elapsed * 0.66 + f.p) * 0.034;
    });
    points.attributes.position.needsUpdate = true;
    controls.update();
    renderer.render(scene, camera);
  });
}
