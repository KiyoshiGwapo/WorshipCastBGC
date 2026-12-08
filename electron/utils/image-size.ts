/**
 * Minimal, dependency-free image dimension reader.
 *
 * Only the file header is parsed, so this is cheap enough to run on every import.
 * Returning `null` is always acceptable: the UI treats unknown dimensions as
 * "unknown" rather than failing the import.
 */
export interface ImageDimensions {
  width: number;
  height: number;
}

export function readImageSize(buffer: Buffer): ImageDimensions | null {
  if (buffer.length < 16) return null;
  try {
    if (buffer.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
      return readPng(buffer);
    }
    const magic3 = buffer.toString('ascii', 0, 3);
    if (magic3 === 'GIF') return readGif(buffer);
    if (buffer.toString('ascii', 0, 2) === 'BM') return readBmp(buffer);
    if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') {
      return readWebp(buffer);
    }
    if (buffer[0] === 0xff && buffer[1] === 0xd8) return readJpeg(buffer);
  } catch {
    return null;
  }
  return null;
}

function readPng(buffer: Buffer): ImageDimensions | null {
  if (buffer.toString('ascii', 12, 16) !== 'IHDR') return null;
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function readGif(buffer: Buffer): ImageDimensions | null {
  return { width: buffer.readUInt16LE(6), height: buffer.readUInt16LE(8) };
}

function readBmp(buffer: Buffer): ImageDimensions | null {
  return { width: buffer.readInt32LE(18), height: Math.abs(buffer.readInt32LE(22)) };
}

function readWebp(buffer: Buffer): ImageDimensions | null {
  const chunk = buffer.toString('ascii', 12, 16);
  if (chunk === 'VP8 ') {
    return { width: buffer.readUInt16LE(26) & 0x3fff, height: buffer.readUInt16LE(28) & 0x3fff };
  }
  if (chunk === 'VP8L') {
    const bits = buffer.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (chunk === 'VP8X') {
    return { width: buffer.readUIntLE(24, 3) + 1, height: buffer.readUIntLE(27, 3) + 1 };
  }
  return null;
}

function readJpeg(buffer: Buffer): ImageDimensions | null {
  let offset = 2;
  while (offset + 9 < buffer.length) {
    if (buffer[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = buffer[offset + 1];
    // Standalone markers have no length payload.
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    const length = buffer.readUInt16BE(offset + 2);
    const isStartOfFrame =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);
    if (isStartOfFrame) {
      return {
        height: buffer.readUInt16BE(offset + 5),
        width: buffer.readUInt16BE(offset + 7),
      };
    }
    offset += 2 + length;
  }
  return null;
}
