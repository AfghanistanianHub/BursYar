import { createCanvas, loadImage } from '@napi-rs/canvas'
import { readFileSync } from 'node:fs'
const bytes = readFileSync(0)
const w = bytes.readUInt32BE(16),
  h = bytes.readUInt32BE(20)
if (w > 2048 || h > 2048 || bytes.length > 500000) throw Error()
const image = await loadImage(bytes)
if (image.width !== w || image.height !== h) throw Error()
const canvas = createCanvas(w, h)
canvas.getContext('2d').drawImage(image, 0, 0)
process.stdout.write(canvas.toBuffer('image/png'))
