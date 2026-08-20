import { useRef, useState } from "react";
import Modal from "./Modal";

interface Props {
  currentUrl: string | null;
  onClose: () => void;
  onUpload: (file: File) => Promise<void>;
  onRemove: () => Promise<void>;
}

export default function BackgroundUploadModal({
  currentUrl,
  onClose,
  onUpload,
  onRemove,
}: Props) {
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setPreview(file ? URL.createObjectURL(file) : null);
  };

  const handleUpload = async () => {
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setError("Choose an image first");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onUpload(file);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
      setSubmitting(false);
    }
  };

  const handleRemove = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await onRemove();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setSubmitting(false);
    }
  };

  return (
    <Modal title="Floor Background Image" onClose={onClose}>
      <div className="form">
        <p className="modal-hint">
          Upload a photo of the dining room to use as a positioning reference
          behind the tables.
        </p>

        <div className="bg-preview">
          <img src={preview || currentUrl || undefined} alt="" hidden={!preview && !currentUrl} />
          {!preview && !currentUrl && <div className="bg-preview-empty">No image set</div>}
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={handleFileChange}
        />

        {error && <div className="form-error">{error}</div>}

        <div className="form-actions">
          {currentUrl && (
            <button
              type="button"
              className="btn btn-danger"
              onClick={handleRemove}
              disabled={submitting}
            >
              Remove Image
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={submitting}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleUpload}
            disabled={submitting}
          >
            Upload
          </button>
        </div>
      </div>
    </Modal>
  );
}
