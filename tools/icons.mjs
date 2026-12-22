// Deep emerald green & metallic gold Xiangqi Master emblem icon (distinct from warm-wood lightweight Xiangqi).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}
function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const cx = n / 2, cy = n / 2;
  const rGoldOuter = n * 0.42;
  const rDisc = n * 0.375;
  const rInnerRingOuter = n * 0.31;
  const rInnerRingInner = n * 0.282;
  const borderPad = n * 0.055;
  const borderThick = n * 0.022;

  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const dist = Math.hypot(dx, dy);

      // Deep imperial green backdrop
      let color = 0x163127;

      // Subtle gold outer frame near icon edges
      const inOuterX = x >= borderPad && x <= n - borderPad;
      const inOuterY = y >= borderPad && y <= n - borderPad;
      const onFrameX = (x >= borderPad && x <= borderPad + borderThick) || (x >= n - borderPad - borderThick && x <= n - borderPad);
      const onFrameY = (y >= borderPad && y <= borderPad + borderThick) || (y >= n - borderPad - borderThick && y <= n - borderPad);
      if ((onFrameX && inOuterY) || (onFrameY && inOuterX)) {
        color = 0xb8933b;
      }

      if (dist <= rGoldOuter) {
        // Metallic gold rim with subtle vertical sheen
        color = dy < 0 ? 0xe4c56a : 0xc59d3c;
        if (dist <= rDisc) {
          // Deep jade/emerald piece face
          color = 0x1f4537;
          if (dist <= rInnerRingOuter && dist >= rInnerRingInner) {
            color = 0xdcb957; // gold inner carved ring
          } else if (dist < rInnerRingInner) {
            // Minimalist gold palace cross + diamond mark
            const adx = Math.abs(dx), ady = Math.abs(dy);
            const stroke = n * 0.027;
            if ((adx < stroke && ady < n * 0.165) || (ady < stroke && adx < n * 0.165) ||
                (Math.abs(adx - ady) < stroke * 0.85 && adx < n * 0.12)) {
              color = 0xf2d984;
            }
          }
        }
      }
      data.writeUIntBE(color, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
