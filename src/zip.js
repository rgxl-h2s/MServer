const encoder = new TextEncoder();

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function u16(view, offset, value) { view.setUint16(offset, value, true); }
function u32(view, offset, value) { view.setUint32(offset, value >>> 0, true); }
function join(parts) {
  const size = parts.reduce((total, part) => total + part.length, 0);
  const result = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

function dosDateTime(date) {
  const year = Math.max(1980, date.getFullYear());
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
    date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

export function createZip(entries, now = new Date()) {
  if (!Array.isArray(entries) || entries.length > 65535) throw new RangeError("ZIP entry count is not supported");
  const seen = new Set();
  const stamp = dosDateTime(now);
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const name = String(entry.name ?? "");
    if (!name || name.startsWith("/") || name.includes("\\") || name.split("/").includes("..")) {
      throw new TypeError(`Invalid ZIP entry path: ${name}`);
    }
    if (seen.has(name)) throw new TypeError(`Duplicate ZIP entry path: ${name}`);
    seen.add(name);
    const nameBytes = encoder.encode(name);
    const data = typeof entry.data === "string" ? encoder.encode(entry.data) : new Uint8Array(entry.data ?? []);
    const checksum = crc32(data);
    if (nameBytes.length > 65535 || data.length > 0xffffffff || offset > 0xffffffff) {
      throw new RangeError("ZIP64 archives are not supported");
    }

    const local = new Uint8Array(30 + nameBytes.length);
    const localView = new DataView(local.buffer);
    u32(localView, 0, 0x04034b50); u16(localView, 4, 20); u16(localView, 6, 0x0800);
    u16(localView, 8, 0); u16(localView, 10, stamp.time); u16(localView, 12, stamp.date);
    u32(localView, 14, checksum); u32(localView, 18, data.length); u32(localView, 22, data.length);
    u16(localView, 26, nameBytes.length); u16(localView, 28, 0); local.set(nameBytes, 30);
    localParts.push(local, data);

    const central = new Uint8Array(46 + nameBytes.length);
    const centralView = new DataView(central.buffer);
    const mode = entry.name.endsWith(".sh") ? 0o100755 : 0o100644;
    u32(centralView, 0, 0x02014b50); u16(centralView, 4, 0x0314); u16(centralView, 6, 20);
    u16(centralView, 8, 0x0800); u16(centralView, 10, 0); u16(centralView, 12, stamp.time);
    u16(centralView, 14, stamp.date); u32(centralView, 16, checksum);
    u32(centralView, 20, data.length); u32(centralView, 24, data.length);
    u16(centralView, 28, nameBytes.length); u16(centralView, 30, 0);
    u16(centralView, 32, 0); u16(centralView, 34, 0); u16(centralView, 36, 0);
    u32(centralView, 38, mode << 16); u32(centralView, 42, offset); central.set(nameBytes, 46);
    centralParts.push(central);
    offset += local.length + data.length;
  }

  const centralDirectory = join(centralParts);
  if (offset > 0xffffffff || centralDirectory.length > 0xffffffff) throw new RangeError("ZIP64 archives are not supported");
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  u32(endView, 0, 0x06054b50); u16(endView, 4, 0); u16(endView, 6, 0);
  u16(endView, 8, entries.length); u16(endView, 10, entries.length);
  u32(endView, 12, centralDirectory.length); u32(endView, 16, offset); u16(endView, 20, 0);
  return join([...localParts, centralDirectory, end]);
}
