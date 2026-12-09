import * as T from "three";

// Project the same Three.js scene when a device cannot create a WebGL context.
export class CanvasRenderer {
  constructor() {
    this.domElement = document.createElement("canvas");
    this.ctx = this.domElement.getContext("2d");
    this.pixelRatio = 1;
  }
  setPixelRatio(value) {
    this.pixelRatio = value;
  }
  setSize(width, height) {
    this.width = width;
    this.height = height;
    this.domElement.width = width * this.pixelRatio;
    this.domElement.height = height * this.pixelRatio;
    this.domElement.style.width = width + "px";
    this.domElement.style.height = height + "px";
  }
  setAnimationLoop(draw) {
    let last = 0;
    function tick(now) {
      if (now - last >= 31) {
        last = now;
        draw(now);
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }
  render(scene, camera) {
    const {ctx, width, height, pixelRatio} = this;
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    camera.updateMatrixWorld();
    scene.updateMatrixWorld();
    const viewProjection = new T.Matrix4().multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    );
    const vector = new T.Vector3();
    const project = (x, y, z, matrix = viewProjection) => {
      vector.set(x, y, z).applyMatrix4(matrix);
      return [
        ((vector.x + 1) * width) / 2,
        ((1 - vector.y) * height) / 2,
        vector.z,
      ];
    };
    const triangles = [];
    const [groundX, groundY] = project(0, 0.04, 0);
    const shadowRadius = height * 0.23;
    ctx.save();
    ctx.translate(groundX, groundY);
    ctx.scale(1, 0.26);
    const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, shadowRadius);
    shadow.addColorStop(0, "#0a0809b8");
    shadow.addColorStop(1, "#0a080900");
    ctx.fillStyle = shadow;
    ctx.fillRect(
      -shadowRadius,
      -shadowRadius,
      shadowRadius * 2,
      shadowRadius * 2,
    );
    ctx.restore();
    let glass;
    let flakes;
    const halos = [];
    const warm = scene.children.find((item) => item.isPointLight);
    const moon = scene.children.find((item) => item.isDirectionalLight);
    const normal = new T.Vector3();
    const normalMatrix = new T.Matrix3();
    const color = new T.Color();
    const light = new T.Vector3(-0.42, 0.82, 0.4).normalize();
    for (const item of scene.children) {
      if (!item.visible) continue;
      if (item.userData.glassProfile) {
        glass = item.userData.glassProfile;
        continue;
      }
      if (item.userData.snow) {
        flakes = item.geometry.attributes.position;
        continue;
      }
      if (item.userData.bulbGlow && item.material.opacity > 0) {
        const point = project(
          item.position.x,
          item.position.y,
          item.position.z,
        );
        halos.push({point, color: item.material.color.getStyle()});
      }
      if (!item.isMesh) continue;
      const {geometry, material} = item;
      const positions = geometry.attributes.position;
      const normals = geometry.attributes.normal;
      const index = geometry.index;
      const matrix = new T.Matrix4().multiplyMatrices(
        viewProjection,
        item.matrixWorld,
      );
      normalMatrix.getNormalMatrix(item.matrixWorld);
      const vertices = Array.from({length: positions.count}, (_, i) =>
        project(
          positions.getX(i),
          positions.getY(i),
          positions.getZ(i),
          matrix,
        ),
      );
      const meshColor = material.userData.fallbackColor ?? material.color;
      const glow = material.emissiveIntensity ?? 0;
      const distance = item.position.distanceTo(warm.position);
      const warmth = warm.intensity / (3 + distance * distance * 34);
      const litPoint = new T.Vector3();
      for (let i = 0, n = index?.count ?? positions.count; i < n; i += 3) {
        const j = index ? index.getX(i) : i;
        const a = vertices[j],
          b = vertices[index ? index.getX(i + 1) : i + 1],
          c = vertices[index ? index.getX(i + 2) : i + 2];
        if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) >= 0)
          continue;
        normal.fromBufferAttribute(normals, j).applyNormalMatrix(normalMatrix);
        const shade =
          0.54 + Math.max(0, normal.dot(light)) * moon.intensity * 0.26;
        color.copy(meshColor).multiplyScalar(shade);
        let localWarmth = warmth;
        if (item.userData.snowFloor && warm.intensity) {
          litPoint
            .fromBufferAttribute(positions, j)
            .applyMatrix4(item.matrixWorld);
          localWarmth =
            warm.intensity /
            (3 + litPoint.distanceToSquared(warm.position) * 34);
        }
        color.r += meshColor.r * localWarmth * 0.92;
        color.g += meshColor.g * localWarmth * 0.22;
        color.b *= 1 - Math.min(0.55, localWarmth * 0.58);
        if (glow > 0 && material.emissive) {
          color.r += material.emissive.r * glow * 0.28;
          color.g += material.emissive.g * glow * 0.28;
          color.b += material.emissive.b * glow * 0.28;
        }
        triangles.push({
          a,
          b,
          c,
          z:
            (a[2] + b[2] + c[2]) / 3 +
            (item.userData.snowFloor && geometry.attributes.normal.getY(j) > 0.9
              ? 0.018
              : 0),
          fill: color.getStyle(),
          alpha: material.opacity,
        });
      }
    }
    triangles.sort((a, b) => b.z - a.z);
    const strokePath = (points) => {
      ctx.beginPath();
      ctx.moveTo(points[0][0], points[0][1]);
      for (let i = 1; i < points.length; i++)
        ctx.lineTo(points[i][0], points[i][1]);
    };
    const visibleHalos = halos.filter(
      ({point: [x, y, z]}) =>
        !triangles.some(({a, b, c, z: faceDepth}) => {
          if (faceDepth > z - 0.00032) return false;
          const cross = (p, q) =>
            (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]);
          return cross(a, b) <= 0 && cross(b, c) <= 0 && cross(c, a) <= 0;
        }),
    );
    for (const {a, b, c, fill, alpha} of triangles) {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = ctx.strokeStyle = fill;
      strokePath([a, b, c]);
      ctx.closePath();
      ctx.fill();
      if (alpha === 1) {
        ctx.lineWidth = 0.65;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    const haloSize = Math.max(4, (height / camera.position.length()) * 0.13);
    for (const {
      point: [x, y],
      color,
    } of visibleHalos) {
      const glow = ctx.createRadialGradient(x, y, 0, x, y, haloSize);
      glow.addColorStop(0, color);
      glow.addColorStop(1, "transparent");
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = glow;
      ctx.fillRect(x - haloSize, y - haloSize, haloSize * 2, haloSize * 2);
    }
    ctx.globalAlpha = 1;
    if (flakes) {
      const scale =
        height / camera.position.distanceTo(new T.Vector3(0, 1.83, 0));
      for (let i = 0; i < flakes.count; i++) {
        const [x, y] = project(flakes.getX(i), flakes.getY(i), flakes.getZ(i));
        ctx.fillStyle = `rgba(231,249,252,${0.3 + (i % 7) * 0.085})`;
        ctx.beginPath();
        ctx.arc(
          x,
          y,
          Math.max(0.45, scale * (0.008 + (i % 6) * 0.002)),
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
    if (glass) {
      const side = (sign) =>
        glass.map(([radius, y]) => {
          const theta = Math.atan2(camera.position.x, camera.position.z);
          return project(
            sign * radius * Math.cos(theta),
            y,
            -sign * radius * Math.sin(theta),
          );
        });
      const left = side(-1),
        right = side(1);
      const shape = [...left, ...right.toReversed()];
      const gradient = ctx.createLinearGradient(left[2][0], 0, right[2][0], 0);
      gradient.addColorStop(0, "#d9fff34e");
      gradient.addColorStop(0.08, "#b3e0db12");
      gradient.addColorStop(0.5, "#eeeeee03");
      gradient.addColorStop(0.86, "#d2fff412");
      gradient.addColorStop(1, "#b3e0db46");
      strokePath(shape);
      ctx.closePath();
      ctx.fillStyle = gradient;
      ctx.fill();
      ctx.strokeStyle = "#c5e9dc84";
      ctx.lineWidth = 1.25;
      ctx.stroke();
      for (const [edge, strength] of [
        [left, "68"],
        [right, "3d"],
      ]) {
        const start = edge[5],
          end = edge[edge.length - 2];
        const bright = ctx.createLinearGradient(0, end[1], 0, start[1]);
        bright.addColorStop(0, "#eefff400");
        bright.addColorStop(0.36, "#eefff4" + strength);
        bright.addColorStop(0.83, "#eefff400");
        ctx.strokeStyle = bright;
        ctx.lineWidth = 3;
        const shift = edge === left ? 8 : -8;
        strokePath([
          [end[0] + shift, end[1]],
          [start[0] + shift, start[1]],
        ]);
        ctx.stroke();
      }
    }
  }
}
