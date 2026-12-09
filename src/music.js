let volume = 0.45;
export function setVolume(value) {
  volume = value;
  if (audio) audio.gain.setTargetAtTime(volume, context.currentTime, 0.035);
}
let context;
let audio;
let timer;
let nextBeat;
let beat = 0;
const tempo = 60 / 112;
// Jingle Bells melody, with a swung piano and walking bass arrangement.
const melody = [
  [64, 64, 64, null],
  [64, 64, 64, null],
  [64, 67, 60, 62],
  [64, null, null, null],
  [65, 65, 65, 65],
  [65, 64, 64, 64],
  [64, 62, 62, 64],
  [62, null, 67, null],
  [64, 64, 64, null],
  [64, 64, 64, null],
  [64, 67, 60, 62],
  [64, null, null, null],
  [65, 65, 65, 65],
  [65, 64, 64, 64],
  [67, 67, 65, 62],
  [60, null, null, null],
];
const harmony = [
  [36, 52, 55, 59, 62],
  [33, 48, 55, 59, 64],
  [38, 53, 57, 60, 64],
  [43, 53, 57, 59, 64],
  [41, 52, 55, 57, 60],
  [42, 51, 54, 57, 60],
  [38, 53, 57, 60, 64],
  [43, 53, 57, 59, 64],
  [36, 52, 55, 59, 62],
  [33, 48, 55, 59, 64],
  [38, 53, 57, 60, 64],
  [43, 53, 57, 59, 64],
  [41, 52, 55, 57, 60],
  [42, 51, 54, 57, 60],
  [43, 53, 57, 59, 64],
  [36, 52, 55, 59, 62],
];
function tone(bus, note, start, level, duration, type) {
  const osc = context.createOscillator();
  const envelope = context.createGain();
  osc.type = type;
  osc.frequency.value = 440 * 2 ** ((note - 69) / 12);
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.exponentialRampToValueAtTime(level, start + 0.012);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(envelope).connect(bus);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}
function schedule(bus) {
  if (nextBeat < context.currentTime) nextBeat = context.currentTime + 0.045;
  while (nextBeat < context.currentTime + 0.13) {
    const bar = Math.floor(beat / 4) % melody.length;
    const step = beat % 4;
    const note = melody[bar][step];
    const [root, ...voicing] = harmony[bar];
    if (note !== null) {
      tone(
        bus,
        note,
        nextBeat,
        0.18,
        melody[bar][step + 1] === null ? 0.78 : 0.43,
        "triangle",
      );
      tone(bus, note + 12, nextBeat, 0.023, 0.2, "sine");
    }
    tone(bus, root + [0, 7, 12, 7][step], nextBeat, 0.1, 0.36, "sine");
    if (step === 0 || step === 2) {
      for (const n of voicing)
        tone(bus, n, nextBeat + tempo * 0.66, 0.035, 0.32, "triangle");
    }
    beat++;
    nextBeat += tempo;
  }
}
export async function toggleMusic(button) {
  if (audio) {
    clearInterval(timer);
    const previous = audio;
    previous.gain.setTargetAtTime(0, context.currentTime, 0.04);
    setTimeout(() => previous.disconnect(), 260);
    audio = null;
    button.setAttribute("aria-pressed", "false");
    button.textContent = "♫ 캐럴 재생";
    return;
  }
  button.disabled = true;
  try {
    context ??= new AudioContext();
    await context.resume();
    audio = context.createGain();
    audio.gain.value = volume;
    audio.connect(context.destination);
    nextBeat = context.currentTime + 0.07;
    beat = 0;
    schedule(audio);
    timer = setInterval(() => schedule(audio), 45);
    button.setAttribute("aria-pressed", "true");
    button.textContent = "♫ 캐럴 끄기";
  } catch {
    audio?.disconnect();
    audio = null;
    button.textContent = "♫ 캐럴 다시 시도";
  } finally {
    button.disabled = false;
  }
}
