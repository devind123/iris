import { inflateRawSync } from "node:zlib";

const END = 0x06054b50, ENTRY = 0x02014b50, STORED = 0, DEFLATED = 8;

/** Checks that a zip, which is what an .xlsx is, stays under a size once unpacked. It really
    unpacks each part, because the sizes a zip gives for itself can be made up. */
export function unpacksWithin(bytes: Uint8Array, limit: number): boolean {
  const zip = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = zip.length - 22;
  while (end >= 0 && zip.readUInt32LE(end) !== END) end--;
  if (end < 0) return false;
  let at = zip.readUInt32LE(end + 16);
  let left = limit;
  for (let n = zip.readUInt16LE(end + 10); n > 0; n--) {
    if (zip.readUInt32LE(at) !== ENTRY) return false;
    const method = zip.readUInt16LE(at + 10);
    const packed = zip.readUInt32LE(at + 20);
    const header = zip.readUInt32LE(at + 42);
    const start = header + 30 + zip.readUInt16LE(header + 26) + zip.readUInt16LE(header + 28);
    if (method === STORED) left -= packed;
    else if (method === DEFLATED) {
      try {
        left -= inflateRawSync(zip.subarray(start, start + packed), { maxOutputLength: Math.max(1, left) }).length;
      } catch {
        return false;
      }
    } else return false;
    if (left < 0) return false;
    at += 46 + zip.readUInt16LE(at + 28) + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  return true;
}
