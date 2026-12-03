import { useEffect, useState } from 'react';
import type { DraftFacultyDocument, FacultyDocument } from '../types';
import { formatFileSize, isImageDocument, isPdfDocument, sanitizeExternalUrl } from '../documentUtils';

interface DocumentPreviewPaneProps {
  doc: FacultyDocument | DraftFacultyDocument;
  onBack?: () => void;
  backLabel?: string;
}

export default function DocumentPreviewPane({
  doc,
  onBack,
  backLabel = '← Back to documents',
}: DocumentPreviewPaneProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!doc.fileData) {
      setObjectUrl(null);
      return;
    }
    const url = URL.createObjectURL(doc.fileData);
    setObjectUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [doc.fileData]);

  const safeUrl = doc.externalUrl ? sanitizeExternalUrl(doc.externalUrl) : null;
  const isPdf = isPdfDocument(doc);
  const isImg = isImageDocument(doc);

  return (
    <div className="doc-preview-pane">
      <div className="doc-preview-bar">
        <div className="doc-preview-meta">
          {onBack && (
            <button type="button" className="btn btn--ghost btn--compact" onClick={onBack}>
              {backLabel}
            </button>
          )}
          <div>
            <strong className="doc-preview-title">{doc.title}</strong>
            <div className="doc-preview-sub">
              {doc.fileName && <span>{doc.fileName}</span>}
              {doc.fileSize ? <span> · {formatFileSize(doc.fileSize)}</span> : null}
              {safeUrl && <span>{doc.fileName ? ' · ' : ''}External link attached</span>}
            </div>
          </div>
        </div>
        <div className="doc-preview-actions">
          {safeUrl && (
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn--ghost btn--compact"
            >
              Open Link ↗
            </a>
          )}
          {objectUrl && (
            <>
              <a
                href={objectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn--ghost btn--compact"
              >
                Open in Tab ↗
              </a>
              <a
                href={objectUrl}
                download={doc.fileName || `${doc.title}.pdf`}
                className="btn btn--compact"
              >
                Download
              </a>
            </>
          )}
        </div>
      </div>

      <div className="doc-preview-stage">
        {objectUrl && isPdf ? (
          <iframe src={objectUrl} title={doc.title} className="doc-preview-iframe" />
        ) : objectUrl && isImg ? (
          <div className="doc-preview-image-wrap">
            <img src={objectUrl} alt={doc.title} className="doc-preview-image" />
          </div>
        ) : objectUrl ? (
          <div className="doc-preview-fallback">
            <p className="doc-preview-fallback__title">Preview is not available for this file format</p>
            <p className="hint">
              {doc.fileName} ({formatFileSize(doc.fileSize) || 'File attached'})
            </p>
            <a
              href={objectUrl}
              download={doc.fileName || doc.title}
              className="btn"
            >
              Download {doc.fileName || 'File'}
            </a>
          </div>
        ) : safeUrl ? (
          <div className="doc-preview-fallback">
            <p className="doc-preview-fallback__title">External Document Link</p>
            <p className="mono doc-link-url">{safeUrl}</p>
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn"
            >
              Open Document in New Tab ↗
            </a>
          </div>
        ) : (
          <div className="doc-preview-fallback">
            <p className="hint">No file or link available to preview.</p>
          </div>
        )}
      </div>
    </div>
  );
}
