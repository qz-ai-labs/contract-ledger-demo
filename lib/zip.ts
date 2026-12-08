// 物件資料デモの xlsx.mjs と同じ無圧縮ZIP。ファイル名と中身はUTF-8で格納する。
const encoder = new TextEncoder();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function header(size: number, fields: readonly (readonly [number, number, 2 | 4])[]) {
  const bytes = new Uint8Array(size);
  const view = new DataView(bytes.buffer);
  for (const [offset, value, width] of fields) {
    if (width === 2) view.setUint16(offset, value, true);
    else view.setUint32(offset, value, true);
  }
  return bytes;
}

function concatenate(chunks: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const output = new Uint8Array(chunks.reduce((size, bytes) => size + bytes.length, 0));
  let offset = 0;
  for (const bytes of chunks) {
    output.set(bytes, offset);
    offset += bytes.length;
  }
  return output;
}

export function zipStore(files: Readonly<Record<string, string>>): Uint8Array<ArrayBuffer> {
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const filename = encoder.encode(name);
    const content = encoder.encode(text);
    const size = content.length;
    const crc = crc32(content);
    const local = header(30, [
      [0, 0x04034b50, 4], [4, 20, 2], [6, 0x800, 2], [12, 33, 2], [14, crc, 4],
      [18, size, 4], [22, size, 4], [26, filename.length, 2],
    ]);
    chunks.push(local, filename, content);
    central.push(header(46, [
      [0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x800, 2], [14, 33, 2], [16, crc, 4],
      [20, size, 4], [24, size, 4], [28, filename.length, 2], [42, offset, 4],
    ]), filename);
    offset += local.length + filename.length + size;
  }
  const directory = concatenate(central);
  const count = Object.keys(files).length;
  return concatenate([...chunks, directory, header(22, [
    [0, 0x06054b50, 4], [8, count, 2], [10, count, 2], [12, directory.length, 4], [16, offset, 4],
  ])]);
}
