"use client";

import { useState, useCallback } from "react";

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

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files.length > 0) {
      uploadFiles(e.dataTransfer.files);
    }
  }

  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-2">
        Photos ({photos.length}/15)
      </label>

      {/* Drop zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        className={`border-2 border-dashed rounded-xl p-8 text-center transition ${
          dragOver
            ? "border-blue-400 bg-blue-50"
            : "border-gray-300 hover:border-gray-400"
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
          className="cursor-pointer text-gray-500 text-sm"
        >
          {uploading ? (
            <span className="text-blue-600">Uploading...</span>
          ) : (
            <>
              <span className="text-blue-600 font-medium">Click to upload</span>{" "}
              or drag and drop
              <br />
              <span className="text-xs text-gray-400">
                JPG, PNG, WebP up to 10MB each
              </span>
            </>
          )}
        </label>
      </div>

      {/* Photo grid */}
      {photos.length > 0 && (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3 mt-4">
          {photos.map((photo) => (
            <div key={photo.id} className="relative group aspect-square">
              <img
                src={photo.url}
                alt=""
                className="w-full h-full object-cover rounded-lg"
              />
              <button
                onClick={() => handleDelete(photo.id)}
                className="absolute top-1 right-1 w-6 h-6 bg-red-600 text-white rounded-full text-xs opacity-0 group-hover:opacity-100 transition flex items-center justify-center"
              >
                &times;
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
