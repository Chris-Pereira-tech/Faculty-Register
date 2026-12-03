export type AssociationNature = 'Regular' | 'Contract / Ad hoc';
export type ContractBasis = 'Full time' | 'Part time' | '';
export type YesNo = 'Y' | 'N';

export interface FacultyRecord {
  id?: number; // Dexie auto-increment primary key
  alliedDepartment: string;
  facultyName: string;
  panNo: string;
  apaarId: string;
  highestDegree: string;
  university: string;
  specialization: string;
  degreeCompletionDate: string; // ISO date string — as per convocation, optional
  dateOfJoiningInstitution: string; // ISO date string
  experienceYears: string;
  designationAtJoining: string;
  presentDesignation: string;
  professorDesignationDate: string; // ISO date string, optional
  associationNature: AssociationNature;
  contractBasis: ContractBasis;
  currentlyAssociated: YesNo;
  dateOfLeaving: string; // ISO date string, only if currentlyAssociated === 'N'
  pursuingPhd?: boolean;
  promotionLetterCount?: number;
}

// Official 16-column order kept intact for institutional export; the
// convocation date is appended at the end so it doesn't disturb that layout.
export const FACULTY_COLUMNS: { key: keyof FacultyRecord; label: string }[] = [
  { key: 'alliedDepartment', label: 'Allied Department Name' },
  { key: 'facultyName', label: 'Name of the Faculty' },
  { key: 'panNo', label: 'PAN No.' },
  { key: 'apaarId', label: 'APAAR Faculty ID (if any)' },
  { key: 'highestDegree', label: 'Highest Degree' },
  { key: 'university', label: 'University' },
  { key: 'specialization', label: 'Area of Specialization' },
  { key: 'dateOfJoiningInstitution', label: 'Date of Joining in this Institution' },
  { key: 'experienceYears', label: 'Experience in years in current Institute' },
  { key: 'designationAtJoining', label: 'Designation at Time of Joining in this Institution' },
  { key: 'presentDesignation', label: 'Present Designation' },
  { key: 'professorDesignationDate', label: 'The date on which Designated as Professor / Associate Professor if any' },
  { key: 'associationNature', label: 'Nature of Association (Regular / Contract / Ad hoc)' },
  { key: 'contractBasis', label: 'If contractual mention Full time or Part time / hourly based' },
  { key: 'currentlyAssociated', label: 'Currently Associated (Y/N)' },
  { key: 'dateOfLeaving', label: 'Date of Leaving if any (In case Currently Associated is No)' },
  { key: 'degreeCompletionDate', label: 'Date of Completion of Degree (as per Convocation)' },
];

export const DEPARTMENT_OPTIONS = [
  'Computer Engineering',
  'Computer Science Engineering',
  'Electronics and Computer Science',
  'Mechanical',
];

export const DEGREE_OPTIONS = [
  'ME',
  'PhD',
];

export const DESIGNATION_OPTIONS = [
  'Professor',
  'Associate Professor',
  'Assistant Professor',
  'Professor of Practice',
  'Head of Department',
  'Principal',
  'Vice Principal',
  'Dean',
  'Senior Lecturer',
  'Lecturer',
  'Teaching Assistant',
  'Visiting Faculty',
  'Adjunct Faculty',
];

export type SingleDocumentKey =
  | 'concol_approval'
  | 'pan_card'
  | 'aadhaar_card'
  | 'be_marksheet'
  | 'me_marksheet'
  | 'joining_letter';

export type DocumentKey = SingleDocumentKey | 'promotion_letter';

export interface DocumentDefinition {
  key: SingleDocumentKey;
  label: string;
  shortLabel: string;
  category: 'Approval & Appointment' | 'Identity' | 'Academic';
  description: string;
}

export const DOCUMENT_DEFINITIONS: DocumentDefinition[] = [
  {
    key: 'concol_approval',
    label: 'Concol / University Approval Certificate',
    shortLabel: 'Concol Approval',
    category: 'Approval & Appointment',
    description: 'University concurrence / approval certificate',
  },
  {
    key: 'joining_letter',
    label: 'Joining Letter',
    shortLabel: 'Joining Letter',
    category: 'Approval & Appointment',
    description: 'Appointment / institutional joining letter',
  },
  {
    key: 'pan_card',
    label: 'PAN Card',
    shortLabel: 'PAN Card',
    category: 'Identity',
    description: 'Permanent Account Number card copy',
  },
  {
    key: 'aadhaar_card',
    label: 'Aadhaar Card',
    shortLabel: 'Aadhaar Card',
    category: 'Identity',
    description: 'Aadhaar identity verification document',
  },
  {
    key: 'be_marksheet',
    label: 'B.E. Passing Certificate / Marksheet',
    shortLabel: 'B.E. Marksheet',
    category: 'Academic',
    description: 'Undergraduate degree passing marksheet or certificate',
  },
  {
    key: 'me_marksheet',
    label: 'M.E. Passing Certificate / Marksheet',
    shortLabel: 'M.E. Marksheet',
    category: 'Academic',
    description: 'Postgraduate degree passing marksheet or certificate',
  },
];

export interface FacultyDocument {
  id?: number;
  facultyId: number;
  docKey: DocumentKey;
  title: string;
  promotionIndex?: number; // 1-based slot index when docKey === 'promotion_letter'
  fileName?: string;
  mimeType?: string;
  fileSize?: number;
  fileData?: Blob;
  externalUrl?: string;
  updatedAt: string;
}

export type DraftFacultyDocument = Omit<FacultyDocument, 'id' | 'facultyId'>;
