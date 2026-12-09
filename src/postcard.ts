import {setVolume} from "./music.js";

const get = <ElementType extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as ElementType;
const large = get<HTMLCanvasElement>("large-card"),
  dialog = get<HTMLDialogElement>("card-dialog"),
  letter = get<HTMLTextAreaElement>("letter");
const status = get("card-status");
let noticeTimer: ReturnType<typeof setTimeout>;
let photo: HTMLImageElement | undefined;
let cutout = false;
let originalPhoto: {image: HTMLImageElement; cutout: boolean} | undefined;
const restorePhoto = get<HTMLButtonElement>("restore-photo");
restorePhoto.onclick = () => {
  if (!originalPhoto) return;
  ++selection;
  photo = originalPhoto.image;
  cutout = originalPhoto.cutout;
  restorePhoto.hidden = true;
  status.textContent = "원본 사진으로 되돌렸어요.";
  redraw();
};
let selection = 0;

function draw(canvas: HTMLCanvasElement) {
  const g = canvas.getContext("2d")!;
  g.clearRect(0, 0, 800, 1000);
  const sky = g.createLinearGradient(0, 0, 0, 1000);
  sky.addColorStop(0, "#537a9b");
  sky.addColorStop(0.63, "#8eafbf");
  sky.addColorStop(1, "#e5e5d7");
  g.fillStyle = "#f3e7d3";
  g.beginPath();
  g.roundRect(0, 0, 800, 1000, 32);
  g.fill();
  g.fillStyle = sky;
  g.beginPath();
  g.roundRect(17, 17, 766, 966, 20);
  g.fill();
  for (let i = 0; i < 125; i++) {
    const x = 24 + ((i * 137.86) % 751),
      y = 25 + ((i * 97.77) % 950);
    g.fillStyle = i % 5 === 0 ? "#fff6d9c9" : "#f3faff71";
    g.beginPath();
    g.arc(x, y, 1.8 + (i % 5), 0, 2 * Math.PI);
    g.fill();
  }
  g.textAlign = "center";
  g.lineJoin = "round";
  g.font = "bold 77px Georgia";
  g.strokeStyle = "#64362e";
  g.lineWidth = 5;
  g.fillStyle = "#bc4437";
  g.strokeText("Merry Christmas", 400, 121);
  g.fillText("Merry Christmas", 400, 121);
  g.fillStyle = "#fff1d2";
  g.font = "43px Georgia";
  g.fillText("2027", 400, 188);
  if (photo) {
    const scale = Math.min(624 / photo.width, 410 / photo.height);
    const w = photo.width * scale,
      h = photo.height * scale;
    g.filter = "sepia(24%) saturate(76%) contrast(88%)";
    g.drawImage(photo, 400 - w / 2, 454 - h / 2, w, h);
    g.filter = "none";
  } else {
    g.fillStyle = "#fff1d2";
    g.font = "58px Georgia";
    g.fillText("✦", 400, 465);
    g.font = "32px sans-serif";
    g.fillText("겨울 숲에서 온 편지", 400, 523);
  }
  const stars = [
    [92, 195, 14],
    [690, 215, 19],
    [73, 394, 10],
    [728, 472, 18],
    [74, 666, 17],
    [724, 706, 12],
    [149, 815, 13],
    [654, 871, 17],
    [375, 915, 10],
    [424, 915, 10],
  ];
  for (const [x, y, r] of stars) {
    g.save();
    g.translate(x, y);
    g.fillStyle = "#ffdf9e";
    g.shadowColor = "#ffe0a6";
    g.shadowBlur = 18;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4,
        length = i % 2 ? r * 0.28 : r;
      const px = Math.cos(angle) * length,
        py = Math.sin(angle) * length;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();
    g.restore();
  }
  g.fillStyle = "#743e33";
  g.font = "30px sans-serif";
  const lines: string[] = [];
  for (const paragraph of letter.value.trim().split(/\r?\n/)) {
    let line = "";
    for (const char of paragraph) {
      if (g.measureText(line + char).width > 600) {
        lines.push(line);
        line = "";
      }
      line += char;
    }
    lines.push(line);
  }
  const step = Math.min(37, 189 / Math.max(1, lines.length));
  g.save();
  g.beginPath();
  g.rect(82, 695, 636, 218);
  g.clip();
  g.font = Math.min(30, step * 0.84) + "px sans-serif";
  lines.forEach((line, index) => g.fillText(line, 400, 719 + index * step));
  g.restore();
  g.font = "italic 40px Georgia";
  g.fillText("Happy New Year", 400, 952);
}
function redraw() {
  draw(large);
}
function decode(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}
function shareLink(): string {
  const url = new URL(location.href);
  const content = new URLSearchParams();
  if (letter.value.trim()) content.set("letter", letter.value.trim());
  url.hash = content.toString();
  if (!photo) return url.href;
  const thumb = document.createElement("canvas");
  for (const size of [480, 400, 320, 256, 208, 160, 128, 96]) {
    const scale = Math.min(1, size / Math.max(photo.width, photo.height));
    thumb.width = Math.max(1, Math.round(photo.width * scale));
    thumb.height = Math.max(1, Math.round(photo.height * scale));
    const ctx = thumb.getContext("2d")!;
    if (!cutout) {
      ctx.fillStyle = "#211d24";
      ctx.fillRect(0, 0, thumb.width, thumb.height);
    }
    ctx.drawImage(photo, 0, 0, thumb.width, thumb.height);
    const payload = thumb.toDataURL("image/webp", 0.82).split(",")[1];
    if (payload.length <= 12000 || size === 96) {
      content.set(
        "webp",
        payload.replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, ""),
      );
      url.hash = content.toString();
      return url.href;
    }
  }
  return url.href;
}

async function loadSharedPhoto() {
  const id = ++selection;
  const data = new URLSearchParams(location.hash.slice(1));
  letter.value = (data.get("letter") ?? "").slice(0, 180);
  photo = undefined;
  redraw();
  cutout = data.has("cutout") || data.has("webp");
  const payload =
    data.get("webp") ?? data.get("cutout") ?? data.get("photo") ?? "";
  if (!/^[A-Za-z0-9_-]{1,32000}$/.test(payload)) return;
  try {
    const img = await decode(
      (cutout ? "data:image/webp;base64," : "data:image/jpeg;base64,") +
        payload.replaceAll("-", "+").replaceAll("_", "/"),
    );
    if (id === selection) {
      photo = img;
      redraw();
    }
  } catch {
    status.textContent = "링크의 사진을 열 수 없어요.";
  }
}
letter.oninput = () => {
  redraw();
};
const receivedDialog = document.querySelector<HTMLDialogElement>("#received-card-dialog");
get("open-card").onclick = () => (receivedDialog ?? dialog).showModal();
get("close-card").onclick = () => dialog.close();
get("pick-photo").onclick = () => get<HTMLInputElement>("photo").click();
const fileInput = get<HTMLInputElement>("photo");
fileInput.onchange = async () => {
  const file = fileInput.files?.[0];
  fileInput.value = "";
  if (!file) return;
  if (!file.type.startsWith("image/") || file.size > 24 * 1024 * 1024) {
    status.textContent = "24MB 이하의 이미지 파일을 골라 주세요.";
    return;
  }
  const id = ++selection;
  const src = URL.createObjectURL(file);
  try {
    const img = await decode(src);
    if (id !== selection) return;
    photo = img;
    cutout = file.type === "image/png";
    originalPhoto = {image: img, cutout};
    restorePhoto.hidden = true;

    status.textContent = "사진을 액자에 넣었어요.";
    redraw();
  } catch {
    if (id === selection)
      status.textContent =
        "이 사진을 열 수 없어요. JPG 또는 PNG를 골라 주세요.";
  } finally {
    URL.revokeObjectURL(src);
  }
};
const cutoutButton = get<HTMLButtonElement>("cutout");
cutoutButton.onclick = async () => {
  if (!photo) {
    status.textContent = "인물 사진을 먼저 넣어 주세요.";
    return;
  }
  const source = originalPhoto?.image ?? photo;
  const id = ++selection;
  cutoutButton.disabled = true;
  status.textContent = "사진에서 인물 배경을 지우고 있어요…";
  try {
    const {removePersonBackground} = await import("./cutout");
    const image = await decode(await removePersonBackground(source));
    if (id !== selection) return;
    originalPhoto ??= {image: source, cutout};
    photo = image;
    cutout = true;
    restorePhoto.hidden = false;
    status.textContent = "인물만 남겼어요.";
    redraw();
  } catch {
    if (id === selection)
      status.textContent =
        "인물이 너무 적게 감지되었거나 모델을 실행할 수 없어 현재 사진을 유지했어요. 다른 사진이나 투명 PNG를 넣어보세요.";
  } finally {
    cutoutButton.disabled = false;
  }
};
const shareButton = get<HTMLButtonElement>("share-card");
shareButton.onclick = async () => {
  shareButton.disabled = true;
  clearTimeout(noticeTimer);
  status.textContent = "편지 링크를 만드는 중이에요…";
  try {
    if (import.meta.env.DEV) {
      await navigator.clipboard.writeText(shareLink());
    } else {
      const blob = await new Promise<Blob | null>((resolve) =>
        large.toBlob(resolve, "image/png"),
      );
      if (!blob) throw new Error("Could not create PNG");
      const response = await fetch("/api/cards", {
        method: "POST",
        headers: {"content-type": "image/png"},
        body: blob,
      });
      if (response.status === 401) {
        status.textContent =
          "편지 링크를 만들려면 로그인해 주세요. 편지는 PNG로 저장할 수 있어요.";
        const link = document.createElement("a");
        link.href = "/signin-with-chatgpt?return_to=%2F";
        link.target = "_blank";
        link.rel = "noopener";
        link.textContent = " 로그인 열기";
        status.append(link);
        return;
      }
      if (!response.ok) throw new Error("Could not save card");
      const {path} = (await response.json()) as {path: string};
      const url = new URL(path, location.origin).href;
      try {
        await navigator.clipboard.writeText(url);
      } catch {
        status.textContent = "짧은 링크가 만들어졌어요. ";
        const link = document.createElement("a");
        link.href = url;
        link.textContent = url;
        status.append(link);
        return;
      }
    }
    status.textContent = "링크가 복사되었습니다.";
    noticeTimer = setTimeout(() => {
      status.textContent = "";
    }, 2600);
  } catch {
    status.textContent = "링크를 만들 수 없어요. 잠시 뒤 다시 시도해 주세요.";
  } finally {
    shareButton.disabled = false;
  }
};
get("save-card").onclick = () =>
  large.toBlob((blob) => {
    if (!blob) {
      status.textContent = "PNG를 만들 수 없어요.";
      return;
    }
    const src = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = src;
    link.download = "christmas-card-2027.png";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(src), 60000);
    status.textContent = "PNG 다운로드를 시작했어요.";
  }, "image/png");
const volumeInput = get<HTMLInputElement>("volume");
volumeInput.oninput = () => setVolume(Number(volumeInput.value) / 100);
window.addEventListener("hashchange", loadSharedPhoto);
redraw();
loadSharedPhoto();
if (!receivedDialog && new URLSearchParams(location.search).get("compose") === "1") {
  dialog.showModal();
}
