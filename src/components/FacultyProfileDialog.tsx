import { useLiveQuery } from 'dexie-react-hooks';
import type { FacultyDocument, FacultyRecord } from '../types';
import { db } from '../db';
import { normalizeDesignation } from '../designationUtils';
import { formatDegree } from '../degreeUtils';
import { computeDocumentSummary } from '../documentUtils';
import ModalDialog from './ModalDialog';
import StatusStamp from './StatusStamp';

interface FacultyProfileDialogProps {
  record: FacultyRecord | null;
  onClose: () => void;
  onViewDocuments: (rec: FacultyRecord) => void;
  onEditProfile: (rec: FacultyRecord, subTab?: 'details' | 'documents') => void;
}

export default function FacultyProfileDialog({
  record,
  onClose,
  onViewDocuments,
  onEditProfile,
}: FacultyProfileDialogProps) {
  const docs = useLiveQuery(
    async (): Promise<FacultyDocument[]> => {
      if (record?.id == null) return [];
      return db.documents.where('facultyId').equals(record.id).toArray();
    },
    [record?.id]
  ) ?? [];

  if (!record) {
    return (
      <ModalDialog open={false} onClose={onClose} ariaLabelledBy="profileDialogTitle">
        <span />
      </ModalDialog>
    );
  }

  const docSummary = computeDocumentSummary(docs, record.promotionLetterCount);

  return (
    <ModalDialog
      open={Boolean(record)}
      onClose={onClose}
      ariaLabelledBy="profileDialogTitle"
      className="modal-dialog--profile"
    >
      <div className="modal-shell">
        <div className="modal-header">
          <div>
            <div className="modal-header__meta">
              <span>{record.alliedDepartment || 'Department Unspecified'}</span>
              <span className={`status-pill ${record.currentlyAssociated === 'N' ? 'status-pill--left' : 'status-pill--active'}`}>
                {record.currentlyAssociated === 'Y' ? 'Active' : 'Left'}
              </span>
              <StatusStamp nature={record.associationNature} />
            </div>
            <h1 id="profileDialogTitle" className="modal-title">
              {record.facultyName}
            </h1>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close profile dialog"
          >
            ✕
          </button>
        </div>

        <div className="modal-body">
          <div className="profile-grid">
            <div className="profile-item">
              <span className="profile-item__label">Present Designation</span>
              <strong className="profile-item__val">
                {normalizeDesignation(record.presentDesignation) || '—'}
              </strong>
            </div>
            <div className="profile-item">
              <span className="profile-item__label">Designation at Joining</span>
              <strong className="profile-item__val">
                {normalizeDesignation(record.designationAtJoining) || '—'}
              </strong>
            </div>
            <div className="profile-item">
              <span className="profile-item__label">Highest Degree</span>
              <strong className="profile-item__val">
                {formatDegree(record.highestDegree, record.pursuingPhd) || '—'}
              </strong>
            </div>
            <div className="profile-item">
              <span className="profile-item__label">University</span>
              <strong className="profile-item__val">{record.university || '—'}</strong>
            </div>
            <div className="profile-item profile-item--wide">
              <span className="profile-item__label">Area of Specialization</span>
              <strong className="profile-item__val">{record.specialization || '—'}</strong>
            </div>
            <div className="profile-item">
              <span className="profile-item__label">PAN No.</span>
              <strong className="profile-item__val mono">{record.panNo || '—'}</strong>
            </div>
            <div className="profile-item">
              <span className="profile-item__label">APAAR Faculty ID</span>
              <strong className="profile-item__val mono">{record.apaarId || '—'}</strong>
            </div>
            <div className="profile-item">
              <span className="profile-item__label">Date of Joining</span>
              <strong className="profile-item__val mono">{record.dateOfJoiningInstitution || '—'}</strong>
            </div>
            <div className="profile-item">
              <span className="profile-item__label">Institutional Experience</span>
              <strong className="profile-item__val mono">
                {record.experienceYears ? `${record.experienceYears} yrs` : '—'}
              </strong>
            </div>
            {record.degreeCompletionDate && (
              <div className="profile-item">
                <span className="profile-item__label">Degree Completion (Convocation)</span>
                <strong className="profile-item__val mono">{record.degreeCompletionDate}</strong>
              </div>
            )}
            {record.professorDesignationDate && (
              <div className="profile-item">
                <span className="profile-item__label">Designated Prof. / Assoc. Prof.</span>
                <strong className="profile-item__val mono">{record.professorDesignationDate}</strong>
              </div>
            )}
            {record.associationNature === 'Contract / Ad hoc' && record.contractBasis && (
              <div className="profile-item">
                <span className="profile-item__label">Contract Basis</span>
                <strong className="profile-item__val">{record.contractBasis}</strong>
              </div>
            )}
            {record.currentlyAssociated === 'N' && record.dateOfLeaving && (
              <div className="profile-item">
                <span className="profile-item__label">Date of Leaving</span>
                <strong className="profile-item__val mono">{record.dateOfLeaving}</strong>
              </div>
            )}
          </div>

          <div className="profile-docs-callout">
            <div>
              <div className="profile-docs-callout__title">Submitted Documents Status</div>
              <div className="profile-docs-callout__sub">
                <strong>{docSummary.totalSubmitted}</strong> of <strong>{docSummary.totalExpected}</strong> submitted
                {' · '}
                Core certificates: {docSummary.coreSubmitted}/{docSummary.coreTotal}
                {' · '}
                Promotion letters: {docSummary.promotionSubmitted}/{docSummary.promotionExpected}
              </div>
            </div>
            <button
              type="button"
              className="btn"
              onClick={() => onViewDocuments(record)}
              autoFocus
            >
              View Documents ({docSummary.totalSubmitted}/{docSummary.totalExpected})
            </button>
          </div>
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => onEditProfile(record, 'details')}
          >
            Edit Profile
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => onEditProfile(record, 'documents')}
          >
            Manage in Documents Tab
          </button>
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
