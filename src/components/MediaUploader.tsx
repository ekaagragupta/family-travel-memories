"use client";

import { useRef, useState } from "react";
import {
  CheckCircle2,
  FolderPlus,
  ImagePlus,
  Loader2,
  RefreshCw,
  ShieldCheck,
  UploadCloud,
  X,
} from "lucide-react";
import { formatBytes } from "@/lib/format";
import type { Folder, MediaItem } from "@/lib/types";
import { useToast } from "./ToastContext";

interface UploadQueueEntry {
  localId: string;
  file: File;
  progress: number;
  status: "queued" | "uploading" | "processing" | "done" | "error";
  error?: string;
}

interface MediaUploaderProps {
  tripId: string;
  folders: Folder[];
  selectedFolderId: string | null;
  onFolderCreated: (folder: Folder) => void;
  onUploaded: (items: MediaItem[]) => void;
}

const CHUNK_SIZE = 2 * 1024 * 1024; // 2 MB chunks for resumable uploads
const CHUNK_THRESHOLD = 4 * 1024 * 1024; // Use chunked resumable upload for files >= 4 MB

export function MediaUploader({
  tripId,
  folders,
  selectedFolderId,
  onFolderCreated,
  onUploaded,
}: MediaUploaderProps) {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [targetFolderId, setTargetFolderId] = useState<string>(
    selectedFolderId || ""
  );
  const [batchCaption, setBatchCaption] = useState("");
  const [batchLocation, setBatchLocation] = useState("");
  const [queue, setQueue] = useState<UploadQueueEntry[]>([]);
  const [newFolderName, setNewFolderName] = useState("");
  const [creatingFolder, setCreatingFolder] = useState(false);

  const updateEntry = (
    localId: string,
    patch: Partial<UploadQueueEntry>
  ) => {
    setQueue((prev) =>
      prev.map((q) => (q.localId === localId ? { ...q, ...patch } : q))
    );
  };

  const uploadSingleFile = async (
    entry: UploadQueueEntry,
    folderIdToUse: string
  ) => {
    const { localId, file } = entry;
    updateEntry(localId, { status: "uploading", progress: 5, error: undefined });

    try {
      if (file.size < CHUNK_THRESHOLD) {
        // Direct multipart upload with XHR for real progress events
        const form = new FormData();
        form.append("tripId", tripId);
        if (folderIdToUse) form.append("folderId", folderIdToUse);
        if (batchCaption.trim()) form.append("caption", batchCaption.trim());
        if (batchLocation.trim())
          form.append("locationName", batchLocation.trim());
        form.append("files", file, file.name);

        const item = await new Promise<MediaItem>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open("POST", "/api/media/upload");
          xhr.upload.onprogress = (ev) => {
            if (ev.lengthComputable) {
              const pct = Math.min(92, Math.round((ev.loaded / ev.total) * 90));
              updateEntry(localId, { progress: pct });
            }
          };
          xhr.onload = () => {
            try {
              const json = JSON.parse(xhr.responseText) as {
                items?: MediaItem[];
                error?: string;
              };
              if (xhr.status >= 200 && xhr.status < 300 && json.items?.[0]) {
                resolve(json.items[0]);
              } else {
                reject(new Error(json.error || `Upload failed (${xhr.status})`));
              }
            } catch {
              reject(new Error("Invalid server response"));
            }
          };
          xhr.onerror = () => reject(new Error("Network error during upload"));
          xhr.send(form);
        });

        updateEntry(localId, { status: "done", progress: 100 });
        onUploaded([item]);
        return;
      }

      // Resumable chunked upload for large photos & videos
      const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
      const initRes = await fetch("/api/media/upload/init", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tripId,
          folderId: folderIdToUse || null,
          originalFilename: file.name,
          mimeType: file.type,
          totalSize: file.size,
          totalChunks,
        }),
      });
      const initJson = (await initRes.json()) as {
        uploadId?: string;
        error?: string;
      };
      if (!initRes.ok || !initJson.uploadId) {
        throw new Error(initJson.error || "Could not start upload session.");
      }

      const uploadId = initJson.uploadId;

      for (let i = 0; i < totalChunks; i++) {
        const start = i * CHUNK_SIZE;
        const end = Math.min(file.size, start + CHUNK_SIZE);
        const chunkBlob = file.slice(start, end);

        let chunkOk = false;
        let lastErr = "";
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            const chunkRes = await fetch(
              `/api/media/upload/chunk?uploadId=${encodeURIComponent(
                uploadId
              )}&chunkIndex=${i}`,
              {
                method: "PUT",
                body: chunkBlob,
              }
            );
            if (chunkRes.ok) {
              chunkOk = true;
              break;
            }
            const errData = (await chunkRes.json()) as { error?: string };
            lastErr = errData.error || `Chunk ${i + 1} failed`;
          } catch (e) {
            lastErr = e instanceof Error ? e.message : "Network error";
          }
        }
        if (!chunkOk) {
          throw new Error(lastErr || `Chunk ${i + 1} failed after retries.`);
        }
        updateEntry(localId, {
          progress: Math.round(((i + 1) / totalChunks) * 90),
        });
      }

      updateEntry(localId, { status: "processing", progress: 95 });
      const completeRes = await fetch("/api/media/upload/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uploadId,
          caption: batchCaption.trim(),
          locationName: batchLocation.trim(),
        }),
      });
      const completeJson = (await completeRes.json()) as {
        item?: MediaItem;
        error?: string;
      };
      if (!completeRes.ok || !completeJson.item) {
        throw new Error(
          completeJson.error || "Failed to assemble original file."
        );
      }

      updateEntry(localId, { status: "done", progress: 100 });
      onUploaded([completeJson.item]);
    } catch (err) {
      updateEntry(localId, {
        status: "error",
        error: err instanceof Error ? err.message : "Upload failed",
      });
    }
  };

  const handleFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const folderToUse = targetFolderId || selectedFolderId || "";
    const newEntries: UploadQueueEntry[] = files.map((file) => ({
      localId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      progress: 0,
      status: "queued",
    }));

    setQueue((prev) => [...newEntries, ...prev]);

    // Upload concurrently in batches of 2 so large videos & photo batches fly without overwhelming browser connections
    const concurrency = 2;
    let idx = 0;
    const workers = Array.from({ length: concurrency }).map(async () => {
      while (idx < newEntries.length) {
        const current = newEntries[idx++];
        await uploadSingleFile(current, folderToUse);
      }
    });
    await Promise.all(workers);
  };

  const handleCreateQuickFolder = async () => {
    const name = newFolderName.trim();
    if (!name) return;
    setCreatingFolder(true);
    try {
      const res = await fetch(`/api/trips/${tripId}/folders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = (await res.json()) as { folder?: Folder; error?: string };
      if (!res.ok || !data.folder) {
        showToast(data.error || "Could not create subfolder.", "error");
        return;
      }
      onFolderCreated(data.folder);
      setTargetFolderId(data.folder.id);
      setNewFolderName("");
      showToast(`Created subfolder "${data.folder.name}"`);
    } finally {
      setCreatingFolder(false);
    }
  };

  return (
    <div className="rounded-3xl bg-white border border-[#EADFD3] p-5 sm:p-6 scrapbook-shadow space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-xl font-semibold text-[#2D2420] flex items-center gap-2">
            <ImagePlus className="w-5 h-5 text-[#B85466]" />
            Add Photos &amp; Videos
          </h3>
          <p className="text-xs text-[#6E5E55] mt-0.5 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#476E53] shrink-0" />
            <span>
              <strong>Original Quality Preserved:</strong> zero resizing, zero
              compression, original EXIF &amp; 4K video kept intact.
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={targetFolderId || selectedFolderId || ""}
            onChange={(e) => setTargetFolderId(e.target.value)}
            className="rounded-xl border border-[#E6D9CC] bg-[#FDFBF7] px-3 py-2 text-xs font-medium text-[#2D2420] focus:outline-none focus:ring-2 focus:ring-[#E59AA7]"
          >
            <option value="">Upload to: General Trip Album</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                Folder: {f.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="New folder name..."
              className="w-36 rounded-xl border border-[#E6D9CC] bg-[#FDFBF7] px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#9EC1A8]"
            />
            <button
              type="button"
              onClick={handleCreateQuickFolder}
              disabled={creatingFolder || !newFolderName.trim()}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#DCEADF] hover:bg-[#CCE0D0] text-[#375942] text-xs font-semibold transition cursor-pointer disabled:opacity-50"
            >
              <FolderPlus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
        </div>
      </div>

      {/* Optional batch metadata */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input
          type="text"
          value={batchCaption}
          onChange={(e) => setBatchCaption(e.target.value)}
          placeholder="Optional caption for this batch (e.g. Sunset at Baga Beach)"
          className="rounded-xl border border-[#EAE0D5] bg-[#FDFBF7] px-3.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#E59AA7]"
        />
        <input
          type="text"
          value={batchLocation}
          onChange={(e) => setBatchLocation(e.target.value)}
          placeholder="Optional spot / location tag (e.g. North Goa)"
          className="rounded-xl border border-[#EAE0D5] bg-[#FDFBF7] px-3.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#E59AA7]"
        />
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files?.length) {
            void handleFiles(e.dataTransfer.files);
          }
        }}
        onClick={() => fileInputRef.current?.click()}
        className={`rounded-2xl border-2 border-dashed p-7 text-center transition cursor-pointer ${
          dragging
            ? "border-[#D97A88] bg-[#FDF2F4]"
            : "border-[#DFD2C5] bg-[#FAF5EE]/65 hover:border-[#D97A88]/70 hover:bg-[#FDF2F4]/40"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,video/*,.heic,.heif,.dng,.mov,.mp4,.mkv,.avi"
          onChange={(e) => {
            if (e.target.files?.length) {
              void handleFiles(e.target.files);
              e.target.value = "";
            }
          }}
          className="hidden"
        />
        <div className="w-12 h-12 rounded-2xl bg-[#F8E1E5] text-[#B85466] flex items-center justify-center mx-auto mb-3">
          <UploadCloud className="w-6 h-6" />
        </div>
        <p className="text-sm font-semibold text-[#2D2420]">
          Drag &amp; drop photos or videos here, or{" "}
          <span className="text-[#B85466] underline">browse files</span>
        </p>
        <p className="text-xs text-[#8C7B72] mt-1">
          Select entire batches at once (JPG, PNG, HEIC, RAW, MP4, MOV, MKV).
          Large videos upload cleanly in resumable chunks.
        </p>
      </div>

      {/* Upload Queue Progress */}
      {queue.length > 0 && (
        <div className="space-y-2 pt-1 max-h-60 overflow-y-auto pr-1">
          <div className="flex items-center justify-between text-xs text-[#6E5E55]">
            <span className="font-semibold">
              Upload Activity ({queue.filter((q) => q.status === "done").length}/
              {queue.length} complete)
            </span>
            {queue.every((q) => q.status === "done") && (
              <button
                type="button"
                onClick={() => setQueue([])}
                className="text-[#8C7B72] hover:text-[#2D2420] cursor-pointer"
              >
                Clear list
              </button>
            )}
          </div>
          {queue.map((entry) => (
            <div
              key={entry.localId}
              className="rounded-xl border border-[#EDE2D6] bg-[#FDFBF7] px-3.5 py-2.5 flex items-center gap-3"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#2D2420] truncate">
                    {entry.file.name}
                  </span>
                  <span className="text-[#8C7B72] shrink-0">
                    {formatBytes(entry.file.size)}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#EFE4D4] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      entry.status === "error"
                        ? "bg-[#C75467]"
                        : entry.status === "done"
                          ? "bg-[#5F856B]"
                          : "bg-[#D97A88]"
                    }`}
                    style={{ width: `${entry.progress}%` }}
                  />
                </div>
                {entry.error && (
                  <p className="text-[11px] text-[#B8475A] mt-1">
                    {entry.error}
                  </p>
                )}
              </div>

              <div className="shrink-0 flex items-center gap-1.5">
                {entry.status === "uploading" || entry.status === "processing" ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#8C7B72]">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D97A88]" />
                    {entry.status === "processing" ? "Preview..." : `${entry.progress}%`}
                  </span>
                ) : entry.status === "done" ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#476E53]">
                    <CheckCircle2 className="w-4 h-4" />
                    Original saved
                  </span>
                ) : entry.status === "error" ? (
                  <button
                    type="button"
                    onClick={() =>
                      void uploadSingleFile(
                        entry,
                        targetFolderId || selectedFolderId || ""
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FBE5E8] text-[#B8475A] text-[11px] font-semibold cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" /> Retry
                  </button>
                ) : (
                  <span className="text-[11px] text-[#8C7B72]">Queued</span>
                )}
                {entry.status !== "uploading" && entry.status !== "processing" && (
                  <button
                    type="button"
                    onClick={() =>
                      setQueue((prev) =>
                        prev.filter((q) => q.localId !== entry.localId)
                      )
                    }
                    className="p-1 text-[#A4948B] hover:text-[#2D2420] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
