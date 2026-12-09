import type {Results, SelfieSegmentation} from "@mediapipe/selfie_segmentation";

const assets = new URL(
  import.meta.env.BASE_URL + "vision-wasm/",
  location.href,
);
type SegmentationConstructor = typeof SelfieSegmentation;
let loader: Promise<SegmentationConstructor> | undefined;
function loadModel() {
  loader ??= new Promise<SegmentationConstructor>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = new URL("selfie_segmentation.js", assets).href;
    script.onload = () => {
      const {SelfieSegmentation: Model} = window as Window & {
        SelfieSegmentation?: SegmentationConstructor;
      };
      if (Model) resolve(Model);
      else reject(new Error("Missing segmentation engine"));
    };
    script.onerror = () => {
      script.remove();
      reject(new Error("Could not load segmentation engine"));
    };
    document.head.append(script);
  }).catch((error: unknown) => {
    loader = undefined;
    throw error;
  });
  return loader;
}

export async function removePersonBackground(
  image: HTMLImageElement,
): Promise<string> {
  const Model = await loadModel();
  const model = new Model({locateFile: (file) => new URL(file, assets).href});
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1024 / Math.max(image.width, image.height));
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const {width, height} = canvas;
  const context = canvas.getContext("2d")!;
  let outputUrl = "";
  let bestScore = 0;
  model.onResults((result: Results) => {
    context.clearRect(0, 0, width, height);
    context.globalCompositeOperation = "source-over";
    context.drawImage(result.segmentationMask, 0, 0, width, height);
    context.globalCompositeOperation = "source-in";
    context.drawImage(image, 0, 0, width, height);
    const pixels = context.getImageData(0, 0, width, height);
    // Keep the strongest connected subject. Stray pixels must not set the crop
    // bounds or make a nearly empty mask look like a successful result.
    const visited = new Uint8Array(width * height);
    const queue = new Int32Array(width * height);
    let largest = 0,
      bounds = [0, 0, 0, 0];
    for (let i = 0; i < visited.length; i++) {
      if (visited[i] || pixels.data[i * 4 + 3] < 150) continue;
      let count = 1,
        left = width,
        right = 0,
        top = height,
        bottom = 0;
      queue[0] = i;
      visited[i] = 1;
      for (let head = 0; head < count; head++) {
        const at = queue[head],
          x = at % width,
          y = Math.floor(at / width);
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
        const neighbors = [
          x > 0 ? at - 1 : -1,
          x + 1 < width ? at + 1 : -1,
          y > 0 ? at - width : -1,
          y + 1 < height ? at + width : -1,
        ];
        for (const next of neighbors) {
          if (next < 0 || visited[next] || pixels.data[next * 4 + 3] < 150)
            continue;
          visited[next] = 1;
          queue[count++] = next;
        }
      }
      if (count > largest) {
        largest = count;
        bounds = [left, right, top, bottom];
      }
    }
    const [left, right, top, bottom] = bounds;
    const subjectWidth = right - left + 1,
      subjectHeight = bottom - top + 1;
    const coverage = largest / (width * height);
    if (
      coverage < 0.065 ||
      coverage > 0.96 ||
      subjectWidth < width * 0.12 ||
      subjectHeight < height * 0.16
    )
      return;
    const score = coverage * (largest / (subjectWidth * subjectHeight));
    if (score <= bestScore) return;
    const pad = Math.ceil(Math.max(subjectWidth, subjectHeight) * 0.025);
    const output = document.createElement("canvas");
    output.width = subjectWidth + pad * 2;
    output.height = subjectHeight + pad * 2;
    output.getContext("2d")!.drawImage(canvas, pad - left, pad - top);
    outputUrl = output.toDataURL("image/png");
    bestScore = score;
  });
  try {
    for (const modelSelection of image.width > image.height ? [1, 0] : [0, 1]) {
      model.setOptions({modelSelection, selfieMode: false});
      await model.send({image});
      if (bestScore > 0.2) break;
    }
    if (!outputUrl) throw new Error("No usable person mask");
    return outputUrl;
  } finally {
    await model.close();
  }
}
