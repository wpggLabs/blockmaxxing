import { deflateSync } from "node:zlib";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const name = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, checksum]);
}

function createIcon(size) {
  const rows = [];
  for (let y = 0; y < size; y += 1) {
    const row = Buffer.alloc(1 + size * 4);
    for (let x = 0; x < size; x += 1) {
      const edge = Math.min(x, y, size - x - 1, size - y - 1);
      const shield = edge > size * 0.08 && y < size * 0.88 && Math.abs(x - size / 2) < size * (0.42 - y / size * 0.18);
      const offset = 1 + x * 4;
      row[offset] = shield ? 145 : 17;
      row[offset + 1] = shield ? 70 : 24;
      row[offset + 2] = shield ? 255 : 39;
      row[offset + 3] = shield ? 255 : 255;
    }
    rows.push(row);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.concat(rows))),
    chunk("IEND", Buffer.alloc(0))
  ]);
}

const output = resolve("TwitchShield/assets/icons");
await mkdir(output, { recursive: true });
for (const size of [16, 48, 128]) {
  const file = resolve(output, `icon${size}.png`);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, createIcon(size));
}
