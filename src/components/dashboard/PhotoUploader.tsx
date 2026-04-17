"use client";

import { useState, useCallback, useRef } from "react";

interface Photo {
  id: string;
  url: string;
  key: string;
  sortOrder: number;
}

export default function PhotoUploader({
  listingId,
  photos: initialPhotos,
  onPhotosChange,
}: {
  listingId: string;
  photos: Photo[];
  onPhotosChange?: (photos: Photo[]) => void;
}) {
  const [photos, setPhotos] = useState<Photo[]>(initialPhotos);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [reordering, setReordering] = useState(false);

  // Drag-to-reorder state
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const dragCounter = useRef(0);

  const updatePhotos = (newPhotos: Photo[]) => {
    setPhotos(newPhotos);
    onPhotosChange?.(newPhotos);
  };

  const uploadFiles = useCallback(
    async (files: FileList | File[]) => {
      if (photos.length + files.length > 15) {
        alert("Maximum 15 photos per listing");
        return;
      }

      setUploading(true);
      const formData = new FormData();
      Array.from(files).forEach((file) => formData.append("photos", file));

      try {
        const res = await fetch(`/api/listings/${listingId}/photos`, {
          method: "POST",
          body: formData,
        });

        if (res.ok) {
          const newPhotos = await res.json();
          updatePhotos([...photos, ...newPhotos]);
        } else {
          const data = await res.json();
          alert(data.error || "Upload failed");
        }
      } catch {
        alert("Upload failed");
      } finally {
        setUploading(false);
      }
    },
    [photos, listingId]
  );

  async function handleDelete(photoId: string) {
    const res = await fetch(
      `/api/listings/${listingId}/photos/${photoId}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      updatePhotos(photos.filter((p) => p.id !== photoId));
    }
  }

  function handleFileDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files.length > 0) {
      uploadFiles(e.dataTransfer.files);
    }
  }

  // ── Drag-to-reorder handlers ──

  function handleReorderDragStart(e: React.DragEvent, idx: number) {
    setDragIdx(idx);
    e.dataTransfer.effectAllowed = "move";
    // Set a tiny transparent drag image
    const ghost = document.createElement("div");
    ghost.style.width = "1px";
    ghost.style.height = "1px";
    ghost.style.opacity = "0";
    document.body.appendChild(ghost);
    e.dataTransfer.setDragImage(ghost, 0, 0);
    setTimeout(() => document.body.removeChild(ghost), 0);
  }

  function handleReorderDragEnter(idx: number) {
    dragCounter.current++;
    setOverIdx(idx);
  }

  function handleReorderDragLeave() {
    dragCounter.current--;
    if (dragCounter.current === 0) {
      setOverIdx(null);
    }
  }

  function handleReorderDragOver(e: React.DragEvent) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }

  async function handleReorderDrop(e: React.DragEvent, dropIdx: number) {
    e.preventDefault();
    dragCounter.current = 0;

    if (dragIdx === null || dragIdx === dropIdx) {
      setDragIdx(null);
      setOverIdx(null);
      return;
    }

    // Reorder locally
    const reordered = [...photos];
    const [moved] = reordered.splice(dragIdx, 1);
    reordered.splice(dropIdx, 0, moved);

    // Update sort orders
    const withOrder = reordered.map((p, i) => ({ ...p, sortOrder: i }));
    updatePhotos(withOrder);
    setDragIdx(null);
    setOverIdx(null);

    // Persist to server
    setReordering(true);
    try {
      await fetch(`/api/listings/${listingId}/photos`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order: withOrder.map((p) => p.id),
        }),
      });
    } catch {
      // Silently fail — order is still correct locally
    } finally {
      setReordering(false);
    }
  }

  function handleReorderDragEnd() {
    setDragIdx(null);
    setOverIdx(null);
    dragCounter.current = 0;
  }

  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <h3 className="text-[11px] font-semibold text-gray-400 uppercase tracking-widest">
          Photos
        </h3>
        <span className="text-[10px] text-gray-300 font-medium">
          {photos.length}/15
        </span>
        {reordering && (
          <svg className="animate-spin h-3 w-3 text-gray-300" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
        )}
      </div>

      {/* Drop zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleFileDrop}
        className={`border-2 border-dashed rounded-2xl p-8 text-center transition ${
          dragOver
            ? "border-indigo-300 bg-indigo-50/50"
            : "border-gray-200 hover:border-gray-300"
        }`}
      >
        <input
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => e.target.files && uploadFiles(e.target.files)}
          className="hidden"
          id="photo-upload"
          disabled={uploading}
        />
        <label
          htmlFor="photo-upload"
          className="cursor-pointer"
        >
          {uploading ? (
            <div className="flex items-center justify-center gap-2 text-[13px] text-indigo-600">
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Uploading...
            </div>
          ) : (
            <div>
              <svg className="w-8 h-8 text-gray-300 mx-auto mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <p className="text-[13px] text-gray-500">
                <span className="text-gray-900 font-semibold">Click to upload</span>{" "}
                or drag and drop
              </p>
              <p className="text-[11px] text-gray-300 mt-1">
                JPG, PNG, WebP up to 10MB each
              </p>
            </div>
          )}
        </label>
      </div>

      {/* Photo grid — drag to reorder */}
      {photos.length > 0 && (
        <>
          {photos.length > 1 && (
            <p className="text-[10px] text-gray-300 mt-3 mb-1 flex items-center gap-1">
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
              </svg>
              Drag to reorder
            </p>
          )}
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3 mt-2">
            {photos.map((photo, idx) => (
              <div
                key={photo.id}
                draggable
                onDragStart={(e) => handleReorderDragStart(e, idx)}
                onDragEnter={() => handleReorderDragEnter(idx)}
                onDragLeave={handleReorderDragLeave}
                onDragOver={handleReorderDragOver}
                onDrop={(e) => handleReorderDrop(e, idx)}
                onDragEnd={handleReorderDragEnd}
                className={`relative group aspect-square cursor-grab active:cursor-grabbing transition-all duration-150 ${
                  dragIdx === idx
                    ? "opacity-30 scale-95"
                    : overIdx === idx && dragIdx !== null
                    ? "ring-2 ring-indigo-400 ring-offset-2 scale-[1.02]"
                    : ""
                }`}
              >
                <img
                  src={photo.url}
                  alt=""
                  className="w-full h-full object-cover rounded-xl pointer-events-none"
                />
                {/* Cover badge */}
                {idx === 0 && (
                  <span className="absolute bottom-1.5 left-1.5 text-[8px] font-bold px-1.5 py-0.5 rounded bg-black/50 backdrop-blur-sm text-white uppercase tracking-widest">
                    Cover
                  </span>
                )}
                {/* Drag handle */}
                <div className="absolute top-1.5 left-1.5 w-6 h-6 bg-black/40 backdrop-blur-sm text-white rounded-full opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
                  </svg>
                </div>
                {/* Delete button */}
                <button
                  onClick={(e) => { e.stopPropagation(); handleDelete(photo.id); }}
                  className="absolute top-1.5 right-1.5 w-6 h-6 bg-black/50 backdrop-blur-sm text-white rounded-full opacity-0 group-hover:opacity-100 transition flex items-center justify-center"
                >
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
