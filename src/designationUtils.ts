import { DESIGNATION_OPTIONS } from './types';

/**
 * Normalizes designation strings entered manually or imported from spreadsheets.
 * Strips carriage returns, collapses multiple spaces/unicode spaces, and unifies
 * variants (including typos like "Assocaiate Professor", "Associate Professor ",
 * "Assoc Professor", etc.) into canonical, precise designation names.
 */
export function normalizeDesignation(raw: string): string {
  if (!raw) return '';

  // Replace unicode whitespace, strip carriage returns, collapse multiple spaces
  const cleaned = raw
    .replace(/[\u00A0\u1680\u2000-\u200B\u202F\u205F\u3000]/g, ' ')
    .replace(/\r/g, '')
    .trim()
    .replace(/\s+/g, ' ');

  if (!cleaned) return '';

  const lower = cleaned.toLowerCase();
  const compact = lower.replace(/[^a-z0-9]/g, '');

  // Distinct specialized professor roles must be checked before generic "Professor"
  if (compact.includes('professorofpractice') || compact.includes('profofpractice')) {
    return 'Professor of Practice';
  }
  if (compact.includes('visitingprof')) {
    return 'Visiting Professor';
  }
  if (compact.includes('adjunctprof')) {
    return 'Adjunct Professor';
  }
  if (compact.includes('emeritus') && compact.includes('prof')) {
    return 'Professor Emeritus';
  }

  // Unify all variants and typos of Associate Professor
  if (
    compact.startsWith('assoc') &&
    (compact.includes('prof') || compact.includes('professor'))
  ) {
    return 'Associate Professor';
  }

  // Unify variants of Assistant Professor
  if (
    (compact.startsWith('assist') || compact.startsWith('asst')) &&
    (compact.includes('prof') || compact.includes('professor'))
  ) {
    return 'Assistant Professor';
  }

  // Pure Professor
  if (compact === 'professor' || compact === 'prof') {
    return 'Professor';
  }

  // Precise academic & leadership roles
  if (compact === 'viceprincipal' || compact === 'vp') {
    return 'Vice Principal';
  }
  if (compact === 'principal') {
    return 'Principal';
  }
  if (compact === 'dean') {
    return 'Dean';
  }
  if (compact === 'hod' || compact === 'headofdepartment' || compact === 'headofdept') {
    return 'Head of Department';
  }
  if (compact === 'seniorlecturer' || compact === 'srlecturer') {
    return 'Senior Lecturer';
  }
  if (compact === 'selectiongradelecturer' || compact === 'lecturerselectiongrade') {
    return 'Selection Grade Lecturer';
  }
  if (compact === 'lecturer' || compact === 'lect') {
    return 'Lecturer';
  }
  if (compact === 'teachingassistant') {
    return 'Teaching Assistant';
  }
  if (compact === 'visitingfaculty') {
    return 'Visiting Faculty';
  }
  if (compact === 'adjunctfaculty') {
    return 'Adjunct Faculty';
  }

  // Exact match against canonical options case-insensitively
  for (const opt of DESIGNATION_OPTIONS) {
    if (opt.toLowerCase() === lower) {
      return opt;
    }
  }

  return cleaned;
}

/**
 * Classifies a normalized designation into one of the 3 AICTE cadre tiers,
 * or returns 'Other' so specialized roles stay precise rather than folded into Professor.
 */
export function getCadreTier(designation: string): 'Professor' | 'Associate Professor' | 'Assistant Professor' | 'Other' {
  const norm = normalizeDesignation(designation);
  if (norm === 'Associate Professor' || /^Associate Professor\b/i.test(norm)) {
    return 'Associate Professor';
  }
  if (norm === 'Assistant Professor' || /^Assistant Professor\b/i.test(norm)) {
    return 'Assistant Professor';
  }
  if (norm === 'Professor' || /^Professor\s*(&|and|,|\/|\()/i.test(norm)) {
    return 'Professor';
  }
  return 'Other';
}
