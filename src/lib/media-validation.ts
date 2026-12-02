import sharp from "sharp";

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_AUDIO_BYTES = 20 * 1024 * 1024;
export const MAX_MEDIA_REQUEST_BYTES = MAX_AUDIO_BYTES + 128 * 1024;
export const MAX_PROJECT_MEDIA_BYTES = 100 * 1024 * 1024;
export const MAX_PROJECT_IMAGES = 12;

export class MediaValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MediaValidationError";
  }
}

export interface PreparedMedia {
  buffer: Buffer;
  contentType: string;
  extension: string;
  bytes: number;
  width: number | null;
  height: number | null;
  originalFilename: string;
}

function isJpeg(buffer: Buffer) {
  return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
}

function isPng(buffer: Buffer) {
  return buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
}

function isWebp(buffer: Buffer) {
  return buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
}

function detectAudio(buffer: Buffer) {
  if (buffer.length >= 3 && buffer.toString("ascii", 0, 3) === "ID3") {
    return { contentType: "audio/mpeg", extension: "mp3" };
  }
  if (buffer.length >= 2 && buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0) {
    return { contentType: "audio/mpeg", extension: "mp3" };
  }
  if (buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WAVE") {
    return { contentType: "audio/wav", extension: "wav" };
  }
  if (buffer.length >= 4 && buffer.toString("ascii", 0, 4) === "OggS") {
    return { contentType: "audio/ogg", extension: "ogg" };
  }
  return null;
}

export function sanitizeOriginalFilename(name: string) {
  const normalized = name
    .normalize("NFC")
    .replace(/[\\/\u0000-\u001f\u007f]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
  return (normalized || "tep-khong-ten").slice(0, 255);
}

export function assertMultipartRequestSize(request: Request) {
  const header = request.headers.get("content-length");
  const bytes = header ? Number(header) : Number.NaN;
  if (!Number.isFinite(bytes) || bytes <= 0) {
    throw new MediaValidationError("Không xác định được kích thước tệp tải lên.");
  }
  if (bytes > MAX_MEDIA_REQUEST_BYTES) {
    throw new MediaValidationError("Tệp vượt quá giới hạn tải lên cho phép.");
  }
}

export async function prepareImage(file: File): Promise<PreparedMedia> {
  if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
    throw new MediaValidationError("Ảnh phải nhỏ hơn hoặc bằng 8 MB.");
  }
  const input = Buffer.from(await file.arrayBuffer());
  if (!isJpeg(input) && !isPng(input) && !isWebp(input)) {
    throw new MediaValidationError("Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP hợp lệ.");
  }

  try {
    const output = await sharp(input, { failOn: "warning", limitInputPixels: 40_000_000 })
      .rotate()
      .resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82, effort: 4 })
      .toBuffer({ resolveWithObject: true });
    if (!output.info.width || !output.info.height) {
      throw new MediaValidationError("Không đọc được kích thước ảnh.");
    }
    return {
      buffer: output.data,
      contentType: "image/webp",
      extension: "webp",
      bytes: output.data.byteLength,
      width: output.info.width,
      height: output.info.height,
      originalFilename: sanitizeOriginalFilename(file.name),
    };
  } catch (error) {
    if (error instanceof MediaValidationError) throw error;
    throw new MediaValidationError("Ảnh bị lỗi hoặc có nội dung không an toàn.");
  }
}

export async function prepareAudio(file: File): Promise<PreparedMedia> {
  if (file.size <= 0 || file.size > MAX_AUDIO_BYTES) {
    throw new MediaValidationError("Nhạc nền phải nhỏ hơn hoặc bằng 20 MB.");
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = detectAudio(buffer);
  if (!detected) {
    throw new MediaValidationError("Chỉ chấp nhận tệp MP3, WAV hoặc Ogg hợp lệ.");
  }
  return {
    buffer,
    contentType: detected.contentType,
    extension: detected.extension,
    bytes: buffer.byteLength,
    width: null,
    height: null,
    originalFilename: sanitizeOriginalFilename(file.name),
  };
}
