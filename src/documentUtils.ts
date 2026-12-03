import { db } from './db';
import {
  DOCUMENT_DEFINITIONS,
  type DraftFacultyDocument,
  type FacultyDocument,
  type FacultyRecord,
  type SingleDocumentKey,
} from './types';

export function sanitizeExternalUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function isDocumentSubmitted(doc?: { fileData?: Blob; fileName?: string; externalUrl?: string } | null): boolean {
  if (!doc) return false;
  return Boolean(doc.fileData || doc.externalUrl || doc.fileName);
}

export function isPdfDocument(doc: { mimeType?: string; fileName?: string }): boolean {
  if (doc.mimeType?.toLowerCase() === 'application/pdf') return true;
  return Boolean(doc.fileName && /\.pdf$/i.test(doc.fileName));
}

export function isImageDocument(doc: { mimeType?: string; fileName?: string }): boolean {
  if (doc.mimeType?.toLowerCase().startsWith('image/')) return true;
  return Boolean(doc.fileName && /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(doc.fileName));
}

export interface FacultyDocSummary {
  coreSubmitted: number;
  coreTotal: number;
  promotionSubmitted: number;
  promotionExpected: number;
  totalSubmitted: number;
  totalExpected: number;
}

export function computeDocumentSummary(
  docs: Array<FacultyDocument | DraftFacultyDocument>,
  promotionLetterCount?: number
): FacultyDocSummary {
  const coreKeys = new Set(DOCUMENT_DEFINITIONS.map((d) => d.key));
  const submittedCore = new Set<SingleDocumentKey>();
  let maxPromotionIdx = 0;
  let promoSubmitted = 0;

  for (const doc of docs) {
    if (doc.docKey === 'promotion_letter') {
      if ((doc.promotionIndex ?? 0) > maxPromotionIdx) {
        maxPromotionIdx = doc.promotionIndex ?? 0;
      }
      if (isDocumentSubmitted(doc)) {
        promoSubmitted++;
      }
    } else if (coreKeys.has(doc.docKey) && isDocumentSubmitted(doc)) {
      submittedCore.add(doc.docKey);
    }
  }

  const promotionExpected = Math.max(promotionLetterCount ?? 0, maxPromotionIdx, promoSubmitted);
  const coreTotal = DOCUMENT_DEFINITIONS.length;
  const coreSubmitted = submittedCore.size;

  return {
    coreSubmitted,
    coreTotal,
    promotionSubmitted: promoSubmitted,
    promotionExpected,
    totalSubmitted: coreSubmitted + promoSubmitted,
    totalExpected: coreTotal + promotionExpected,
  };
}

export async function upsertSingleDocument(
  facultyId: number,
  docKey: SingleDocumentKey,
  payload: Partial<Pick<FacultyDocument, 'fileData' | 'fileName' | 'mimeType' | 'fileSize' | 'externalUrl'>>
): Promise<void> {
  const def = DOCUMENT_DEFINITIONS.find((d) => d.key === docKey);
  const existing = await db.documents
    .where('[facultyId+docKey]')
    .equals([facultyId, docKey])
    .first();

  const next: FacultyDocument = {
    ...(existing ?? {
      facultyId,
      docKey,
      title: def?.label ?? docKey,
    }),
    ...payload,
    updatedAt: new Date().toISOString(),
  };

  if (existing?.id != null) {
    await db.documents.put(next);
  } else {
    await db.documents.add(next);
  }
}

export async function upsertPromotionDocument(
  facultyId: number,
  promotionIndex: number,
  payload: Partial<Pick<FacultyDocument, 'title' | 'fileData' | 'fileName' | 'mimeType' | 'fileSize' | 'externalUrl'>>
): Promise<void> {
  const existingList = await db.documents
    .where('[facultyId+docKey]')
    .equals([facultyId, 'promotion_letter'])
    .toArray();

  const existing = existingList.find((d) => d.promotionIndex === promotionIndex);
  const next: FacultyDocument = {
    ...(existing ?? {
      facultyId,
      docKey: 'promotion_letter',
      promotionIndex,
      title: `Promotion Letter #${promotionIndex}`,
    }),
    ...payload,
    promotionIndex,
    updatedAt: new Date().toISOString(),
  };

  if (existing?.id != null) {
    await db.documents.put(next);
  } else {
    await db.documents.add(next);
  }
}

export async function deleteSingleDocument(facultyId: number, docKey: SingleDocumentKey): Promise<void> {
  await db.documents.where('[facultyId+docKey]').equals([facultyId, docKey]).delete();
}

export async function deletePromotionDocument(facultyId: number, promotionIndex: number): Promise<void> {
  const docs = await db.documents
    .where('[facultyId+docKey]')
    .equals([facultyId, 'promotion_letter'])
    .toArray();
  const target = docs.find((d) => d.promotionIndex === promotionIndex);
  if (target?.id != null) {
    await db.documents.delete(target.id);
  }
}

export async function updateFacultyPromotionCount(record: FacultyRecord, count: number): Promise<void> {
  if (record.id == null) return;
  const clamped = Math.max(0, Math.min(20, Math.floor(count)));
  await db.faculty.update(record.id, { promotionLetterCount: clamped });
}

export async function deleteDocumentsForFaculty(facultyIds: number[]): Promise<void> {
  if (facultyIds.length === 0) return;
  await db.documents.where('facultyId').anyOf(facultyIds).delete();
}
