import type { AssociationNature, FacultyRecord } from './types';
import { normalizeDepartment } from './departmentUtils';
import { normalizeDesignation } from './designationUtils';
import { isPhdDegree } from './degreeUtils';
import { getAcademicYearBounds, wasOnStaffDuringAcademicYear } from './dateUtils';

export interface FacultyFilterCriteria {
  query: string;
  natureFilter: AssociationNature | 'All';
  activeFilter: 'All' | 'Y' | 'N';
  departmentFilter: string;
  designationFilter: string;
  academicYearFilter: string;
}

export function filterFacultyRecords(
  records: FacultyRecord[],
  criteria: FacultyFilterCriteria
): FacultyRecord[] {
  let rows = records;
  if (criteria.natureFilter === 'Regular') {
    rows = rows.filter((r) => r.associationNature === 'Regular');
  } else if (criteria.natureFilter === 'Contract / Ad hoc') {
    rows = rows.filter((r) => r.associationNature !== 'Regular');
  }

  if (criteria.activeFilter !== 'All') {
    rows = rows.filter((r) => r.currentlyAssociated === criteria.activeFilter);
  }

  if (criteria.departmentFilter !== 'All') {
    rows = rows.filter((r) => normalizeDepartment(r.alliedDepartment) === criteria.departmentFilter);
  }

  if (criteria.designationFilter !== 'All') {
    if (criteria.designationFilter === 'Unspecified') {
      rows = rows.filter((r) => !normalizeDesignation(r.presentDesignation));
    } else {
      rows = rows.filter((r) => normalizeDesignation(r.presentDesignation) === criteria.designationFilter);
    }
  }

  if (criteria.academicYearFilter !== 'All') {
    const startYear = Number(criteria.academicYearFilter);
    rows = rows.filter((r) => wasOnStaffDuringAcademicYear(r, startYear));
  }

  if (criteria.query.trim()) {
    const q = criteria.query.trim().toLowerCase();
    const qIsPhd = q === 'phd' || q === 'ph.d' || q === 'ph.d.' || q === 'doctorate';
    const qIsPursuing = q === 'pursuing' || q.includes('pursuing');
    rows = rows.filter(
      (r) =>
        r.facultyName.toLowerCase().includes(q) ||
        r.alliedDepartment.toLowerCase().includes(q) ||
        r.panNo.toLowerCase().includes(q) ||
        (qIsPhd
          ? isPhdDegree(r.highestDegree)
          : qIsPursuing
          ? Boolean(r.pursuingPhd) || r.highestDegree.toLowerCase().includes('pursuing')
          : r.highestDegree.toLowerCase().includes(q)) ||
        normalizeDesignation(r.presentDesignation).toLowerCase().includes(q)
    );
  }

  return rows;
}

export function getDepartmentOptions(records: FacultyRecord[]): string[] {
  const set = new Set(records.map((r) => normalizeDepartment(r.alliedDepartment)).filter(Boolean));
  return [...set].sort((a, b) => a.localeCompare(b));
}

export function getDesignationOptions(records: FacultyRecord[]): string[] {
  const set = new Set<string>();
  let hasUnspecified = false;
  for (const r of records) {
    const norm = normalizeDesignation(r.presentDesignation);
    if (norm) set.add(norm);
    else hasUnspecified = true;
  }
  const list = [...set].sort((a, b) => a.localeCompare(b));
  if (hasUnspecified) list.push('Unspecified');
  return list;
}

export function getAcademicYearOptions(records: FacultyRecord[]): { value: string; label: string }[] {
  const currentCalendarYear = new Date().getFullYear();
  let earliest = currentCalendarYear;
  records.forEach((r) => {
    if (r.dateOfJoiningInstitution) {
      const y = Number(r.dateOfJoiningInstitution.slice(0, 4));
      if (!isNaN(y) && y < earliest) earliest = y;
    }
  });
  const latest = currentCalendarYear + 1;
  const years: number[] = [];
  for (let y = latest; y >= earliest; y--) years.push(y);
  return years.map((y) => ({ value: String(y), label: getAcademicYearBounds(y).label }));
}
