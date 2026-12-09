import {cpSync, mkdirSync, readdirSync, rmSync} from 'node:fs';

const output = new URL('../public/vision-wasm/', import.meta.url);
const source = new URL('../node_modules/@mediapipe/selfie_segmentation/', import.meta.url);
rmSync(output, {recursive: true, force: true});
mkdirSync(output, {recursive: true});
for (const file of readdirSync(source).filter(name => name.startsWith('selfie_segmentation'))) {
  cpSync(new URL(file, source), new URL(file, output));
}
