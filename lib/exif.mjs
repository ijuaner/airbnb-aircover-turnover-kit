/**
 * Zero-dependency offline photo EXIF & WhatsApp timestamp-stripping inspector
 * for Airbnb AirCover, VRBO, and Booking.com turnover evidence checks.
 */

function readAscii(view, start, maxLen) {
  const end = Math.min(view.byteLength, start + maxLen);
  let out = "";
  for (let i = start; i < end; i++) {
    const code = view.getUint8(i);
    if (code === 0) break;
    if (code >= 32 && code <= 126) {
      out += String.fromCharCode(code);
    }
  }
  return out.trim();
}

function detectFormat(bytes) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "JPEG";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "PNG";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "WebP";
  }
  if (
    bytes.length >= 12 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    if (["heic", "heix", "hevc", "mif1", "msf1", "heif"].includes(brand.toLowerCase())) {
      return "HEIC";
    }
  }
  return "Unknown";
}

function parsePngDimensions(view) {
  if (view.byteLength < 24) return { width: null, height: null };
  return {
    width: view.getUint32(16, false),
    height: view.getUint32(20, false),
  };
}

function emptyTags() {
  return {
    dateTimeOriginal: null,
    dateTimeDigitized: null,
    dateTimeModified: null,
    cameraMake: null,
    cameraModel: null,
    software: null,
    hasGpsTag: false,
  };
}

function parseTiffBlock(view, tiffStart) {
  const tags = emptyTags();
  if (tiffStart + 8 > view.byteLength) return tags;

  const byteOrder = view.getUint16(tiffStart, false);
  const littleEndian = byteOrder === 0x4949;
  if (!littleEndian && byteOrder !== 0x4d4d) return tags;
  if (view.getUint16(tiffStart + 2, littleEndian) !== 42) return tags;

  const ifd0Offset = view.getUint32(tiffStart + 4, littleEndian);
  const ifd0Start = tiffStart + ifd0Offset;
  if (ifd0Start + 2 > view.byteLength) return tags;

  const readStringEntry = (entryOffset) => {
    const type = view.getUint16(entryOffset + 2, littleEndian);
    const count = view.getUint32(entryOffset + 4, littleEndian);
    if (type !== 2 || count === 0 || count > 256) return null;
    if (count <= 4) {
      return readAscii(view, entryOffset + 8, count) || null;
    }
    const valueOffset = view.getUint32(entryOffset + 8, littleEndian);
    const absPos = tiffStart + valueOffset;
    if (absPos < tiffStart || absPos >= view.byteLength) return null;
    return readAscii(view, absPos, count) || null;
  };

  let exifIfdOffset = null;
  const numEntries = Math.min(view.getUint16(ifd0Start, littleEndian), 256);
  for (let i = 0; i < numEntries; i++) {
    const entry = ifd0Start + 2 + i * 12;
    if (entry + 12 > view.byteLength) break;
    const tag = view.getUint16(entry, littleEndian);
    if (tag === 0x010f) tags.cameraMake = readStringEntry(entry);
    else if (tag === 0x0110) tags.cameraModel = readStringEntry(entry);
    else if (tag === 0x0131) tags.software = readStringEntry(entry);
    else if (tag === 0x0132) tags.dateTimeModified = readStringEntry(entry);
    else if (tag === 0x8825) tags.hasGpsTag = true;
    else if (tag === 0x8769) exifIfdOffset = view.getUint32(entry + 8, littleEndian);
  }

  if (exifIfdOffset !== null && exifIfdOffset < view.byteLength) {
    const exifStart = tiffStart + exifIfdOffset;
    if (exifStart >= tiffStart && exifStart + 2 <= view.byteLength) {
      const exifEntries = Math.min(view.getUint16(exifStart, littleEndian), 256);
      for (let i = 0; i < exifEntries; i++) {
        const entry = exifStart + 2 + i * 12;
        if (entry + 12 > view.byteLength) break;
        const tag = view.getUint16(entry, littleEndian);
        if (tag === 0x9003) tags.dateTimeOriginal = readStringEntry(entry);
        else if (tag === 0x9004) tags.dateTimeDigitized = readStringEntry(entry);
      }
    }
  }

  return tags;
}

function findExifHeaderIndex(bytes, maxScanBytes = 262144) {
  const limit = Math.min(bytes.length - 6, maxScanBytes);
  for (let i = 0; i < limit; i++) {
    if (
      bytes[i] === 0x45 &&
      bytes[i + 1] === 0x78 &&
      bytes[i + 2] === 0x69 &&
      bytes[i + 3] === 0x66 &&
      bytes[i + 4] === 0x00 &&
      bytes[i + 5] === 0x00
    ) {
      return i;
    }
  }
  return -1;
}

function parseJpegMetadata(view) {
  let width = null;
  let height = null;
  let hasExifHeader = false;
  let tags = emptyTags();

  let offset = 2;
  while (offset + 4 <= view.byteLength) {
    if (view.getUint8(offset) !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = view.getUint8(offset + 1);
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    if (marker === 0xd9 || marker === 0xda) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      offset += 2;
      continue;
    }
    const segmentLength = view.getUint16(offset + 2, false);
    if (segmentLength < 2 || offset + 2 + segmentLength > view.byteLength) break;

    if (marker === 0xe1 && segmentLength >= 10) {
      const header = readAscii(view, offset + 4, 4);
      if (header === "Exif" && view.getUint16(offset + 8, false) === 0x0000) {
        hasExifHeader = true;
        const tiffView = new DataView(
          view.buffer,
          view.byteOffset + offset + 10,
          segmentLength - 8
        );
        tags = parseTiffBlock(tiffView, 0);
      }
    } else if (
      (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) &&
      segmentLength >= 7 &&
      width === null
    ) {
      height = view.getUint16(offset + 5, false);
      width = view.getUint16(offset + 7, false);
    }

    offset += 2 + segmentLength;
  }

  return { width, height, hasExifHeader, tags };
}

/**
 * Inspects a Buffer or Uint8Array for EXIF capture timestamp and messaging compression risks.
 */
export function inspectPhotoBytes(input, fileName = "photo.jpg") {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const format = detectFormat(bytes);

  let width = null;
  let height = null;
  let hasExifHeader = false;
  let tags = emptyTags();

  if (format === "JPEG") {
    const parsed = parseJpegMetadata(view);
    width = parsed.width;
    height = parsed.height;
    hasExifHeader = parsed.hasExifHeader;
    tags = parsed.tags;
  } else if (format === "HEIC" || format === "WebP") {
    const idx = findExifHeaderIndex(bytes);
    if (idx >= 0) {
      hasExifHeader = true;
      tags = parseTiffBlock(view, idx + 6);
    }
  } else if (format === "PNG") {
    const dims = parsePngDimensions(view);
    width = dims.width;
    height = dims.height;
  }

  if (format === "Unknown" || bytes.byteLength === 0) {
    return {
      fileName,
      fileSizeBytes: bytes.byteLength,
      format: "Unknown",
      width: null,
      height: null,
      ...emptyTags(),
      hasExifHeader: false,
      whatsappSuspected: false,
      verdict: "fail",
      verdictTitle: "Unrecognized or Damaged File",
      reasons: [
        "No valid JPEG, HEIC, PNG, or WebP header detected.",
        "Airbnb AirCover & VRBO require intact original camera photos.",
      ],
    };
  }

  const lowerName = fileName.toLowerCase();
  const whatsappNameMatch =
    /whatsapp|img-\d{8}-wa\d+/i.test(lowerName) || /messenger|mms|screenshot/i.test(lowerName);
  const maxDim = width && height ? Math.max(width, height) : null;
  const messagingResizeLikely =
    format === "JPEG" && !hasExifHeader && maxDim !== null && maxDim <= 1600;

  const originalTs = tags.dateTimeOriginal || tags.dateTimeDigitized;
  const hasCamera = Boolean(tags.cameraMake || tags.cameraModel);
  const whatsappSuspected = !(originalTs && hasCamera) && (whatsappNameMatch || messagingResizeLikely);

  const reasons = [];
  let verdict;
  let verdictTitle;

  if (originalTs && hasCamera) {
    verdict = "pass";
    verdictTitle = "Original Camera Timestamp Intact";
    reasons.push(`Original camera timestamp found: ${originalTs}`);
    reasons.push(
      `Camera device identified: ${[tags.cameraMake, tags.cameraModel].filter(Boolean).join(" ")}`
    );
    reasons.push(
      tags.hasGpsTag
        ? "Location tag is present."
        : "No location tag embedded (normal if camera location permission is off)."
    );
  } else if (originalTs || tags.dateTimeModified) {
    verdict = "warning";
    verdictTitle = "Partial Timestamp — Easy for Guests to Contest";
    if (originalTs) reasons.push(`Capture date found: ${originalTs}`);
    else reasons.push(`Only modified date found (${tags.dateTimeModified}); original capture date missing.`);
    if (!hasCamera) reasons.push("Camera make/model missing (often stripped on export or messaging).");
    if (format === "PNG") reasons.push("PNG files are usually screenshots rather than original camera photos.");
  } else {
    verdict = "fail";
    verdictTitle = "High Denial Risk — Original Camera Timestamp Stripped";
    reasons.push(
      hasExifHeader
        ? "Metadata header exists, but original capture timestamp was removed."
        : "Camera metadata block completely stripped (typical of WhatsApp, SMS/MMS, or screenshots)."
    );
    if (whatsappSuspected) {
      reasons.push("Filename or resized dimensions match standard WhatsApp/SMS compression.");
    }
    if (format === "PNG") {
      reasons.push("Screenshots saved as PNG do not carry original camera proof.");
    }
  }

  return {
    fileName,
    fileSizeBytes: bytes.byteLength,
    format,
    width,
    height,
    ...tags,
    hasExifHeader,
    whatsappSuspected,
    verdict,
    verdictTitle,
    reasons,
  };
}

/**
 * Generates deterministic synthetic JPEG fixtures for CLI demo and tests.
 */
export function buildDemoPhotoBytes(kind) {
  if (kind === "whatsapp_stripped") {
    const bytes = new Uint8Array([
      0xff, 0xd8,
      0xff, 0xe0, 0x00, 0x10,
      0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
      0xff, 0xc0, 0x00, 0x0b, 0x08,
      0x04, 0xb0,
      0x06, 0x40,
      0x01, 0x01, 0x11, 0x00,
      0xff, 0xd9,
    ]);
    return { bytes, fileName: "IMG-20261222-WA0014.jpg" };
  }

  const makeStr = "Apple\0";
  const modelStr = "iPhone 15 Pro\0";
  const dtStr = "2026:12:22 10:42:18\0";
  const tiffLen = 120;
  const tiff = new Uint8Array(tiffLen);
  const tv = new DataView(tiff.buffer);
  const writeStr = (off, s) => {
    for (let i = 0; i < s.length; i++) tiff[off + i] = s.charCodeAt(i);
  };

  tv.setUint16(0, 0x4949, false);
  tv.setUint16(2, 42, true);
  tv.setUint32(4, 8, true);

  tv.setUint16(8, 4, true);
  tv.setUint16(10, 0x010f, true);
  tv.setUint16(12, 2, true);
  tv.setUint32(14, makeStr.length, true);
  tv.setUint32(18, 62, true);

  tv.setUint16(22, 0x0110, true);
  tv.setUint16(24, 2, true);
  tv.setUint32(26, modelStr.length, true);
  tv.setUint32(30, 68, true);

  tv.setUint16(34, 0x8769, true);
  tv.setUint16(36, 4, true);
  tv.setUint32(38, 1, true);
  tv.setUint32(42, 82, true);

  tv.setUint16(46, 0x8825, true);
  tv.setUint16(48, 4, true);
  tv.setUint32(50, 1, true);
  tv.setUint32(54, 0, true);
  tv.setUint32(58, 0, true);

  writeStr(62, makeStr);
  writeStr(68, modelStr);

  tv.setUint16(82, 1, true);
  tv.setUint16(84, 0x9003, true);
  tv.setUint16(86, 2, true);
  tv.setUint32(88, dtStr.length, true);
  tv.setUint32(92, 100, true);
  tv.setUint32(96, 0, true);
  writeStr(100, dtStr);

  const app1PayloadLen = 6 + tiffLen;
  const app1SegmentLen = app1PayloadLen + 2;
  const sof0 = new Uint8Array([
    0xff, 0xc0, 0x00, 0x0b, 0x08,
    0x0b, 0xd0,
    0x0f, 0xc0,
    0x01, 0x01, 0x11, 0x00,
  ]);
  const bytes = new Uint8Array(2 + 4 + app1PayloadLen + sof0.length + 2);
  const ov = new DataView(bytes.buffer);
  bytes[0] = 0xff;
  bytes[1] = 0xd8;
  bytes[2] = 0xff;
  bytes[3] = 0xe1;
  ov.setUint16(4, app1SegmentLen, false);
  bytes.set([0x45, 0x78, 0x69, 0x66, 0x00, 0x00], 6);
  bytes.set(tiff, 12);
  bytes.set(sof0, 12 + tiffLen);
  bytes[bytes.length - 2] = 0xff;
  bytes[bytes.length - 1] = 0xd9;

  return { bytes, fileName: "IMG_4821_living_room_baseline.jpg" };
}
