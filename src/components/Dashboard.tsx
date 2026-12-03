import { useMemo, useState } from 'react';
import type { FacultyRecord } from '../types';
import { normalizeDepartment } from '../departmentUtils';
import { getCadreTier, normalizeDesignation } from '../designationUtils';
import { isPhdDegree, parseDegree } from '../degreeUtils';
import { calcExperienceYears } from '../dateUtils';

interface DashboardProps {
  records: FacultyRecord[];
  onNavigateToRegister: (filters?: {
    department?: string;
    designation?: string;
    status?: 'All' | 'Y' | 'N';
    query?: string;
  }) => void;
}

function getDepartmentCode(name: string): string {
  const norm = normalizeDepartment(name);
  if (norm === 'Computer Engineering') return 'CE';
  if (norm === 'Computer Science Engineering') return 'CSE';
  if (norm === 'Electronics and Computer Science') return 'ECS';
  if (norm === 'Mechanical') return 'MECH';
  const words = norm.split(/\s+/).filter(Boolean);
  if (words.length > 1) {
    return words.map((w) => w[0].toUpperCase()).join('').slice(0, 4);
  }
  return norm.slice(0, 4).toUpperCase();
}

function DonutChart({
  phd,
  pursuing,
  me,
  other,
  total,
  phdPct,
}: {
  phd: number;
  pursuing: number;
  me: number;
  other: number;
  total: number;
  phdPct: number;
}) {
  const r = 38;
  const C = 2 * Math.PI * r; // ~238.761

  if (total === 0) {
    return (
      <div className="donut-chart-wrap">
        <svg viewBox="0 0 100 100" className="donut-svg">
          <circle cx="50" cy="50" r={r} fill="transparent" stroke="var(--line)" strokeWidth="12" />
          <text x="50" y="55" textAnchor="middle" className="donut-center-sub">0 Records</text>
        </svg>
      </div>
    );
  }

  const phdLen = (phd / total) * C;
  const pursuingLen = (pursuing / total) * C;
  const meLen = (me / total) * C;
  const otherLen = (other / total) * C;

  const phdOffset = 0;
  const pursuingOffset = phdLen;
  const meOffset = phdLen + pursuingLen;
  const otherOffset = phdLen + pursuingLen + meLen;

  return (
    <div className="donut-chart-wrap">
      <svg viewBox="0 0 100 100" className="donut-svg">
        <circle cx="50" cy="50" r={r} fill="transparent" stroke="var(--paper-alt)" strokeWidth="12" />

        {phd > 0 && (
          <circle
            cx="50"
            cy="50"
            r={r}
            fill="transparent"
            stroke="var(--brass)"
            strokeWidth="12"
            strokeDasharray={`${phdLen} ${C - phdLen}`}
            strokeDashoffset={-phdOffset}
            transform="rotate(-90 50 50)"
          />
        )}

        {pursuing > 0 && (
          <circle
            cx="50"
            cy="50"
            r={r}
            fill="transparent"
            stroke="#2563eb"
            strokeWidth="12"
            strokeDasharray={`${pursuingLen} ${C - pursuingLen}`}
            strokeDashoffset={-pursuingOffset}
            transform="rotate(-90 50 50)"
          />
        )}

        {me > 0 && (
          <circle
            cx="50"
            cy="50"
            r={r}
            fill="transparent"
            stroke="var(--green)"
            strokeWidth="12"
            strokeDasharray={`${meLen} ${C - meLen}`}
            strokeDashoffset={-meOffset}
            transform="rotate(-90 50 50)"
          />
        )}

        {other > 0 && (
          <circle
            cx="50"
            cy="50"
            r={r}
            fill="transparent"
            stroke="var(--line-strong)"
            strokeWidth="12"
            strokeDasharray={`${otherLen} ${C - otherLen}`}
            strokeDashoffset={-otherOffset}
            transform="rotate(-90 50 50)"
          />
        )}

        <text x="50" y="48" textAnchor="middle" className="donut-center-val">
          {phdPct}%
        </text>
        <text x="50" y="61" textAnchor="middle" className="donut-center-sub">
          Ph.D. Ratio
        </text>
      </svg>
    </div>
  );
}

export default function Dashboard({ records, onNavigateToRegister }: DashboardProps) {
  const [selectedDept, setSelectedDept] = useState<string>('All');
  const [activeOnly, setActiveOnly] = useState<boolean>(true);

  // Departments available in data
  const departmentOptions = useMemo(() => {
    const set = new Set(records.map((r) => normalizeDepartment(r.alliedDepartment)).filter(Boolean));
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [records]);

  // Filter records by department scope
  const scopedRecords = useMemo(() => {
    if (selectedDept === 'All') return records;
    return records.filter((r) => normalizeDepartment(r.alliedDepartment) === selectedDept);
  }, [records, selectedDept]);

  // Primary evaluation subset (Active only by default, or all staff)
  const evalRecords = useMemo(() => {
    if (!activeOnly) return scopedRecords;
    return scopedRecords.filter((r) => r.currentlyAssociated === 'Y');
  }, [scopedRecords, activeOnly]);

  // Core metrics calculation
  const totalInScope = scopedRecords.length;
  const activeCount = scopedRecords.filter((r) => r.currentlyAssociated === 'Y').length;
  const leftCount = scopedRecords.filter((r) => r.currentlyAssociated === 'N').length;
  const activeRate = totalInScope > 0 ? Math.round((activeCount / totalInScope) * 100) : 0;

  // Qualifications
  const qualificationStats = useMemo(() => {
    let phd = 0;
    let pursuing = 0;
    let me = 0;
    let other = 0;

    evalRecords.forEach((r) => {
      if (isPhdDegree(r.highestDegree)) {
        phd++;
      } else {
        const { baseDegree, pursuingPhd } = parseDegree(r.highestDegree);
        const isPursuing = r.pursuingPhd ?? pursuingPhd;
        if (isPursuing) {
          pursuing++;
        } else if (baseDegree === 'ME') {
          me++;
        } else {
          other++;
        }
      }
    });

    const total = evalRecords.length;
    const phdPct = total > 0 ? Math.round((phd / total) * 100) : 0;
    const pursuingPct = total > 0 ? Math.round((pursuing / total) * 100) : 0;
    const mePct = total > 0 ? Math.round((me / total) * 100) : 0;
    const otherPct = total > 0 ? Math.round((other / total) * 100) : 0;

    return { phd, pursuing, me, other, phdPct, pursuingPct, mePct, otherPct, total };
  }, [evalRecords]);

  // Cadre / Designation distribution
  const cadreStats = useMemo(() => {
    let prof = 0;
    let assoc = 0;
    let asst = 0;
    let other = 0;
    const otherMap = new Map<string, number>();

    evalRecords.forEach((r) => {
      const norm = normalizeDesignation(r.presentDesignation);
      const tier = getCadreTier(norm);
      if (tier === 'Associate Professor') {
        assoc++;
      } else if (tier === 'Assistant Professor') {
        asst++;
      } else if (tier === 'Professor') {
        prof++;
      } else {
        other++;
        const label = norm || 'Unspecified';
        otherMap.set(label, (otherMap.get(label) ?? 0) + 1);
      }
    });

    const total = evalRecords.length;
    const profPct = total > 0 ? Math.round((prof / total) * 100) : 0;
    const assocPct = total > 0 ? Math.round((assoc / total) * 100) : 0;
    const asstPct = total > 0 ? Math.round((asst / total) * 100) : 0;
    const otherPct = total > 0 ? Math.round((other / total) * 100) : 0;
    const otherDetails = Array.from(otherMap.entries())
      .map(([name, count]) => ({
        name,
        count,
        pct: total > 0 ? Math.round((count / total) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

    return { prof, assoc, asst, other, profPct, assocPct, asstPct, otherPct, otherDetails, total };
  }, [evalRecords]);

  // Association nature (Regular vs Contract)
  const associationStats = useMemo(() => {
    const regular = evalRecords.filter((r) => r.associationNature === 'Regular').length;
    const contract = evalRecords.filter((r) => r.associationNature !== 'Regular').length;
    const total = evalRecords.length;
    const regularPct = total > 0 ? Math.round((regular / total) * 100) : 0;
    const contractPct = total > 0 ? Math.round((contract / total) * 100) : 0;
    return { regular, contract, regularPct, contractPct, total };
  }, [evalRecords]);

  // Average experience & Tenure bands
  const experienceStats = useMemo(() => {
    let sum = 0;
    let count = 0;
    let under2 = 0;
    let twoTo5 = 0;
    let fiveTo10 = 0;
    let over10 = 0;

    evalRecords.forEach((r) => {
      const expStr = r.experienceYears || calcExperienceYears(r.dateOfJoiningInstitution);
      const exp = parseFloat(expStr);
      if (!isNaN(exp)) {
        sum += exp;
        count++;
        if (exp < 2) under2++;
        else if (exp < 5) twoTo5++;
        else if (exp < 10) fiveTo10++;
        else over10++;
      }
    });

    const avg = count > 0 ? (sum / count).toFixed(1) : '0';
    return { avg, count, under2, twoTo5, fiveTo10, over10 };
  }, [evalRecords]);

  // Department-wise comparison table
  const departmentBreakdown = useMemo(() => {
    const map = new Map<
      string,
      {
        total: number;
        active: number;
        phd: number;
        pursuing: number;
        prof: number;
        assoc: number;
        asst: number;
        otherDesignations: Map<string, number>;
        regular: number;
        contract: number;
        expSum: number;
        expCount: number;
      }
    >();

    records.forEach((r) => {
      const dept = normalizeDepartment(r.alliedDepartment) || 'Unspecified';
      let entry = map.get(dept);
      if (!entry) {
        entry = {
          total: 0,
          active: 0,
          phd: 0,
          pursuing: 0,
          prof: 0,
          assoc: 0,
          asst: 0,
          otherDesignations: new Map(),
          regular: 0,
          contract: 0,
          expSum: 0,
          expCount: 0,
        };
        map.set(dept, entry);
      }

      entry.total++;
      const isActive = r.currentlyAssociated === 'Y';
      if (isActive) entry.active++;

      if (!activeOnly || isActive) {
        if (isPhdDegree(r.highestDegree)) {
          entry.phd++;
        } else {
          const { pursuingPhd } = parseDegree(r.highestDegree);
          const isPursuing = r.pursuingPhd ?? pursuingPhd;
          if (isPursuing) entry.pursuing++;
        }

        const norm = normalizeDesignation(r.presentDesignation);
        const tier = getCadreTier(norm);
        if (tier === 'Associate Professor') entry.assoc++;
        else if (tier === 'Assistant Professor') entry.asst++;
        else if (tier === 'Professor') entry.prof++;
        else {
          const label = norm || 'Unspecified';
          entry.otherDesignations.set(label, (entry.otherDesignations.get(label) ?? 0) + 1);
        }

        if (r.associationNature === 'Regular') entry.regular++;
        else entry.contract++;

        const expStr = r.experienceYears || calcExperienceYears(r.dateOfJoiningInstitution);
        const exp = parseFloat(expStr);
        if (!isNaN(exp)) {
          entry.expSum += exp;
          entry.expCount++;
        }
      }
    });

    return Array.from(map.entries())
      .map(([name, data]) => ({
        name,
        ...data,
        otherList: Array.from(data.otherDesignations.entries())
          .map(([label, count]) => ({ label, count }))
          .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
        avgExp: data.expCount > 0 ? (data.expSum / data.expCount).toFixed(1) : '—',
        evalCount: activeOnly ? data.active : data.total,
        phdPct: (activeOnly ? data.active : data.total) > 0
          ? Math.round((data.phd / (activeOnly ? data.active : data.total)) * 100)
          : 0,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [records, activeOnly]);

  if (records.length === 0) {
    return (
      <div className="panel">
        <div className="empty-state">
          <h3>No records in register</h3>
          <p>Add faculty records or import an Excel spreadsheet to view the analytics dashboard.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-container">
      {/* Scope and filter banner */}
      <div className="panel dashboard-header-panel">
        <div className="dashboard-header-row">
          <div>
            <div className="dashboard-tag-row">
              <span className="dashboard-tag">Faculty Analytics</span>
            </div>
            <h2 className="dashboard-title">Institutional Faculty Overview</h2>
            <p className="dashboard-subtitle">
              Live staffing metrics, Ph.D. ratios, cadre balance, and department analytics.
            </p>
          </div>
          <div className="dashboard-controls">
            <div className="control-field">
              <label htmlFor="deptScope">Department</label>
              <div className="select-wrapper">
                <select
                  id="deptScope"
                  className="control-select"
                  value={selectedDept}
                  onChange={(e) => setSelectedDept(e.target.value)}
                >
                  <option value="All">All Departments ({records.length})</option>
                  {departmentOptions.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="control-field">
              <label>Staff Scope</label>
              <div className="dashboard-toggle-group">
                <button
                  type="button"
                  className={`toggle-btn ${activeOnly ? 'active' : ''}`}
                  onClick={() => setActiveOnly(true)}
                  title="Include only currently associated faculty"
                >
                  Active <span className="toggle-badge">{activeCount}</span>
                </button>
                <button
                  type="button"
                  className={`toggle-btn ${!activeOnly ? 'active' : ''}`}
                  onClick={() => setActiveOnly(false)}
                  title="Include all faculty records, including left"
                >
                  All <span className="toggle-badge">{totalInScope}</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              className="btn btn--ghost action-header-btn"
              onClick={() =>
                onNavigateToRegister({
                  department: selectedDept !== 'All' ? selectedDept : undefined,
                  status: activeOnly ? 'Y' : 'All',
                })
              }
              title="Open the faculty ledger with these filters"
            >
              Open in Register →
            </button>
          </div>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="dashboard-kpi-grid">
        {/* Card 1: Active Faculty Strength */}
        <div
          className="kpi-card"
          onClick={() =>
            onNavigateToRegister({
              department: selectedDept !== 'All' ? selectedDept : undefined,
              status: 'Y',
            })
          }
          role="button"
          tabIndex={0}
          title="Click to view active faculty"
        >
          <div className="kpi-card__header">
            <div className="kpi-card__header-left">
              <div className="kpi-icon-wrap kpi-icon-wrap--green">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </div>
              <span className="kpi-label">Active Faculty</span>
            </div>
            <span className="kpi-badge kpi-badge--green">{activeRate}% on staff</span>
          </div>
          <div className="kpi-value">{activeCount}</div>
          <div className="kpi-bar-track">
            <div className="kpi-bar-fill kpi-bar-fill--green" style={{ width: `${activeRate}%` }} />
          </div>
          <div className="kpi-foot">
            <span>Total on file: <strong>{totalInScope}</strong></span>
            {leftCount > 0 && <span className="kpi-foot-sub">({leftCount} left)</span>}
          </div>
        </div>

        {/* Card 2: Ph.D. Holders */}
        <div
          className="kpi-card"
          onClick={() =>
            onNavigateToRegister({
              department: selectedDept !== 'All' ? selectedDept : undefined,
              status: activeOnly ? 'Y' : 'All',
              query: 'PhD',
            })
          }
          role="button"
          tabIndex={0}
          title="Click to view Ph.D. holders in register"
        >
          <div className="kpi-card__header">
            <div className="kpi-card__header-left">
              <div className="kpi-icon-wrap kpi-icon-wrap--brass">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                  <path d="M6 12v5c3 3 9 3 12 0v-5" />
                </svg>
              </div>
              <span className="kpi-label">Ph.D. Holders</span>
            </div>
            <span className="kpi-badge kpi-badge--brass">{qualificationStats.phdPct}%</span>
          </div>
          <div className="kpi-value">{qualificationStats.phd}</div>
          <div className="kpi-bar-track">
            <div className="kpi-bar-fill kpi-bar-fill--brass" style={{ width: `${qualificationStats.phdPct}%` }} />
          </div>
          <div className="kpi-foot">
            <span>Faculty with Ph.D.</span>
            <span className="kpi-foot-sub">{evalRecords.length - qualificationStats.phd} non-Ph.D.</span>
          </div>
        </div>

        {/* Card 3: Pursuing Ph.D. */}
        <div
          className="kpi-card"
          onClick={() =>
            onNavigateToRegister({
              department: selectedDept !== 'All' ? selectedDept : undefined,
              status: activeOnly ? 'Y' : 'All',
              query: 'pursuing',
            })
          }
          role="button"
          tabIndex={0}
          title="Click to view faculty pursuing Ph.D. in register"
        >
          <div className="kpi-card__header">
            <div className="kpi-card__header-left">
              <div className="kpi-icon-wrap kpi-icon-wrap--blue">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                  <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                </svg>
              </div>
              <span className="kpi-label">Pursuing Ph.D.</span>
            </div>
            <span className="kpi-badge kpi-badge--blue">{qualificationStats.pursuingPct}%</span>
          </div>
          <div className="kpi-value">{qualificationStats.pursuing}</div>
          <div className="kpi-bar-track">
            <div className="kpi-bar-fill kpi-bar-fill--blue" style={{ width: `${qualificationStats.pursuingPct}%` }} />
          </div>
          <div className="kpi-foot">
            <span>Enrolled in Ph.D. programs</span>
            <span className="kpi-foot-sub">M.E. qualification</span>
          </div>
        </div>

        {/* Card 4: Regular Cadre */}
        <div
          className="kpi-card"
          onClick={() =>
            onNavigateToRegister({
              department: selectedDept !== 'All' ? selectedDept : undefined,
              status: activeOnly ? 'Y' : 'All',
            })
          }
          role="button"
          tabIndex={0}
          title="Regular vs Contract faculty"
        >
          <div className="kpi-card__header">
            <div className="kpi-card__header-left">
              <div className="kpi-icon-wrap kpi-icon-wrap--green">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </div>
              <span className="kpi-label">Regular Faculty</span>
            </div>
            <span className="kpi-badge kpi-badge--green">{associationStats.regularPct}%</span>
          </div>
          <div className="kpi-value">{associationStats.regular}</div>
          <div className="kpi-bar-track">
            <div className="kpi-bar-fill kpi-bar-fill--green" style={{ width: `${associationStats.regularPct}%` }} />
          </div>
          <div className="kpi-foot">
            <span>Contract / Ad hoc: <strong>{associationStats.contract}</strong></span>
          </div>
        </div>

        {/* Card 5: Average Experience */}
        <div className="kpi-card">
          <div className="kpi-card__header">
            <div className="kpi-card__header-left">
              <div className="kpi-icon-wrap kpi-icon-wrap--gray">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              </div>
              <span className="kpi-label">Avg. Retention</span>
            </div>
            <span className="kpi-badge kpi-badge--gray">{experienceStats.count} tracked</span>
          </div>
          <div className="kpi-value">{experienceStats.avg} <small className="kpi-unit">yrs</small></div>
          <div className="kpi-bar-track">
            <div
              className="kpi-bar-fill kpi-bar-fill--gray"
              style={{ width: `${Math.min(100, Math.round((parseFloat(experienceStats.avg) / 25) * 100))}%` }}
            />
          </div>
          <div className="kpi-foot">
            <span>Mean tenure in institution</span>
          </div>
        </div>
      </div>

      {/* Analytics Rows */}
      <div className="dashboard-grid-two">
        {/* Panel A: Qualification Profile with Donut & Breakdown */}
        <div className="panel chart-panel">
          <div className="chart-panel__header">
            <div>
              <h3 className="chart-panel__title">Highest Degree Distribution</h3>
              <p className="chart-panel__sub">Academic qualification mix across faculty ({evalRecords.length})</p>
            </div>
            <span className="stat-pill-label">
              Total Ph.D. + Pursuing: <strong>{qualificationStats.phd + qualificationStats.pursuing}</strong>
            </span>
          </div>

          <div className="chart-panel__content-split">
            {/* Donut Chart */}
            <DonutChart
              phd={qualificationStats.phd}
              pursuing={qualificationStats.pursuing}
              me={qualificationStats.me}
              other={qualificationStats.other}
              total={evalRecords.length}
              phdPct={qualificationStats.phdPct}
            />

            {/* Breakdown List */}
            <div className="breakdown-list flex-1">
              <div
                className="breakdown-row clickable"
                onClick={() =>
                  onNavigateToRegister({
                    department: selectedDept !== 'All' ? selectedDept : undefined,
                    status: activeOnly ? 'Y' : 'All',
                    query: 'PhD',
                  })
                }
                role="button"
                tabIndex={0}
                title="Click to view Ph.D. holders in register"
              >
                <div className="breakdown-label">
                  <span className="legend-dot segment--phd" />
                  <span>Ph.D.</span>
                </div>
                <div className="breakdown-center-bar">
                  <div className="mini-meter-track">
                    <div className="mini-meter-fill segment--phd" style={{ width: `${qualificationStats.phdPct}%` }} />
                  </div>
                </div>
                <div className="breakdown-stat">
                  <strong>{qualificationStats.phd}</strong>
                  <span className="breakdown-pct">{qualificationStats.phdPct}%</span>
                </div>
              </div>

              <div
                className="breakdown-row clickable"
                onClick={() =>
                  onNavigateToRegister({
                    department: selectedDept !== 'All' ? selectedDept : undefined,
                    status: activeOnly ? 'Y' : 'All',
                    query: 'pursuing',
                  })
                }
                role="button"
                tabIndex={0}
                title="Click to view faculty pursuing Ph.D. in register"
              >
                <div className="breakdown-label">
                  <span className="legend-dot segment--pursuing" />
                  <span>M.E. (Pursuing Ph.D.)</span>
                </div>
                <div className="breakdown-center-bar">
                  <div className="mini-meter-track">
                    <div className="mini-meter-fill segment--pursuing" style={{ width: `${qualificationStats.pursuingPct}%` }} />
                  </div>
                </div>
                <div className="breakdown-stat">
                  <strong>{qualificationStats.pursuing}</strong>
                  <span className="breakdown-pct">{qualificationStats.pursuingPct}%</span>
                </div>
              </div>

              <div
                className="breakdown-row clickable"
                onClick={() =>
                  onNavigateToRegister({
                    department: selectedDept !== 'All' ? selectedDept : undefined,
                    status: activeOnly ? 'Y' : 'All',
                    query: 'ME',
                  })
                }
                role="button"
                tabIndex={0}
                title="Click to view M.E. faculty in register"
              >
                <div className="breakdown-label">
                  <span className="legend-dot segment--me" />
                  <span>M.E.</span>
                </div>
                <div className="breakdown-center-bar">
                  <div className="mini-meter-track">
                    <div className="mini-meter-fill segment--me" style={{ width: `${qualificationStats.mePct}%` }} />
                  </div>
                </div>
                <div className="breakdown-stat">
                  <strong>{qualificationStats.me}</strong>
                  <span className="breakdown-pct">{qualificationStats.mePct}%</span>
                </div>
              </div>

              {qualificationStats.other > 0 && (
                <div className="breakdown-row">
                  <div className="breakdown-label">
                    <span className="legend-dot segment--other" />
                    <span>Other degrees</span>
                  </div>
                  <div className="breakdown-center-bar">
                    <div className="mini-meter-track">
                      <div className="mini-meter-fill segment--other" style={{ width: `${qualificationStats.otherPct}%` }} />
                    </div>
                  </div>
                  <div className="breakdown-stat">
                    <strong>{qualificationStats.other}</strong>
                    <span className="breakdown-pct">{qualificationStats.otherPct}%</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Panel B: Cadre Distribution */}
        <div className="panel chart-panel">
          <div className="chart-panel__header">
            <div>
              <h3 className="chart-panel__title">Cadre & Designation Structure</h3>
              <p className="chart-panel__sub">
                Distribution across Professor, Associate Professor, and Assistant Professor tiers
              </p>
            </div>
            <span className="stat-pill-label">
              Target Ratio: <strong>1 : 2 : 6</strong>
            </span>
          </div>

          {/* Stacked bar */}
          <div className="stacked-bar">
            {cadreStats.prof > 0 && (
              <div
                className="stacked-bar__segment segment--prof"
                style={{ width: `${(cadreStats.prof / evalRecords.length) * 100}%` }}
                title={`Professor: ${cadreStats.prof} (${cadreStats.profPct}%)`}
              />
            )}
            {cadreStats.assoc > 0 && (
              <div
                className="stacked-bar__segment segment--assoc"
                style={{ width: `${(cadreStats.assoc / evalRecords.length) * 100}%` }}
                title={`Associate Professor: ${cadreStats.assoc} (${cadreStats.assocPct}%)`}
              />
            )}
            {cadreStats.asst > 0 && (
              <div
                className="stacked-bar__segment segment--asst"
                style={{ width: `${(cadreStats.asst / evalRecords.length) * 100}%` }}
                title={`Assistant Professor: ${cadreStats.asst} (${cadreStats.asstPct}%)`}
              />
            )}
            {cadreStats.other > 0 && (
              <div
                className="stacked-bar__segment segment--other"
                style={{ width: `${(cadreStats.other / evalRecords.length) * 100}%` }}
                title={`Other: ${cadreStats.other} (${cadreStats.otherPct}%)`}
              />
            )}
          </div>

          <div className="breakdown-list">
            <div
              className="breakdown-row clickable"
              onClick={() =>
                onNavigateToRegister({
                  department: selectedDept !== 'All' ? selectedDept : undefined,
                  designation: 'Professor',
                  status: activeOnly ? 'Y' : 'All',
                })
              }
              role="button"
              tabIndex={0}
              title="Click to view Professors in register"
            >
              <div className="breakdown-label">
                <span className="legend-dot segment--prof" />
                <span>Professors</span>
              </div>
              <div className="breakdown-center-bar">
                <div className="mini-meter-track">
                  <div className="mini-meter-fill segment--prof" style={{ width: `${cadreStats.profPct}%` }} />
                </div>
              </div>
              <div className="breakdown-stat">
                <strong>{cadreStats.prof}</strong>
                <span className="breakdown-pct">{cadreStats.profPct}%</span>
              </div>
            </div>

            <div
              className="breakdown-row clickable"
              onClick={() =>
                onNavigateToRegister({
                  department: selectedDept !== 'All' ? selectedDept : undefined,
                  designation: 'Associate Professor',
                  status: activeOnly ? 'Y' : 'All',
                })
              }
              role="button"
              tabIndex={0}
              title="Click to view Associate Professors in register"
            >
              <div className="breakdown-label">
                <span className="legend-dot segment--assoc" />
                <span>Associate Professors</span>
              </div>
              <div className="breakdown-center-bar">
                <div className="mini-meter-track">
                  <div className="mini-meter-fill segment--assoc" style={{ width: `${cadreStats.assocPct}%` }} />
                </div>
              </div>
              <div className="breakdown-stat">
                <strong>{cadreStats.assoc}</strong>
                <span className="breakdown-pct">{cadreStats.assocPct}%</span>
              </div>
            </div>

            <div
              className="breakdown-row clickable"
              onClick={() =>
                onNavigateToRegister({
                  department: selectedDept !== 'All' ? selectedDept : undefined,
                  designation: 'Assistant Professor',
                  status: activeOnly ? 'Y' : 'All',
                })
              }
              role="button"
              tabIndex={0}
              title="Click to view Assistant Professors in register"
            >
              <div className="breakdown-label">
                <span className="legend-dot segment--asst" />
                <span>Assistant Professors</span>
              </div>
              <div className="breakdown-center-bar">
                <div className="mini-meter-track">
                  <div className="mini-meter-fill segment--asst" style={{ width: `${cadreStats.asstPct}%` }} />
                </div>
              </div>
              <div className="breakdown-stat">
                <strong>{cadreStats.asst}</strong>
                <span className="breakdown-pct">{cadreStats.asstPct}%</span>
              </div>
            </div>

            {cadreStats.otherDetails.map((item) => (
              <div
                key={item.name}
                className="breakdown-row clickable"
                onClick={() =>
                  onNavigateToRegister({
                    department: selectedDept !== 'All' ? selectedDept : undefined,
                    designation: item.name,
                    status: activeOnly ? 'Y' : 'All',
                  })
                }
                role="button"
                tabIndex={0}
                title={`Click to view ${item.name} in register`}
              >
                <div className="breakdown-label">
                  <span className="legend-dot segment--other" />
                  <span>{item.name}</span>
                </div>
                <div className="breakdown-center-bar">
                  <div className="mini-meter-track">
                    <div className="mini-meter-fill segment--other" style={{ width: `${item.pct}%` }} />
                  </div>
                </div>
                <div className="breakdown-stat">
                  <strong>{item.count}</strong>
                  <span className="breakdown-pct">{item.pct}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Experience & Tenure Breakdown */}
      <div className="panel chart-panel" style={{ marginTop: 20 }}>
        <div className="chart-panel__header">
          <div>
            <h3 className="chart-panel__title">Institutional Experience & Retention</h3>
            <p className="chart-panel__sub">Service duration at this institution</p>
          </div>
          <span className="stat-pill-label">
            Average Tenure: <strong>{experienceStats.avg} years</strong>
          </span>
        </div>

        <div className="tenure-grid">
          <div className="tenure-card">
            <span className="tenure-badge">&lt; 2 yrs</span>
            <div className="tenure-count">{experienceStats.under2}</div>
            <span className="tenure-desc">Recent Joinees</span>
            <div className="tenure-bar-track">
              <div
                className="tenure-bar-fill"
                style={{
                  width: `${evalRecords.length > 0 ? (experienceStats.under2 / evalRecords.length) * 100 : 0}%`,
                }}
              />
            </div>
          </div>

          <div className="tenure-card">
            <span className="tenure-badge">2 – 5 yrs</span>
            <div className="tenure-count">{experienceStats.twoTo5}</div>
            <span className="tenure-desc">Established Faculty</span>
            <div className="tenure-bar-track">
              <div
                className="tenure-bar-fill"
                style={{
                  width: `${evalRecords.length > 0 ? (experienceStats.twoTo5 / evalRecords.length) * 100 : 0}%`,
                }}
              />
            </div>
          </div>

          <div className="tenure-card">
            <span className="tenure-badge">5 – 10 yrs</span>
            <div className="tenure-count">{experienceStats.fiveTo10}</div>
            <span className="tenure-desc">Senior Faculty</span>
            <div className="tenure-bar-track">
              <div
                className="tenure-bar-fill"
                style={{
                  width: `${evalRecords.length > 0 ? (experienceStats.fiveTo10 / evalRecords.length) * 100 : 0}%`,
                }}
              />
            </div>
          </div>

          <div className="tenure-card">
            <span className="tenure-badge">&gt; 10 yrs</span>
            <div className="tenure-count">{experienceStats.over10}</div>
            <span className="tenure-desc">Anchor Faculty</span>
            <div className="tenure-bar-track">
              <div
                className="tenure-bar-fill"
                style={{
                  width: `${evalRecords.length > 0 ? (experienceStats.over10 / evalRecords.length) * 100 : 0}%`,
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Comparative Department Matrix */}
      <div className="panel chart-panel" style={{ marginTop: 20 }}>
        <div className="chart-panel__header">
          <div>
            <h3 className="chart-panel__title">Department Comparative Summary</h3>
            <p className="chart-panel__sub">
              Comparison across academic departments ({departmentBreakdown.length} departments)
            </p>
          </div>
        </div>

        <div className="table-scroll">
          <table className="ledger">
            <thead>
              <tr>
                <th>Department</th>
                <th>Staff Strength</th>
                <th>Ph.D. Holders</th>
                <th>Pursuing Ph.D.</th>
                <th>Cadre (Prof / Assoc / Asst)</th>
                <th>Association</th>
                <th>Avg. Experience</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {departmentBreakdown.map((d) => (
                <tr key={d.name}>
                  <td className="name">
                    <div className="dept-cell">
                      <span className="dept-code-pill">{getDepartmentCode(d.name)}</span>
                      <span>{d.name}</span>
                    </div>
                  </td>
                  <td>
                    <div className="strength-cell">
                      <span><strong>{d.active}</strong> active</span>
                      {d.total > d.active && <span className="hint">({d.total} total)</span>}
                    </div>
                    <div className="table-mini-track">
                      <div
                        className="table-mini-fill"
                        style={{ width: `${d.total > 0 ? Math.round((d.active / d.total) * 100) : 0}%` }}
                      />
                    </div>
                  </td>
                  <td>
                    <span className="stamp stamp--brass">{d.phd} Ph.D. ({d.phdPct}%)</span>
                  </td>
                  <td>
                    <span className="stamp stamp--blue">{d.pursuing}</span>
                  </td>
                  <td className="mono">
                    <div>{d.prof}P / {d.assoc}Assoc / {d.asst}Asst</div>
                    {d.otherList.length > 0 && (
                      <div className="hint" style={{ fontSize: '12px', marginTop: 2 }}>
                        {d.otherList.map((o) => `${o.count} ${o.label}`).join(' · ')}
                      </div>
                    )}
                  </td>
                  <td>
                    <div className="assoc-badge-group">
                      <span className="stamp stamp--regular">{d.regular} Reg</span>
                      {d.contract > 0 && <span className="stamp stamp--contract">{d.contract} Cont</span>}
                    </div>
                  </td>
                  <td className="mono">{d.avgExp} yrs</td>
                  <td>
                    <button
                      type="button"
                      className="icon-btn action-link-btn"
                      onClick={() =>
                        onNavigateToRegister({
                          department: d.name,
                          status: activeOnly ? 'Y' : 'All',
                        })
                      }
                      title={`View ${d.name} in register`}
                    >
                      View in Register →
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
