import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { DraftFacultyDocument, FacultyDocument, FacultyRecord } from '../types';
import { db } from '../db';
import {
  deletePromotionDocument,
  deleteSingleDocument,
  updateFacultyPromotionCount,
  upsertPromotionDocument,
  upsertSingleDocument,
} from '../documentUtils';
import { normalizeDesignation } from '../designationUtils';
import ModalDialog from './ModalDialog';
import PersonDocumentsSection from './PersonDocumentsSection';
import DocumentPreviewPane from './DocumentPreviewPane';

interface FacultyDocumentsDialogProps {
  record: FacultyRecord | null;
  hasParentProfile?: boolean;
  onClose: () => void;
  onOpenEditTab: (rec: FacultyRecord) => void;
}

export default function FacultyDocumentsDialog({
  record,
  hasParentProfile = false,
  onClose,
  onOpenEditTab,
}: FacultyDocumentsDialogProps) {
  const [previewDoc, setPreviewDoc] = useState<FacultyDocument | DraftFacultyDocument | null>(null);

  const liveRecord = useLiveQuery(
    async (): Promise<FacultyRecord | undefined> => {
      if (record?.id == null) return undefined;
      return db.faculty.get(record.id);
    },
    [record?.id]
  );

  const docs = useLiveQuery(
    async (): Promise<FacultyDocument[]> => {
      if (record?.id == null) return [];
      return db.documents.where('facultyId').equals(record.id).toArray();
    },
    [record?.id]
  ) ?? [];

  const activeRecord = liveRecord ?? record;

  function handleClose() {
    setPreviewDoc(null);
    onClose();
  }

  if (!activeRecord || activeRecord.id == null) {
    return (
      <ModalDialog open={false} onClose={handleClose} ariaLabelledBy="docsDialogTitle">
        <span />
      </ModalDialog>
    );
  }

  const facultyId = activeRecord.id;

  return (
    <>
      <ModalDialog
        open={Boolean(activeRecord)}
        onClose={handleClose}
        ariaLabelledBy="docsDialogTitle"
        className="modal-dialog--docs"
      >
        <div className="modal-shell">
          <div className="modal-header">
            <div>
              <div className="modal-header__meta">
                <span>{activeRecord.alliedDepartment || 'Department Unspecified'}</span>
                <span>·</span>
                <span>{normalizeDesignation(activeRecord.presentDesignation) || 'Designation Unspecified'}</span>
              </div>
              <h1 id="docsDialogTitle" className="modal-title">
                {activeRecord.facultyName} — Documents
              </h1>
            </div>
            <div className="modal-header__actions">
              {hasParentProfile && (
                <button
                  type="button"
                  className="btn btn--ghost btn--compact"
                  onClick={handleClose}
                >
                  ← Back to Profile
                </button>
              )}
              <button
                type="button"
                className="btn btn--ghost btn--compact"
                onClick={() => {
                  setPreviewDoc(null);
                  onOpenEditTab(activeRecord);
                }}
              >
                Open in Form Tab
              </button>
              <button
                type="button"
                className="modal-close-btn"
                onClick={handleClose}
                aria-label="Close documents panel"
              >
                ✕
              </button>
            </div>
          </div>

          <div className="modal-body modal-body--scroll">
            <PersonDocumentsSection
              docs={docs}
              promotionCount={activeRecord.promotionLetterCount ?? 0}
              onPromotionCountChange={(count) => updateFacultyPromotionCount(activeRecord, count)}
              onSaveSingle={(docKey, payload) => upsertSingleDocument(facultyId, docKey, payload)}
              onRemoveSingle={(docKey) => deleteSingleDocument(facultyId, docKey)}
              onSavePromotion={(index, payload) => upsertPromotionDocument(facultyId, index, payload)}
              onRemovePromotion={(index) => deletePromotionDocument(facultyId, index)}
              onViewDocument={(doc) => setPreviewDoc(doc)}
              showStatusFilter
            />
          </div>

          <div className="modal-footer">
            <span className="hint">
              Uploaded files and links are stored locally in your browser register.
            </span>
            <div style={{ display: 'flex', gap: 10 }}>
              {hasParentProfile && (
                <button type="button" className="btn btn--ghost" onClick={handleClose}>
                  ← Back to Profile
                </button>
              )}
              <button type="button" className="btn" onClick={handleClose}>
                Close
              </button>
            </div>
          </div>
        </div>
      </ModalDialog>

      <ModalDialog
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        ariaLabelledBy="docsPreviewTitle"
        className="modal-dialog--docs"
      >
        {previewDoc && (
          <div className="modal-shell">
            <div className="modal-header">
              <div>
                <h1 id="docsPreviewTitle" className="modal-title">
                  {previewDoc.title}
                </h1>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setPreviewDoc(null)}
                aria-label="Close document preview"
              >
                ✕
              </button>
            </div>
            <div className="modal-body modal-body--scroll">
              <DocumentPreviewPane
                doc={previewDoc}
                onBack={() => setPreviewDoc(null)}
                backLabel="← Back to Checklist"
              />
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn--ghost" onClick={() => setPreviewDoc(null)}>
                ← Back to Documents
              </button>
              <button type="button" className="btn" onClick={() => setPreviewDoc(null)}>
                Close
              </button>
            </div>
          </div>
        )}
      </ModalDialog>
    </>
  );
}
