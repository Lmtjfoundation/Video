// The few parts of Node's Buffer and zlib that the spreadsheet writer needs.
export class Buffer extends Uint8Array {
  static alloc(n) { return new Buffer(n); }
  static from(v) { return new Buffer(typeof v === 'string' ? new TextEncoder().encode(v) : v); }
  static concat(list) { const out = new Buffer(list.reduce((n, b) => n + b.length, 0)); let at = 0; for (const b of list) { out.set(b, at); at += b.length; } return out; }
  writeUInt32LE(v, at) { new DataView(this.buffer).setUint32(at, v, true); }
  writeUInt16LE(v, at) { new DataView(this.buffer).setUint16(at, v, true); }
  copy(to, at, from, end) { to.set(this.slice(from, end), at); }
}
export function crc32(data) { let c = ~0; for (const b of data) { c ^= b; for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; }
