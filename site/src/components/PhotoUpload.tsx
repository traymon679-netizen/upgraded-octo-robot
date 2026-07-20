import { useState, useRef, type ChangeEvent } from 'react';
import { getToken } from '../api';

interface PhotoUploadProps {
  photos: string[];
  onChange: (photos: string[]) => void;
}

export default function PhotoUpload({ photos, onChange }: PhotoUploadProps) {
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type client-side too
    const allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setError('Only JPEG, PNG, GIF, and WebP images are allowed');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Photo must be under 5MB');
      return;
    }

    setError('');
    const newIndex = photos.length;
    setUploadingIndex(newIndex);

    try {
      const formData = new FormData();
      formData.append('photo', file);

      const token = getToken();
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const res = await fetch('/api/upload', {
        method: 'POST',
        headers,
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Upload failed');
      }

      onChange([...photos, data.url]);
    } catch (err: any) {
      setError(err.message || 'Upload failed');
    } finally {
      setUploadingIndex(null);
      // Reset the input so the same file can be re-selected
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  function handleRemove(index: number) {
    const updated = photos.filter((_, i) => i !== index);
    onChange(updated);
  }

  return (
    <div>
      <label className="block text-sm font-medium text-text-dark mb-2">Photos</label>

      {error && (
        <div className="mb-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">{error}</div>
      )}

      <div className="grid grid-cols-3 gap-2">
        {photos.map((url, index) => (
          <div
            key={url}
            className="relative aspect-square overflow-hidden rounded-lg border border-gray-200 bg-gray-100"
          >
            <img
              src={url}
              alt={`Photo ${index + 1}`}
              className="h-full w-full object-cover"
              onError={(e) => {
                (e.target as HTMLImageElement).src =
                  'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect fill="%23e5e7eb" width="100" height="100"/><text x="50" y="55" text-anchor="middle" fill="%239ca3af" font-size="12">?</text></svg>';
              }}
            />
            <button
              type="button"
              onClick={() => handleRemove(index)}
              className="absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/50 text-white text-xs hover:bg-black/70 transition-colors"
              aria-label={`Remove photo ${index + 1}`}
            >
              ✕
            </button>
          </div>
        ))}

        {/* Uploading placeholder */}
        {uploadingIndex !== null && (
          <div className="aspect-square flex items-center justify-center rounded-lg border-2 border-dashed border-fb-blue bg-blue-50">
            <div className="flex flex-col items-center gap-1">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-fb-blue border-t-transparent" />
              <span className="text-xs text-fb-blue">Uploading...</span>
            </div>
          </div>
        )}

        {/* Add button */}
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="aspect-square flex flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 text-gray-400 hover:border-fb-blue hover:text-fb-blue hover:bg-blue-50 transition-colors"
        >
          <span className="text-2xl leading-none">+</span>
          <span className="text-xs">Add Photo</span>
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/gif,image/webp"
        onChange={handleFileChange}
        className="hidden"
      />
    </div>
  );
}
