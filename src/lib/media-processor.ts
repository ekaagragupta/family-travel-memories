import { execFile } from "child_process";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { promisify } from "util";
import exifr from "exifr";
import sharp from "sharp";
import type { MediaType } from "./types";

const execFileAsync = promisify(execFile);

function resolveBinary(name: string): string {
  if (name === "ffmpeg") {
    if (fs.existsSync("/opt/homebrew/bin/ffmpeg")) return "/opt/homebrew/bin/ffmpeg";
    if (fs.existsSync("/usr/local/bin/ffmpeg")) return "/usr/local/bin/ffmpeg";
    return "ffmpeg";
  }
  if (name === "ffprobe") {
    if (fs.existsSync("/opt/homebrew/bin/ffprobe")) return "/opt/homebrew/bin/ffprobe";
    if (fs.existsSync("/usr/local/bin/ffprobe")) return "/usr/local/bin/ffprobe";
    return "ffprobe";
  }
  return name;
}

export function sanitizeFilename(filename: string): string {
  const base = path.basename(filename).replace(/[^\w.\-() ]+/g, "_").trim();
  return base || "memory_file";
}

export function detectMediaType(
  mimeType: string,
  filename: string
): MediaType | null {
  const lowerMime = (mimeType || "").toLowerCase();
  const ext = path.extname(filename).toLowerCase();

  if (lowerMime.startsWith("image/")) return "image";
  if (lowerMime.startsWith("video/")) return "video";

  const imageExts = new Set([
    ".jpg",
    ".jpeg",
    ".png",
    ".webp",
    ".gif",
    ".heic",
    ".heif",
    ".avif",
    ".tiff",
    ".tif",
    ".bmp",
    ".dng",
    ".cr2",
    ".nef",
    ".arw",
  ]);
  const videoExts = new Set([
    ".mp4",
    ".mov",
    ".m4v",
    ".webm",
    ".mkv",
    ".avi",
    ".3gp",
    ".mts",
  ]);

  if (imageExts.has(ext)) return "image";
  if (videoExts.has(ext)) return "video";
  return null;
}

export function inferMimeType(filename: string, providedMime?: string): string {
  if (providedMime && providedMime !== "application/octet-stream") {
    return providedMime;
  }
  const ext = path.extname(filename).toLowerCase();
  const map: Record<string, string> = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".heic": "image/heic",
    ".heif": "image/heif",
    ".avif": "image/avif",
    ".tiff": "image/tiff",
    ".tif": "image/tiff",
    ".bmp": "image/bmp",
    ".mp4": "video/mp4",
    ".mov": "video/quicktime",
    ".m4v": "video/x-m4v",
    ".webm": "video/webm",
    ".mkv": "video/x-matroska",
    ".avi": "video/x-msvideo",
  };
  return map[ext] || "application/octet-stream";
}

export async function computeFileSha256(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash("sha256");
    const stream = fs.createReadStream(filePath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("end", () => resolve(hash.digest("hex")));
    stream.on("error", reject);
  });
}

export interface ExtractedMediaMetadata {
  width: number | null;
  height: number | null;
  duration_seconds: number | null;
  fps: string | null;
  codec: string | null;
  taken_at: string | null;
  latitude: number | null;
  longitude: number | null;
  exif: Record<string, unknown>;
  previewCreated: boolean;
}

/**
 * Inspects the untouched original file and generates a separate preview thumbnail.
 * NEVER modifies or compresses the original file at `originalPath`.
 */
export async function processOriginalMedia(
  originalPath: string,
  previewPath: string,
  mediaType: MediaType
): Promise<ExtractedMediaMetadata> {
  const result: ExtractedMediaMetadata = {
    width: null,
    height: null,
    duration_seconds: null,
    fps: null,
    codec: null,
    taken_at: null,
    latitude: null,
    longitude: null,
    exif: {},
    previewCreated: false,
  };

  const previewDir = path.dirname(previewPath);
  if (!fs.existsSync(previewDir)) {
    fs.mkdirSync(previewDir, { recursive: true });
  }

  if (mediaType === "image") {
    try {
      const exifData = await exifr.parse(originalPath, {
        tiff: true,
        exif: true,
        gps: true,
      });
      if (exifData) {
        const cleanExif: Record<string, unknown> = {};
        if (exifData.Make) cleanExif.make = String(exifData.Make);
        if (exifData.Model) cleanExif.model = String(exifData.Model);
        if (exifData.LensModel) cleanExif.lens = String(exifData.LensModel);
        if (exifData.ISO) cleanExif.iso = Number(exifData.ISO);
        if (exifData.FNumber) cleanExif.aperture = `f/${exifData.FNumber}`;
        if (exifData.FocalLength)
          cleanExif.focalLength = `${Math.round(Number(exifData.FocalLength))}mm`;
        if (exifData.ExposureTime) {
          const exp = Number(exifData.ExposureTime);
          cleanExif.shutter =
            exp < 1 && exp > 0 ? `1/${Math.round(1 / exp)}s` : `${exp}s`;
        }
        result.exif = cleanExif;

        const dt = exifData.DateTimeOriginal || exifData.CreateDate;
        if (dt instanceof Date && !Number.isNaN(dt.getTime())) {
          result.taken_at = dt.toISOString();
        }
        if (
          typeof exifData.latitude === "number" &&
          typeof exifData.longitude === "number"
        ) {
          result.latitude = exifData.latitude;
          result.longitude = exifData.longitude;
        }
      }
    } catch {
      // EXIF parsing is optional; continue safely
    }

    try {
      const img = sharp(originalPath);
      const meta = await img.metadata();
      result.width = meta.width ?? null;
      result.height = meta.height ?? null;

      await sharp(originalPath)
        .rotate()
        .resize({ width: 1100, height: 1100, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 84 })
        .toFile(previewPath);
      result.previewCreated = true;
    } catch {
      // Fallback: if sharp cannot decode (e.g. specialized RAW), previewCreated remains false
      // and the preview route safely falls back or shows format placeholder.
    }
    return result;
  }

  // Video processing (read-only inspection with ffprobe + poster frame extraction with ffmpeg)
  try {
    const ffprobe = resolveBinary("ffprobe");
    const { stdout } = await execFileAsync(ffprobe, [
      "-v",
      "quiet",
      "-print_format",
      "json",
      "-show_format",
      "-show_streams",
      originalPath,
    ]);
    const parsed = JSON.parse(stdout) as {
      format?: { duration?: string; tags?: { creation_time?: string } };
      streams?: Array<{
        codec_type?: string;
        codec_name?: string;
        width?: number;
        height?: number;
        r_frame_rate?: string;
      }>;
    };

    const videoStream = parsed.streams?.find((s) => s.codec_type === "video");
    if (videoStream) {
      result.width = videoStream.width ?? null;
      result.height = videoStream.height ?? null;
      result.codec = videoStream.codec_name ?? null;
      if (videoStream.r_frame_rate && videoStream.r_frame_rate.includes("/")) {
        const [num, den] = videoStream.r_frame_rate.split("/").map(Number);
        if (den > 0 && num > 0) {
          result.fps = (num / den).toFixed(2).replace(/\.00$/, "");
        }
      }
    }
    if (parsed.format?.duration) {
      const dur = Number(parsed.format.duration);
      if (!Number.isNaN(dur)) result.duration_seconds = dur;
    }
    if (parsed.format?.tags?.creation_time) {
      const d = new Date(parsed.format.tags.creation_time);
      if (!Number.isNaN(d.getTime())) result.taken_at = d.toISOString();
    }
  } catch {
    // ffprobe unavailable or non-standard container
  }

  try {
    const ffmpeg = resolveBinary("ffmpeg");
    const seekTime =
      result.duration_seconds && result.duration_seconds > 1.5 ? "00:00:01" : "00:00:00";
    await execFileAsync(ffmpeg, [
      "-y",
      "-ss",
      seekTime,
      "-i",
      originalPath,
      "-vframes",
      "1",
      "-vf",
      "scale='min(960,iw)':-2",
      "-q:v",
      "3",
      previewPath,
    ]);
    if (fs.existsSync(previewPath)) {
      result.previewCreated = true;
    }
  } catch {
    // Poster generation failed; original video still completely preserved
  }

  return result;
}
