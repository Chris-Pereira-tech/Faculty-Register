import { useRef, useState } from 'react';
import {
  DOCUMENT_DEFINITIONS,
  type DraftFacultyDocument,
  type FacultyDocument,
  type SingleDocumentKey,
} from '../types';
import {
  computeDocumentSummary,
  formatFileSize,
  isDocumentSubmitted,
  sanitizeExternalUrl,
} from '../documentUtils';

interface PersonDocumentsSectionProps {
  docs: Array<FacultyDocument | DraftFacultyDocument>;
  promotionCount: number;
  onPromotionCountChange: (count: number) => void;
  onSaveSingle: (
    docKey: SingleDocumentKey,
    payload: Partial<Pick<FacultyDocument, 'fileData' | 'fileName' | 'mimeType' | 'fileSize' | 'externalUrl'>>
  ) => Promise<void> | void;
  onRemoveSingle: (docKey: SingleDocumentKey) => Promise<void> | void;
  onSavePromotion: (
    index: number,
    payload: Partial<Pick<FacultyDocument, 'title' | 'fileData' | 'fileName' | 'mimeType' | 'fileSize' | 'externalUrl'>>
  ) => Promise<void> | void;
  onRemovePromotion: (index: number) => Promise<void> | void;
  onViewDocument: (doc: FacultyDocument | DraftFacultyDocument) => void;
  showStatusFilter?: boolean;
}

interface DocumentRowEditorProps {
  title: string;
  subtitle?: string;
  category?: string;
  doc?: FacultyDocument | DraftFacultyDocument;
  allowRenameTitle?: boolean;
  onRenameTitle?: (newTitle: string) => void;
  onUploadFile: (file: File) => void;
  onSaveLink: (url: string) => void;
  onClearLink: () => void;
  onRemoveAll: () => void;
  onView: (doc: FacultyDocument | DraftFacultyDocument) => void;
}

function DocumentRowEditor({
  title,
  subtitle,
  category,
  doc,
  allowRenameTitle,
  onRenameTitle,
  onUploadFile,
  onSaveLink,
  onClearLink,
  onRemoveAll,
  onView,
}: DocumentRowEditorProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [editingLink, setEditingLink] = useState(false);
  const [linkDraft, setLinkDraft] = useState(doc?.externalUrl ?? '');
  const [linkError, setLinkError] = useState('');
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(title);

  const submitted = isDocumentSubmitted(doc);
  const safeUrl = doc?.externalUrl ? sanitizeExternalUrl(doc.externalUrl) : null;

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      onUploadFile(file);
    }
    e.target.value = '';
  }

  function handleLinkSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = sanitizeExternalUrl(linkDraft);
    if (!cleaned) {
      setLinkError('Enter a valid URL (e.g. https://drive.google.com/...)');
      return;
    }
    setLinkError('');
    onSaveLink(cleaned);
    setEditingLink(false);
  }

  function handleTitleSave() {
    const trimmed = titleDraft.trim();
    if (trimmed && onRenameTitle) {
      onRenameTitle(trimmed);
    }
    setEditingTitle(false);
  }

  return (
    <div className={`doc-row ${submitted ? 'doc-row--submitted' : 'doc-row--missing'}`}>
      <div className="doc-row__main">
        <div className="doc-row__info">
          <div className="doc-row__title-line">
            {category && <span className="doc-category-tag">{category}</span>}
            {editingTitle && allowRenameTitle ? (
              <div className="doc-inline-rename">
                <input
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleTitleSave();
                    } else if (e.key === 'Escape') {
                      setTitleDraft(title);
                      setEditingTitle(false);
                    }
                  }}
                  aria-label="Promotion letter label"
                />
                <button type="button" className="icon-btn" onClick={handleTitleSave}>
                  Save
                </button>
              </div>
            ) : (
              <span className="doc-row__title">
                {title}
                {allowRenameTitle && (
                  <button
                    type="button"
                    className="doc-rename-btn"
                    onClick={() => {
                      setTitleDraft(title);
                      setEditingTitle(true);
                    }}
                    title="Rename promotion letter label"
                  >
                    Rename
                  </button>
                )}
              </span>
            )}
          </div>
          {subtitle && <p className="doc-row__desc">{subtitle}</p>}

          {submitted && doc && (
            <div className="doc-attachments">
              {doc.fileName && (
                <span className="doc-attachment-chip">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                  </svg>
                  <span>{doc.fileName}</span>
                  {doc.fileSize ? <span className="hint">({formatFileSize(doc.fileSize)})</span> : null}
                </span>
              )}
              {safeUrl && (
                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="doc-attachment-chip doc-attachment-chip--link"
                  title={safeUrl}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                  </svg>
                  <span>Linked Document ↗</span>
                </a>
              )}
            </div>
          )}
        </div>

        <div className="doc-row__controls">
          <span className={`doc-status-pill ${submitted ? 'doc-status-pill--submitted' : 'doc-status-pill--missing'}`}>
            {submitted ? 'Submitted' : 'Not Submitted'}
          </span>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,image/*,.doc,.docx"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />

          <div className="doc-row__btns">
            {submitted && doc && (
              <button
                type="button"
                className="btn btn--compact"
                onClick={() => onView(doc)}
              >
                View
              </button>
            )}

            <button
              type="button"
              className="icon-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              {doc?.fileName ? 'Replace File' : 'Upload File'}
            </button>

            <button
              type="button"
              className="icon-btn"
              onClick={() => {
                setLinkDraft(doc?.externalUrl ?? '');
                setLinkError('');
                setEditingLink((v) => !v);
              }}
            >
              {safeUrl ? 'Edit Link' : 'Add Link'}
            </button>

            {submitted && (
              <button
                type="button"
                className="icon-btn danger"
                onClick={onRemoveAll}
                title="Remove submitted document"
              >
                Remove
              </button>
            )}
          </div>
        </div>
      </div>

      {editingLink && (
        <form className="doc-link-editor" onSubmit={handleLinkSubmit}>
          <input
            type="url"
            value={linkDraft}
            onChange={(e) => {
              setLinkDraft(e.target.value);
              setLinkError('');
            }}
            placeholder="Paste Google Drive, SharePoint, or document URL (https://...)"
            aria-label={`Document link for ${title}`}
          />
          <button type="submit" className="btn btn--compact">
            Save Link
          </button>
          {safeUrl && (
            <button
              type="button"
              className="icon-btn danger"
              onClick={() => {
                onClearLink();
                setEditingLink(false);
              }}
            >
              Clear Link
            </button>
          )}
          <button
            type="button"
            className="icon-btn"
            onClick={() => setEditingLink(false)}
          >
            Cancel
          </button>
          {linkError && <span className="error-text">{linkError}</span>}
        </form>
      )}
    </div>
  );
}

export default function PersonDocumentsSection({
  docs,
  promotionCount,
  onPromotionCountChange,
  onSaveSingle,
  onRemoveSingle,
  onSavePromotion,
  onRemovePromotion,
  onViewDocument,
  showStatusFilter = true,
}: PersonDocumentsSectionProps) {
  const [filterMode, setFilterMode] = useState<'all' | 'submitted' | 'missing'>('all');

  const summary = computeDocumentSummary(docs, promotionCount);
  const missingCount = Math.max(0, summary.totalExpected - summary.totalSubmitted);

  const singleDocMap = new Map<SingleDocumentKey, FacultyDocument | DraftFacultyDocument>();
  const promotionDocMap = new Map<number, FacultyDocument | DraftFacultyDocument>();

  for (const d of docs) {
    if (d.docKey === 'promotion_letter') {
      const idx = d.promotionIndex ?? 1;
      promotionDocMap.set(idx, d);
    } else {
      singleDocMap.set(d.docKey, d);
    }
  }

  const effectivePromotionSlots = summary.promotionExpected;

  const visibleDefinitions = DOCUMENT_DEFINITIONS.filter((def) => {
    const submitted = isDocumentSubmitted(singleDocMap.get(def.key));
    if (filterMode === 'submitted') return submitted;
    if (filterMode === 'missing') return !submitted;
    return true;
  });

  const promotionSlots = Array.from({ length: effectivePromotionSlots }, (_, i) => i + 1).filter((idx) => {
    const submitted = isDocumentSubmitted(promotionDocMap.get(idx));
    if (filterMode === 'submitted') return submitted;
    if (filterMode === 'missing') return !submitted;
    return true;
  });

  return (
    <div className="docs-section">
      {/* Summary & Status Filter Bar */}
      <div className="docs-summary-bar">
        <div className="docs-summary-stats">
          <span className="doc-stat-badge doc-stat-badge--total">
            Total Checklist: <strong>{summary.totalSubmitted} / {summary.totalExpected}</strong>
          </span>
          <span className="doc-stat-badge doc-stat-badge--submitted">
            Submitted: <strong>{summary.totalSubmitted}</strong>
          </span>
          <span className="doc-stat-badge doc-stat-badge--missing">
            Not Submitted: <strong>{missingCount}</strong>
          </span>
          <span className="doc-stat-badge">
            Promotion Letters: <strong>{summary.promotionSubmitted} / {summary.promotionExpected}</strong>
          </span>
        </div>

        {showStatusFilter && (
          <div className="filter-chip-group">
            <button
              type="button"
              className={`filter-chip ${filterMode === 'all' ? 'active' : ''}`}
              onClick={() => setFilterMode('all')}
            >
              All ({summary.totalExpected})
            </button>
            <button
              type="button"
              className={`filter-chip ${filterMode === 'submitted' ? 'active' : ''}`}
              onClick={() => setFilterMode('submitted')}
            >
              Submitted ({summary.totalSubmitted})
            </button>
            <button
              type="button"
              className={`filter-chip ${filterMode === 'missing' ? 'active' : ''}`}
              onClick={() => setFilterMode('missing')}
            >
              Not Submitted ({missingCount})
            </button>
          </div>
        )}
      </div>

      {/* Core Institutional Documents */}
      <div className="docs-group">
        <h4 className="docs-group__heading">Core Certificates & Identity Documents</h4>
        {visibleDefinitions.length === 0 ? (
          <p className="docs-empty-note">No documents in this filter view.</p>
        ) : (
          <div className="docs-list">
            {visibleDefinitions.map((def) => {
              const existing = singleDocMap.get(def.key);
              return (
                <DocumentRowEditor
                  key={def.key}
                  title={def.label}
                  subtitle={def.description}
                  category={def.category}
                  doc={existing}
                  onUploadFile={(file) =>
                    onSaveSingle(def.key, {
                      fileData: file,
                      fileName: file.name,
                      mimeType: file.type,
                      fileSize: file.size,
                    })
                  }
                  onSaveLink={(url) => onSaveSingle(def.key, { externalUrl: url })}
                  onClearLink={() => onSaveSingle(def.key, { externalUrl: '' })}
                  onRemoveAll={() => onRemoveSingle(def.key)}
                  onView={onViewDocument}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Promotion Letters (Dynamic Count — "Promotion letter how many") */}
      <div className="docs-group">
        <div className="docs-group__header-row">
          <div>
            <h4 className="docs-group__heading">Promotion Letters</h4>
            <p className="docs-group__sub">
              Set how many promotion letters apply to this faculty member and upload or link each letter.
            </p>
          </div>

          <div className="promotion-count-controls">
            <label htmlFor="promoCountInput" className="promotion-count-label">
              How many:
            </label>
            <div className="promotion-stepper">
              <button
                type="button"
                className="icon-btn"
                onClick={() => onPromotionCountChange(Math.max(0, effectivePromotionSlots - 1))}
                disabled={effectivePromotionSlots <= 0}
                aria-label="Decrease promotion letter count"
              >
                −
              </button>
              <input
                id="promoCountInput"
                type="number"
                min={0}
                max={20}
                value={effectivePromotionSlots}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  onPromotionCountChange(isNaN(val) ? 0 : Math.max(0, Math.min(20, val)));
                }}
                className="promotion-count-input"
              />
              <button
                type="button"
                className="icon-btn"
                onClick={() => onPromotionCountChange(effectivePromotionSlots + 1)}
                aria-label="Increase promotion letter count"
              >
                +
              </button>
            </div>
            <button
              type="button"
              className="btn btn--ghost btn--compact"
              onClick={() => onPromotionCountChange(effectivePromotionSlots + 1)}
            >
              + Add Promotion Letter
            </button>
          </div>
        </div>

        {effectivePromotionSlots === 0 ? (
          <div className="docs-empty-box">
            No promotion letters recorded (0). Set count above or click <strong>+ Add Promotion Letter</strong> if applicable.
          </div>
        ) : promotionSlots.length === 0 ? (
          <p className="docs-empty-note">No promotion letters match the selected filter.</p>
        ) : (
          <div className="docs-list">
            {promotionSlots.map((idx) => {
              const existing = promotionDocMap.get(idx);
              const label = existing?.title || `Promotion Letter #${idx}`;
              return (
                <DocumentRowEditor
                  key={idx}
                  title={label}
                  category={`Promotion #${idx}`}
                  doc={existing}
                  allowRenameTitle
                  onRenameTitle={(newTitle) => onSavePromotion(idx, { title: newTitle })}
                  onUploadFile={(file) =>
                    onSavePromotion(idx, {
                      title: label,
                      fileData: file,
                      fileName: file.name,
                      mimeType: file.type,
                      fileSize: file.size,
                    })
                  }
                  onSaveLink={(url) => onSavePromotion(idx, { title: label, externalUrl: url })}
                  onClearLink={() => onSavePromotion(idx, { title: label, externalUrl: '' })}
                  onRemoveAll={() => onRemovePromotion(idx)}
                  onView={onViewDocument}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
