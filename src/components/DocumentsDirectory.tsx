import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type {
  AssociationNature,
  DraftFacultyDocument,
  FacultyDocument,
  FacultyRecord,
} from '../types';
import { db } from '../db';
import { normalizeDepartment } from '../departmentUtils';
import { normalizeDesignation } from '../designationUtils';
import {
  filterFacultyRecords,
  getAcademicYearOptions,
  getDepartmentOptions,
  getDesignationOptions,
} from '../filterUtils';
import {
  computeDocumentSummary,
  deletePromotionDocument,
  deleteSingleDocument,
  updateFacultyPromotionCount,
  upsertPromotionDocument,
  upsertSingleDocument,
} from '../documentUtils';
import PersonDocumentsSection from './PersonDocumentsSection';
import ModalDialog from './ModalDialog';
import DocumentPreviewPane from './DocumentPreviewPane';

type DocCompletionFilter = 'all' | 'complete' | 'missing' | 'none';

export default function DocumentsDirectory({
  records,
  onEdit,
}: {
  records: FacultyRecord[];
  onEdit: (rec: FacultyRecord, subTab?: 'details' | 'documents') => void;
}) {
  const [query, setQuery] = useState('');
  const [natureFilter, setNatureFilter] = useState<AssociationNature | 'All'>('All');
  const [activeFilter, setActiveFilter] = useState<'All' | 'Y' | 'N'>('All');
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [designationFilter, setDesignationFilter] = useState('All');
  const [academicYearFilter, setAcademicYearFilter] = useState('All');
  const [docStatusFilter, setDocStatusFilter] = useState<DocCompletionFilter>('all');
  const [openIds, setOpenIds] = useState<Set<number>>(new Set());
  const [previewDoc, setPreviewDoc] = useState<FacultyDocument | DraftFacultyDocument | null>(null);

  const rawAllDocs = useLiveQuery(
    async (): Promise<FacultyDocument[]> => db.documents.toArray(),
    []
  );

  const docsByFacultyId = useMemo(() => {
    const map = new Map<number, FacultyDocument[]>();
    if (!rawAllDocs) return map;
    for (const d of rawAllDocs) {
      const list = map.get(d.facultyId) ?? [];
      list.push(d);
      map.set(d.facultyId, list);
    }
    return map;
  }, [rawAllDocs]);

  const departmentOptions = useMemo(() => getDepartmentOptions(records), [records]);
  const designationOptions = useMemo(() => getDesignationOptions(records), [records]);
  const academicYearOptions = useMemo(() => getAcademicYearOptions(records), [records]);

  useEffect(() => {
    if (departmentFilter !== 'All' && !departmentOptions.includes(departmentFilter)) {
      setDepartmentFilter('All');
    }
  }, [departmentOptions, departmentFilter]);

  useEffect(() => {
    if (designationFilter !== 'All' && !designationOptions.includes(designationFilter)) {
      setDesignationFilter('All');
    }
  }, [designationOptions, designationFilter]);

  useEffect(() => {
    if (
      academicYearFilter !== 'All' &&
      !academicYearOptions.some((o) => o.value === academicYearFilter)
    ) {
      setAcademicYearFilter('All');
    }
  }, [academicYearOptions, academicYearFilter]);

  const matchingRecords = useMemo(() => {
    const baseFiltered = filterFacultyRecords(records, {
      query,
      natureFilter,
      activeFilter,
      departmentFilter,
      designationFilter,
      academicYearFilter,
    });

    const sorted = [...baseFiltered].sort((a, b) =>
      a.facultyName.localeCompare(b.facultyName)
    );

    if (docStatusFilter === 'all') return sorted;

    return sorted.filter((rec) => {
      const docs = rec.id != null ? docsByFacultyId.get(rec.id) ?? [] : [];
      const summary = computeDocumentSummary(docs, rec.promotionLetterCount);
      if (docStatusFilter === 'complete') {
        return summary.totalExpected > 0 && summary.totalSubmitted === summary.totalExpected;
      }
      if (docStatusFilter === 'missing') {
        return summary.totalSubmitted < summary.totalExpected;
      }
      return summary.totalSubmitted === 0;
    });
  }, [
    records,
    query,
    natureFilter,
    activeFilter,
    departmentFilter,
    designationFilter,
    academicYearFilter,
    docStatusFilter,
    docsByFacultyId,
  ]);

  const stats = useMemo(() => {
    let complete = 0;
    let partial = 0;
    let zero = 0;

    for (const rec of records) {
      const docs = rec.id != null ? docsByFacultyId.get(rec.id) ?? [] : [];
      const summary = computeDocumentSummary(docs, rec.promotionLetterCount);
      if (summary.totalSubmitted === 0) {
        zero++;
      } else if (summary.totalSubmitted >= summary.totalExpected) {
        complete++;
      } else {
        partial++;
      }
    }

    return { complete, partial, zero };
  }, [records, docsByFacultyId]);

  const hasActiveFilters =
    Boolean(query.trim()) ||
    natureFilter !== 'All' ||
    activeFilter !== 'All' ||
    departmentFilter !== 'All' ||
    designationFilter !== 'All' ||
    academicYearFilter !== 'All' ||
    docStatusFilter !== 'all';

  function handleResetFilters() {
    setQuery('');
    setNatureFilter('All');
    setActiveFilter('All');
    setDepartmentFilter('All');
    setDesignationFilter('All');
    setAcademicYearFilter('All');
    setDocStatusFilter('all');
  }

  const visibleIds = matchingRecords
    .map((r) => r.id)
    .filter((id): id is number => id != null);

  const allExpanded =
    visibleIds.length > 0 && visibleIds.every((id) => openIds.has(id));

  function handleToggleAll() {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (allExpanded) {
        visibleIds.forEach((id) => next.delete(id));
      } else {
        visibleIds.forEach((id) => next.add(id));
      }
      return next;
    });
  }

  function handleItemToggle(id: number | undefined, isOpen: boolean) {
    if (id == null) return;
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (isOpen) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  if (records.length === 0) {
    return (
      <div className="panel">
        <div className="empty-state">
          <h3>The register is empty</h3>
          <p>Add faculty records or import from Excel to manage their documents.</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="panel">
        <div className="register-toolbar">
          <div className="search-box">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              placeholder="Search name, department, PAN, designation…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => setQuery('')}
                title="Clear search"
                aria-label="Clear search input"
              >
                ✕
              </button>
            )}
          </div>

          <div className="filter-chip-group">
            {(['All', 'Regular', 'Contract / Ad hoc'] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                className={`filter-chip ${natureFilter === opt ? 'active' : ''}`}
                onClick={() => setNatureFilter(opt)}
              >
                {opt}
              </button>
            ))}
          </div>

          <div className="filter-chip-group">
            {(['All', 'Y', 'N'] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                className={`filter-chip ${activeFilter === opt ? 'active' : ''}`}
                onClick={() => setActiveFilter(opt)}
              >
                {opt === 'All' ? 'All status' : opt === 'Y' ? 'Active' : 'Left'}
              </button>
            ))}
          </div>

          <select
            className="filter-select"
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            aria-label="Filter by department"
          >
            <option value="All">All departments</option>
            {departmentOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            className="filter-select"
            value={designationFilter}
            onChange={(e) => setDesignationFilter(e.target.value)}
            aria-label="Filter by designation"
          >
            <option value="All">All designations</option>
            {designationOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            className="filter-select"
            value={academicYearFilter}
            onChange={(e) => setAcademicYearFilter(e.target.value)}
            aria-label="Filter by academic year"
          >
            <option value="All">All academic years</option>
            {academicYearOptions.map((y) => (
              <option key={y.value} value={y.value}>
                AY {y.label}
              </option>
            ))}
          </select>

          <div className="toolbar-right">
            {hasActiveFilters && (
              <button
                type="button"
                className="btn btn--ghost btn--filter-reset"
                onClick={handleResetFilters}
              >
                Clear filters ({matchingRecords.length} of {records.length})
              </button>
            )}
          </div>
        </div>

        {/* Document Status Filter & Overview Strip */}
        <div className="docs-dir-bar">
          <div className="docs-dir-bar__left">
            <div className="filter-chip-group" role="group" aria-label="Filter by document submission status">
              <button
                type="button"
                className={`filter-chip ${docStatusFilter === 'all' ? 'active' : ''}`}
                onClick={() => setDocStatusFilter('all')}
              >
                All ({records.length})
              </button>
              <button
                type="button"
                className={`filter-chip ${docStatusFilter === 'complete' ? 'active' : ''}`}
                onClick={() => setDocStatusFilter('complete')}
              >
                Complete ({stats.complete})
              </button>
              <button
                type="button"
                className={`filter-chip ${docStatusFilter === 'missing' ? 'active' : ''}`}
                onClick={() => setDocStatusFilter('missing')}
              >
                Pending Docs ({stats.partial + stats.zero})
              </button>
              <button
                type="button"
                className={`filter-chip ${docStatusFilter === 'none' ? 'active' : ''}`}
                onClick={() => setDocStatusFilter('none')}
              >
                None Submitted ({stats.zero})
              </button>
            </div>
          </div>

          <div className="docs-dir-bar__right">
            <span className="hint">
              Showing <strong>{matchingRecords.length}</strong> of {records.length} faculty
            </span>
            {visibleIds.length > 0 && (
              <button
                type="button"
                className="btn btn--ghost btn--compact"
                aria-expanded={allExpanded}
                onClick={handleToggleAll}
              >
                {allExpanded ? 'Collapse all' : 'Expand all'}
              </button>
            )}
          </div>
        </div>

        {/* Expandable Person Accordion List */}
        <section className="docs-accordion-list" aria-label="Faculty document checklists">
          {matchingRecords.length === 0 ? (
            <div className="empty-state" style={{ padding: '44px 16px' }}>
              <h3>No matching faculty found</h3>
              <p>No records match your active filters.</p>
              {hasActiveFilters && (
                <button type="button" className="btn" onClick={handleResetFilters}>
                  Reset all filters
                </button>
              )}
            </div>
          ) : (
            matchingRecords.map((rec) => {
              const facultyId = rec.id;
              const docs = facultyId != null ? docsByFacultyId.get(facultyId) ?? [] : [];
              const summary = computeDocumentSummary(docs, rec.promotionLetterCount);
              const isOpen = facultyId != null && openIds.has(facultyId);

              const badgeTone =
                summary.totalSubmitted === 0
                  ? 'doc-count-pill--none'
                  : summary.totalSubmitted >= summary.totalExpected
                  ? 'doc-count-pill--complete'
                  : 'doc-count-pill--partial';

              return (
                <details
                  key={facultyId ?? rec.facultyName}
                  className="docs-person-item"
                  open={isOpen}
                  onToggle={(e) => handleItemToggle(facultyId, e.currentTarget.open)}
                >
                  <summary className="docs-person-summary">
                    <span className="docs-person-summary__identity">
                      <span className="docs-person-name">{rec.facultyName}</span>
                      <span className="docs-person-meta">
                        {normalizeDepartment(rec.alliedDepartment) || 'Unspecified Department'}
                        {' · '}
                        {normalizeDesignation(rec.presentDesignation) || 'Unspecified Designation'}
                      </span>
                    </span>

                    <span className="docs-person-summary__right">
                      <span className={`status-pill ${rec.currentlyAssociated === 'N' ? 'status-pill--left' : 'status-pill--active'}`}>
                        {rec.currentlyAssociated === 'Y' ? 'Active' : 'Left'}
                      </span>
                      <span className={`doc-count-pill ${badgeTone}`}>
                        <strong>{summary.totalSubmitted} / {summary.totalExpected}</strong> docs submitted
                      </span>
                    </span>
                  </summary>

                  <div className="docs-person-body">
                    {isOpen && facultyId != null && (
                      <>
                        <div className="docs-person-body__bar">
                          <span className="hint">
                            Core certificates: <strong>{summary.coreSubmitted}/{summary.coreTotal}</strong>
                            {' · '}
                            Promotion letters: <strong>{summary.promotionSubmitted}/{summary.promotionExpected}</strong>
                          </span>
                          <button
                            type="button"
                            className="btn btn--ghost btn--compact"
                            onClick={() => onEdit(rec, 'details')}
                          >
                            Edit Profile Details
                          </button>
                        </div>

                        <PersonDocumentsSection
                          docs={docs}
                          promotionCount={rec.promotionLetterCount ?? 0}
                          onPromotionCountChange={(count) => updateFacultyPromotionCount(rec, count)}
                          onSaveSingle={(docKey, payload) => upsertSingleDocument(facultyId, docKey, payload)}
                          onRemoveSingle={(docKey) => deleteSingleDocument(facultyId, docKey)}
                          onSavePromotion={(index, payload) => upsertPromotionDocument(facultyId, index, payload)}
                          onRemovePromotion={(index) => deletePromotionDocument(facultyId, index)}
                          onViewDocument={(doc) => setPreviewDoc(doc)}
                          showStatusFilter
                        />
                      </>
                    )}
                  </div>
                </details>
              );
            })
          )}
        </section>
      </div>

      <ModalDialog
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        ariaLabelledBy="dirPreviewTitle"
        className="modal-dialog--docs"
      >
        {previewDoc && (
          <div className="modal-shell">
            <div className="modal-header">
              <div>
                <h1 id="dirPreviewTitle" className="modal-title">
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
              <DocumentPreviewPane doc={previewDoc} />
            </div>
          </div>
        )}
      </ModalDialog>
    </>
  );
}
