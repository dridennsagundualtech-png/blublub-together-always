/**
 * A tiny ZIP writer for "Download everything": files are stored as they are (photos are already
 * compressed), written out one after another through a sink, so nothing large is held at once.
 * Plain ZIP (no ZIP64), which is fine below 4 GB; names are UTF-8.
 */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(data: Uint8Array) {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function dosTime(d: Date) {
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { time, date };
}

type Entry = {
  name: Uint8Array;
  crc: number;
  size: number;
  offset: number;
  time: number;
  date: number;
};

export class ZipWriter {
  private entries: Entry[] = [];
  private offset = 0;
  private names = new Set<string>();

  constructor(private sink: (chunk: Uint8Array) => Promise<void>) {}

  /** A unique path inside the zip ("photos/beach.jpg", then "photos/beach (2).jpg"). */
  uniqueName(path: string) {
    let name = path;
    for (let i = 2; this.names.has(name); i++) {
      name = path.replace(/(\.[^./]+)?$/, (ext) => ` (${i})${ext}`);
    }
    this.names.add(name);
    return name;
  }

  /** Adds a file; `reserved`: the path already came from uniqueName(). */
  async add(path: string, data: Uint8Array | string, when = new Date(), reserved = false) {
    const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
    const name = new TextEncoder().encode(reserved ? path : this.uniqueName(path));
    const crc = crc32(bytes);
    const { time, date } = dosTime(when);
    const head = new DataView(new ArrayBuffer(30));
    head.setUint32(0, 0x04034b50, true);
    head.setUint16(4, 20, true);
    head.setUint16(6, 0x0800, true); // names are UTF-8
    head.setUint16(8, 0, true); // stored
    head.setUint16(10, time, true);
    head.setUint16(12, date, true);
    head.setUint32(14, crc, true);
    head.setUint32(18, bytes.length, true);
    head.setUint32(22, bytes.length, true);
    head.setUint16(26, name.length, true);
    head.setUint16(28, 0, true);
    this.entries.push({ name, crc, size: bytes.length, offset: this.offset, time, date });
    await this.sink(new Uint8Array(head.buffer));
    await this.sink(name);
    await this.sink(bytes);
    this.offset += 30 + name.length + bytes.length;
  }

  async finish() {
    const start = this.offset;
    let size = 0;
    for (const e of this.entries) {
      const v = new DataView(new ArrayBuffer(46));
      v.setUint32(0, 0x02014b50, true);
      v.setUint16(4, 20, true);
      v.setUint16(6, 20, true);
      v.setUint16(8, 0x0800, true);
      v.setUint16(10, 0, true);
      v.setUint16(12, e.time, true);
      v.setUint16(14, e.date, true);
      v.setUint32(16, e.crc, true);
      v.setUint32(20, e.size, true);
      v.setUint32(24, e.size, true);
      v.setUint16(28, e.name.length, true);
      v.setUint32(42, e.offset, true);
      await this.sink(new Uint8Array(v.buffer));
      await this.sink(e.name);
      size += 46 + e.name.length;
    }
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, this.entries.length, true);
    end.setUint16(10, this.entries.length, true);
    end.setUint32(12, size, true);
    end.setUint32(16, start, true);
    await this.sink(new Uint8Array(end.buffer));
  }
}
