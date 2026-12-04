import { PDFDocument, StandardFonts, rgb, type PDFImage, type PDFPage } from 'pdf-lib';
import {
  DOCUMENT_DEFINITIONS,
  type FacultyDocument,
  type FacultyRecord,
} from './types';
import { normalizeDepartment } from './departmentUtils';
import { normalizeDesignation } from './designationUtils';
import { formatDegree } from './degreeUtils';
import {
  computeDocumentSummary,
  formatFileSize,
  isDocumentSubmitted,
  isImageDocument,
  isPdfDocument,
  sanitizeExternalUrl,
} from './documentUtils';

const A4_PORTRAIT: [number, number] = [595.28, 841.89];
const A4_LANDSCAPE: [number, number] = [841.89, 595.28];

const COLOR_INK = rgb(0.078, 0.129, 0.239); // #14213d
const COLOR_INK_SOFT = rgb(0.267, 0.314, 0.412); // #445069
const COLOR_BRASS = rgb(0.549, 0.416, 0.247); // #8c6a3f
const COLOR_GREEN = rgb(0.231, 0.431, 0.310); // #3b6e4f
const COLOR_RUST = rgb(0.651, 0.263, 0.180); // #a6432e
const COLOR_PAPER = rgb(0.980, 0.976, 0.961); // #faf9f5
const COLOR_ALT = rgb(0.945, 0.933, 0.894); // #f1eee4
const COLOR_LINE = rgb(0.851, 0.831, 0.780); // #d9d4c7
const COLOR_WHITE = rgb(1, 1, 1);

/**
 * Standard Helvetica/Times fonts in pdf-lib only support WinAnsi (Latin-1 + select 0x80-0x9F).
 * Replace unsupported Unicode glyphs cleanly so PDF generation never fails on filenames or notes.
 */
function toWinAnsiSafe(text: string): string {
  return (text || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '*')
    .replace(/\u2192/g, '->')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '?')
    .trim();
}

function truncateText(text: string, maxChars: number): string {
  const safe = toWinAnsiSafe(text);
  if (safe.length <= maxChars) return safe;
  return `${safe.slice(0, Math.max(0, maxChars - 3))}...`;
}

async function convertBlobToPngBytes(blob: Blob): Promise<Uint8Array> {
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('Could not obtain canvas 2D context');
  }
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();

  const pngBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((out) => {
      if (out) resolve(out);
      else reject(new Error('Canvas PNG export failed'));
    }, 'image/png');
  });
  return new Uint8Array(await pngBlob.arrayBuffer());
}

async function embedImageBlob(pdfDoc: PDFDocument, doc: FacultyDocument): Promise<PDFImage> {
  if (!doc.fileData) {
    throw new Error('Missing image data');
  }
  const mime = (doc.mimeType || '').toLowerCase();
  const name = (doc.fileName || '').toLowerCase();
  const rawBytes = new Uint8Array(await doc.fileData.arrayBuffer());

  if (mime === 'image/jpeg' || mime === 'image/jpg' || /\.jpe?g$/.test(name)) {
    try {
      return await pdfDoc.embedJpg(rawBytes);
    } catch {
      const pngBytes = await convertBlobToPngBytes(doc.fileData);
      return pdfDoc.embedPng(pngBytes);
    }
  }

  if (mime === 'image/png' || /\.png$/.test(name)) {
    try {
      return await pdfDoc.embedPng(rawBytes);
    } catch {
      const pngBytes = await convertBlobToPngBytes(doc.fileData);
      return pdfDoc.embedPng(pngBytes);
    }
  }

  const pngBytes = await convertBlobToPngBytes(doc.fileData);
  return pdfDoc.embedPng(pngBytes);
}

interface OrderedDocSlot {
  orderNum: number;
  title: string;
  doc?: FacultyDocument;
  submitted: boolean;
}

function getOrderedDocumentSlots(
  record: FacultyRecord,
  docs: FacultyDocument[]
): OrderedDocSlot[] {
  const singleMap = new Map<string, FacultyDocument>();
  const promoMap = new Map<number, FacultyDocument>();
  let maxPromoIdx = 0;

  for (const d of docs) {
    if (d.docKey === 'promotion_letter') {
      const idx = d.promotionIndex ?? 1;
      if (idx > maxPromoIdx) maxPromoIdx = idx;
      promoMap.set(idx, d);
    } else {
      singleMap.set(d.docKey, d);
    }
  }

  const slots: OrderedDocSlot[] = [];
  let order = 1;

  for (const def of DOCUMENT_DEFINITIONS) {
    const doc = singleMap.get(def.key);
    slots.push({
      orderNum: order++,
      title: def.label,
      doc,
      submitted: isDocumentSubmitted(doc),
    });
  }

  const promoCount = Math.max(record.promotionLetterCount ?? 0, maxPromoIdx);
  for (let i = 1; i <= promoCount; i++) {
    const doc = promoMap.get(i);
    slots.push({
      orderNum: order++,
      title: doc?.title || `Promotion Letter #${i}`,
      doc,
      submitted: isDocumentSubmitted(doc),
    });
  }

  return slots;
}

function drawPageHeaderBanner(
  page: PDFPage,
  fontBold: Awaited<ReturnType<PDFDocument['embedFont']>>,
  fontRegular: Awaited<ReturnType<PDFDocument['embedFont']>>,
  leftTitle: string,
  rightSubtitle: string
): number {
  const { width, height } = page.getSize();
  const bannerHeight = 46;

  page.drawRectangle({
    x: 0,
    y: height - bannerHeight,
    width,
    height: bannerHeight,
    color: COLOR_INK,
  });

  page.drawRectangle({
    x: 0,
    y: height - bannerHeight,
    width,
    height: 2.5,
    color: COLOR_BRASS,
  });

  page.drawText(truncateText(leftTitle, 58), {
    x: 24,
    y: height - 28,
    size: 12,
    font: fontBold,
    color: COLOR_WHITE,
  });

  const safeRight = truncateText(rightSubtitle, 52);
  const rightWidth = fontRegular.widthOfTextAtSize(safeRight, 9);
  page.drawText(safeRight, {
    x: Math.max(24, width - 24 - rightWidth),
    y: height - 27,
    size: 9,
    font: fontRegular,
    color: COLOR_ALT,
  });

  return bannerHeight;
}

export interface DossierPdfResult {
  blob: Blob;
  fileName: string;
  pageCount: number;
  submittedCount: number;
}

export async function buildFacultyDossierPdf(
  record: FacultyRecord,
  docs: FacultyDocument[]
): Promise<DossierPdfResult> {
  const mergedPdf = await PDFDocument.create();
  mergedPdf.setTitle(toWinAnsiSafe(`${record.facultyName} - Submitted Documents`));
  mergedPdf.setSubject('Faculty Register Documents Dossier');

  const fontBold = await mergedPdf.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await mergedPdf.embedFont(StandardFonts.Helvetica);
  const fontMono = await mergedPdf.embedFont(StandardFonts.Courier);

  // Reserve Page 1 as Cover / Ordered Index
  const coverPage = mergedPdf.addPage(A4_PORTRAIT);

  const slots = getOrderedDocumentSlots(record, docs);
  const pageRanges = new Map<number, string>();

  for (const slot of slots) {
    if (!slot.submitted || !slot.doc) {
      pageRanges.set(slot.orderNum, '-');
      continue;
    }

    const doc = slot.doc;
    const startPageNum = mergedPdf.getPageCount() + 1;
    const headerTitle = `${slot.orderNum}. ${slot.title}`;

    if (doc.fileData && isPdfDocument(doc)) {
      try {
        const srcBytes = new Uint8Array(await doc.fileData.arrayBuffer());
        const srcPdf = await PDFDocument.load(srcBytes, { ignoreEncryption: true });
        const totalSrcPages = srcPdf.getPageCount();
        const srcPages = srcPdf.getPages();

        for (let i = 0; i < totalSrcPages; i++) {
          const srcPage = srcPages[i];
          const { width: srcW, height: srcH } = srcPage.getSize();
          const targetSize = srcW > srcH * 1.1 ? A4_LANDSCAPE : A4_PORTRAIT;
          const outPage = mergedPdf.addPage(targetSize);
          const { width: outW, height: outH } = outPage.getSize();

          const bannerH = drawPageHeaderBanner(
            outPage,
            fontBold,
            fontRegular,
            headerTitle,
            `${record.facultyName} | Page ${i + 1} of ${totalSrcPages}`
          );

          const margin = 22;
          const availW = outW - margin * 2;
          const availH = outH - bannerH - margin * 2;
          const scale = Math.min(availW / srcW, availH / srcH);
          const drawW = srcW * scale;
          const drawH = srcH * scale;
          const drawX = (outW - drawW) / 2;
          const drawY = margin + (availH - drawH) / 2;

          const [embedded] = await mergedPdf.embedPages([srcPage]);
          outPage.drawPage(embedded, {
            x: drawX,
            y: drawY,
            width: drawW,
            height: drawH,
          });
        }
      } catch (err) {
        const outPage = mergedPdf.addPage(A4_PORTRAIT);
        const bannerH = drawPageHeaderBanner(
          outPage,
          fontBold,
          fontRegular,
          headerTitle,
          record.facultyName
        );
        const yBase = outPage.getSize().height - bannerH - 60;
        outPage.drawText('Attached PDF could not be embedded automatically.', {
          x: 36,
          y: yBase,
          size: 13,
          font: fontBold,
          color: COLOR_RUST,
        });
        outPage.drawText(
          truncateText(`File: ${doc.fileName || 'Unknown'} (${formatFileSize(doc.fileSize) || 'N/A'})`, 80),
          { x: 36, y: yBase - 24, size: 10.5, font: fontRegular, color: COLOR_INK }
        );
        outPage.drawText(
          truncateText(`Reason: ${err instanceof Error ? err.message : 'Encrypted or unsupported PDF structure'}`, 85),
          { x: 36, y: yBase - 44, size: 9.5, font: fontRegular, color: COLOR_INK_SOFT }
        );
      }
    } else if (doc.fileData && isImageDocument(doc)) {
      try {
        const embeddedImg = await embedImageBlob(mergedPdf, doc);
        const { width: imgW, height: imgH } = embeddedImg.scale(1);
        const targetSize = imgW > imgH * 1.15 ? A4_LANDSCAPE : A4_PORTRAIT;
        const outPage = mergedPdf.addPage(targetSize);
        const { width: outW, height: outH } = outPage.getSize();

        const bannerH = drawPageHeaderBanner(
          outPage,
          fontBold,
          fontRegular,
          headerTitle,
          `${record.facultyName} | ${doc.fileName || 'Image'}`
        );

        const margin = 24;
        const availW = outW - margin * 2;
        const availH = outH - bannerH - margin * 2;
        const scale = Math.min(availW / imgW, availH / imgH);
        const drawW = imgW * scale;
        const drawH = imgH * scale;
        const drawX = (outW - drawW) / 2;
        const drawY = margin + (availH - drawH) / 2;

        outPage.drawImage(embeddedImg, {
          x: drawX,
          y: drawY,
          width: drawW,
          height: drawH,
        });
      } catch {
        const outPage = mergedPdf.addPage(A4_PORTRAIT);
        const bannerH = drawPageHeaderBanner(
          outPage,
          fontBold,
          fontRegular,
          headerTitle,
          record.facultyName
        );
        const yBase = outPage.getSize().height - bannerH - 60;
        outPage.drawText('Attached image could not be embedded automatically.', {
          x: 36,
          y: yBase,
          size: 13,
          font: fontBold,
          color: COLOR_RUST,
        });
        outPage.drawText(truncateText(`File: ${doc.fileName || 'Unknown'}`, 80), {
          x: 36,
          y: yBase - 24,
          size: 10.5,
          font: fontRegular,
          color: COLOR_INK,
        });
      }
    } else {
      // External link or non-PDF/image file attachment (e.g. .docx)
      const outPage = mergedPdf.addPage(A4_PORTRAIT);
      const bannerH = drawPageHeaderBanner(
        outPage,
        fontBold,
        fontRegular,
        headerTitle,
        record.facultyName
      );
      const { width: outW, height: outH } = outPage.getSize();
      const boxY = outH - bannerH - 180;
      outPage.drawRectangle({
        x: 36,
        y: boxY,
        width: outW - 72,
        height: 130,
        color: COLOR_PAPER,
        borderColor: COLOR_LINE,
        borderWidth: 1,
      });

      outPage.drawText(truncateText(slot.title, 70), {
        x: 54,
        y: boxY + 98,
        size: 13,
        font: fontBold,
        color: COLOR_INK,
      });

      let detailY = boxY + 72;
      if (doc.fileName) {
        outPage.drawText(
          truncateText(`Attached File: ${doc.fileName} (${formatFileSize(doc.fileSize) || 'File'})`, 78),
          { x: 54, y: detailY, size: 10, font: fontRegular, color: COLOR_INK_SOFT }
        );
        detailY -= 20;
      }

      const safeUrl = doc.externalUrl ? sanitizeExternalUrl(doc.externalUrl) : null;
      if (safeUrl) {
        outPage.drawText('External Document URL:', {
          x: 54,
          y: detailY,
          size: 10,
          font: fontBold,
          color: COLOR_BRASS,
        });
        outPage.drawText(truncateText(safeUrl, 82), {
          x: 54,
          y: detailY - 16,
          size: 9.5,
          font: fontMono,
          color: COLOR_INK,
        });
      } else {
        outPage.drawText('This file format cannot be rendered inside PDF pages; open or download from the Documents tab.', {
          x: 54,
          y: detailY,
          size: 9.5,
          font: fontRegular,
          color: COLOR_INK_SOFT,
        });
      }
    }

    const endPageNum = mergedPdf.getPageCount();
    pageRanges.set(
      slot.orderNum,
      startPageNum === endPageNum ? `p. ${startPageNum}` : `p. ${startPageNum}-${endPageNum}`
    );
  }

  // Now populate Cover Page 1 with accurate faculty metadata and ordered index with page numbers
  const { width: coverW, height: coverH } = coverPage.getSize();
  const today = new Date().toISOString().slice(0, 10);
  const summary = computeDocumentSummary(docs, record.promotionLetterCount);

  drawPageHeaderBanner(
    coverPage,
    fontBold,
    fontRegular,
    'FACULTY DOCUMENT DOSSIER',
    `Generated ${today}`
  );

  let y = coverH - 84;
  coverPage.drawText(truncateText(record.facultyName, 50), {
    x: 36,
    y,
    size: 20,
    font: fontBold,
    color: COLOR_INK,
  });

  y -= 20;
  const dept = normalizeDepartment(record.alliedDepartment) || 'Department Unspecified';
  const desig = normalizeDesignation(record.presentDesignation) || 'Designation Unspecified';
  coverPage.drawText(truncateText(`${dept}  |  ${desig}`, 78), {
    x: 36,
    y,
    size: 11,
    font: fontRegular,
    color: COLOR_INK_SOFT,
  });

  y -= 28;
  coverPage.drawRectangle({
    x: 36,
    y: y - 48,
    width: coverW - 72,
    height: 60,
    color: COLOR_PAPER,
    borderColor: COLOR_LINE,
    borderWidth: 1,
  });

  const degreeText = formatDegree(record.highestDegree, record.pursuingPhd) || '-';
  coverPage.drawText(truncateText(`PAN: ${record.panNo || '-'}    APAAR ID: ${record.apaarId || '-'}`, 76), {
    x: 50,
    y: y - 10,
    size: 10,
    font: fontMono,
    color: COLOR_INK,
  });
  coverPage.drawText(
    truncateText(
      `Highest Degree: ${degreeText}    Submitted: ${summary.totalSubmitted} / ${summary.totalExpected} documents`,
      80
    ),
    {
      x: 50,
      y: y - 30,
      size: 10,
      font: fontRegular,
      color: COLOR_INK_SOFT,
    }
  );

  y -= 76;
  coverPage.drawText('Ordered Document Index', {
    x: 36,
    y,
    size: 13,
    font: fontBold,
    color: COLOR_INK,
  });

  y -= 18;
  // Table header
  coverPage.drawRectangle({
    x: 36,
    y: y - 6,
    width: coverW - 72,
    height: 22,
    color: COLOR_ALT,
    borderColor: COLOR_LINE,
    borderWidth: 1,
  });
  coverPage.drawText('#', { x: 46, y, size: 9.5, font: fontBold, color: COLOR_INK_SOFT });
  coverPage.drawText('Document', { x: 70, y, size: 9.5, font: fontBold, color: COLOR_INK_SOFT });
  coverPage.drawText('Status', { x: 355, y, size: 9.5, font: fontBold, color: COLOR_INK_SOFT });
  coverPage.drawText('Pages', { x: 495, y, size: 9.5, font: fontBold, color: COLOR_INK_SOFT });

  y -= 26;
  for (const slot of slots) {
    if (y < 52) break;
    coverPage.drawLine({
      start: { x: 36, y: y - 7 },
      end: { x: coverW - 36, y: y - 7 },
      thickness: 0.6,
      color: COLOR_LINE,
    });

    coverPage.drawText(String(slot.orderNum), {
      x: 46,
      y,
      size: 10,
      font: fontMono,
      color: COLOR_INK_SOFT,
    });

    coverPage.drawText(truncateText(slot.title, 44), {
      x: 70,
      y,
      size: 10,
      font: fontBold,
      color: COLOR_INK,
    });

    coverPage.drawText(slot.submitted ? 'SUBMITTED' : 'NOT SUBMITTED', {
      x: 355,
      y,
      size: 9,
      font: fontBold,
      color: slot.submitted ? COLOR_GREEN : COLOR_RUST,
    });

    coverPage.drawText(pageRanges.get(slot.orderNum) ?? '-', {
      x: 495,
      y,
      size: 9.5,
      font: fontMono,
      color: COLOR_INK_SOFT,
    });

    if (slot.submitted && slot.doc) {
      const attachmentText = slot.doc.fileName
        ? `${slot.doc.fileName}${slot.doc.externalUrl ? ' + Link' : ''}`
        : slot.doc.externalUrl || '';
      if (attachmentText && y - 13 >= 52) {
        y -= 13;
        coverPage.drawText(truncateText(attachmentText, 55), {
          x: 70,
          y,
          size: 8.5,
          font: fontRegular,
          color: COLOR_INK_SOFT,
        });
      }
    }

    y -= 24;
  }

  const pdfBytes = await mergedPdf.save();
  const arrayBuffer = pdfBytes.buffer.slice(
    pdfBytes.byteOffset,
    pdfBytes.byteOffset + pdfBytes.byteLength
  ) as ArrayBuffer;
  const blob = new Blob([arrayBuffer], { type: 'application/pdf' });
  const safeBase = record.facultyName
    .replace(/[^\w\- ]+/g, '')
    .trim()
    .replace(/\s+/g, '_');

  return {
    blob,
    fileName: `${safeBase || 'Faculty'}_Documents_Dossier.pdf`,
    pageCount: mergedPdf.getPageCount(),
    submittedCount: summary.totalSubmitted,
  };
}
