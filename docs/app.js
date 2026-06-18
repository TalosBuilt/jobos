(function () {
  'use strict';

  let allJobs  = [];
  let filtered = [];

  const BAND_ORDER = {
    'Strong fit': 0, 'Plausible stretch': 1,
    'Income fallback': 2, 'Weak fit': 3, 'Credential blocker': 4,
  };

  // ── Helpers ───────────────────────────────────────────────────────────────

  function esc(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function enr(job) { return job.enrichment || {}; }

  function fmtSalary(job) {
    const { salary_min: min, salary_max: max, salary_period: p } = job;
    if (!min && !max) return null;
    const k = n => n >= 1000 ? '$' + Math.round(n / 1000) + 'k' : '$' + n;
    const sfx = p === 'year' ? '/yr' : p === 'hour' ? '/hr' : p ? '/' + p : '';
    if (min && max) return k(min) + '–' + k(max) + sfx;
    return min ? 'From ' + k(min) + sfx : 'Up to ' + k(max) + sfx;
  }

  function visaBadge(status) {
    if (status === 'cap_exempt') return '<span class="visa-badge visa-cap-exempt">🟢 Cap-Exempt</span>';
    if (status === 'sponsors')   return '<span class="visa-badge visa-sponsors">🔵 H1B Sponsor</span>';
    if (status === 'does_not_sponsor') return '<span class="visa-badge visa-no">✗ No Sponsor</span>';
    return '';
  }

  function arrangementBadge(arr) {
    const labels = { remote: 'Remote', hybrid: 'Hybrid', onsite: 'Onsite', not_specified: 'Location TBD' };
    return `<span class="arrangement-badge arr-${arr}">${labels[arr] || arr}</span>`;
  }

  function fitBadge(band) {
    if (!band) return '';
    const cls = {
      'Strong fit':        'fit-strong',
      'Plausible stretch': 'fit-stretch',
      'Income fallback':   'fit-fallback',
      'Weak fit':          'fit-weak',
      'Credential blocker':'fit-blocker',
    }[band] || 'fit-weak';
    return `<span class="fit-badge ${cls}">${esc(band)}</span>`;
  }

  function quickBadge() {
    return '<span class="quick-badge">⚡ Quick apply</span>';
  }

  function avgSalary(jobs) {
    const w = jobs.filter(j => j.salary_min);
    return w.length ? Math.round(w.reduce((s, j) => s + j.salary_min, 0) / w.length) : null;
  }

  // ── Sort ───────────────────────────────────────────────────────────────────

  function sortJobs(list) {
    return [...list].sort((a, b) => {
      const ba = BAND_ORDER[enr(a).fit_band] ?? 99;
      const bb = BAND_ORDER[enr(b).fit_band] ?? 99;
      if (ba !== bb) return ba - bb;
      const sa = enr(a).fit_score ?? 0, sb = enr(b).fit_score ?? 0;
      if (sa !== sb) return sb - sa;
      const ra = a.work_arrangement === 'remote' ? 0 : 1;
      const rb = b.work_arrangement === 'remote' ? 0 : 1;
      if (ra !== rb) return ra - rb;
      return (b.salary_min ? 1 : 0) - (a.salary_min ? 1 : 0);
    });
  }

  // ── Stats ──────────────────────────────────────────────────────────────────

  function renderStats(jobs) {
    document.getElementById('statTotal').textContent = jobs.length.toLocaleString();

    const actionable = jobs.filter(j => {
      const b = enr(j).fit_band;
      return b === 'Strong fit' || b === 'Plausible stretch';
    }).length;
    document.getElementById('statActionable').textContent = actionable;

    const qa = jobs.filter(j => enr(j).quick_apply_potential).length;
    document.getElementById('statQuickApply').textContent = qa;

    const h1b = jobs.filter(j => j.visa_status === 'sponsors' || j.visa_status === 'cap_exempt').length;
    document.getElementById('statVisa').textContent = h1b;
  }

  // ── Cards ──────────────────────────────────────────────────────────────────

  function renderCard(job) {
    const en     = enr(job);
    const salary = fmtSalary(job);
    const types  = (job.job_type || []).slice(0, 2);
    const why    = (en.why_fit || []).slice(0, 2);

    return `
      <article class="job-card" data-id="${esc(job.id)}">
        <div class="card-fit-row">
          ${en.fit_score != null ? `<span class="fit-score-num">${en.fit_score}</span>` : ''}
          ${fitBadge(en.fit_band)}
          ${en.quick_apply_potential ? quickBadge() : ''}
        </div>
        <div class="card-header">
          <div class="card-title">${esc(job.title || 'Untitled')}</div>
          ${visaBadge(job.visa_status)}
        </div>
        <div class="card-company">
          <span class="company-name">${esc(job.company || 'Unknown')}</span>
          ${job.company_rating ? `<span class="company-rating">⭐ ${job.company_rating}</span>` : ''}
        </div>
        <div class="card-location">
          <span>${esc(job.location || '')}</span>
          ${arrangementBadge(job.work_arrangement || 'not_specified')}
        </div>
        ${salary
          ? `<div class="card-salary">${salary}</div>`
          : `<div class="card-salary no-data">Salary not listed</div>`
        }
        ${types.length ? `
          <div class="card-tags">
            ${types.map(t => `<span class="tag">${esc(t)}</span>`).join('')}
          </div>` : ''
        }
        ${why.length ? `
          <div class="card-why">
            ${why.map(w => `<span class="why-chip">${esc(w)}</span>`).join('')}
          </div>` : ''
        }
        ${(en.risk_flags || []).length ? `
          <div class="card-risks">
            ${(en.risk_flags || []).slice(0, 1).map(r => `<span class="risk-chip">${esc(r)}</span>`).join('')}
          </div>` : ''
        }
        <div class="card-footer">
          <a class="btn-view" href="${esc(job.url)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">
            View on Indeed →
          </a>
        </div>
      </article>
    `;
  }

  function renderGrid(jobs) {
    const grid = document.getElementById('jobsGrid');
    document.getElementById('resultCount').textContent =
      jobs.length + ' of ' + allJobs.length + ' jobs';

    if (!jobs.length) {
      grid.innerHTML = '<div class="no-results">No jobs match your filters.</div>';
      return;
    }
    grid.innerHTML = jobs.map(renderCard).join('');
    grid.querySelectorAll('.job-card').forEach(card => {
      card.addEventListener('click', () => openDrawer(card.dataset.id));
    });
  }

  // ── Drawer ─────────────────────────────────────────────────────────────────

  function openDrawer(id) {
    const job = allJobs.find(j => j.id === id);
    if (!job) return;

    const en     = enr(job);
    const salary = fmtSalary(job);

    document.getElementById('drawerContent').innerHTML = `
      <div class="drawer-job-title">${esc(job.title || 'Untitled')}</div>

      <div class="drawer-meta">
        <span>${esc(job.company || '')}</span>
        ${job.company_rating ? `<span>⭐ ${job.company_rating}</span>` : ''}
        <span>${esc(job.location || '')}</span>
        ${arrangementBadge(job.work_arrangement || 'not_specified')}
        ${visaBadge(job.visa_status)}
        ${salary ? `<span style="color:var(--green);font-weight:600">${salary}</span>` : ''}
      </div>

      ${en.fit_band ? `
        <div class="drawer-enrichment">
          <div class="drawer-fit-row">
            ${en.fit_score != null ? `<span class="fit-score-num fit-score-lg">${en.fit_score}</span>` : ''}
            ${fitBadge(en.fit_band)}
            ${en.quick_apply_potential ? quickBadge() : ''}
          </div>
          ${en.application_angle ? `
            <div class="application-angle">
              <span class="angle-label">Application angle:</span>
              ${esc(en.application_angle)}
            </div>` : ''
          }
        </div>` : ''
      }

      ${(en.why_fit || []).length ? `
        <div class="drawer-section">
          <h3>Why it fits</h3>
          <div class="card-why">
            ${(en.why_fit || []).map(w => `<span class="why-chip">${esc(w)}</span>`).join('')}
          </div>
        </div>` : ''
      }

      ${(en.risk_flags || []).length ? `
        <div class="drawer-section">
          <h3>Risk flags</h3>
          <div class="card-risks">
            ${(en.risk_flags || []).map(r => `<span class="risk-chip">${esc(r)}</span>`).join('')}
          </div>
        </div>` : ''
      }

      ${(en.missing_requirements || []).length ? `
        <div class="drawer-section">
          <h3>Possible gaps</h3>
          <div class="card-risks">
            ${(en.missing_requirements || []).map(m => `<span class="gap-chip">${esc(m)}</span>`).join('')}
          </div>
        </div>` : ''
      }

      ${(job.job_type || []).length ? `
        <div class="drawer-section">
          <h3>Job type</h3>
          <div class="card-tags">
            ${job.job_type.map(t => `<span class="tag">${esc(t)}</span>`).join('')}
          </div>
        </div>` : ''
      }

      ${(job.benefits || []).length ? `
        <div class="drawer-section">
          <h3>Benefits</h3>
          <div class="card-benefits">
            ${job.benefits.map(b => `<span class="benefit-chip">${esc(b)}</span>`).join('')}
          </div>
        </div>` : ''
      }

      ${(job.visa_signals || []).length ? `
        <div class="drawer-section">
          <h3>Visa signals</h3>
          <div class="card-benefits">
            ${job.visa_signals.map(s => `<span class="benefit-chip">${esc(s)}</span>`).join('')}
          </div>
        </div>` : ''
      }

      ${job.description ? `
        <div class="drawer-section">
          <h3>Description</h3>
          <div class="drawer-description">${esc(job.description)}</div>
        </div>` : ''
      }

      <a class="drawer-link" href="${esc(job.url)}" target="_blank" rel="noopener">
        Apply on Indeed →
      </a>
    `;

    document.getElementById('drawer').classList.add('open');
    document.getElementById('drawerOverlay').classList.add('open');
  }

  function closeDrawer() {
    document.getElementById('drawer').classList.remove('open');
    document.getElementById('drawerOverlay').classList.remove('open');
  }

  // ── Filtering ──────────────────────────────────────────────────────────────

  function applyFilters() {
    const search       = document.getElementById('filterSearch').value.toLowerCase();
    const band         = document.getElementById('filterBand').value;
    const category     = document.getElementById('filterCategory').value;
    const arrangement  = document.getElementById('filterArrangement').value;
    const visa         = document.getElementById('filterVisa').value;
    const minSalary    = parseInt(document.getElementById('filterSalary').value, 10) * 1000;
    const minScore     = parseInt(document.getElementById('filterScore').value, 10);
    const quickOnly    = document.getElementById('filterQuickApply').checked;
    const hideBlockers = document.getElementById('filterHideBlockers').checked;

    filtered = allJobs.filter(job => {
      const en = enr(job);

      if (search) {
        const hay = ((job.title || '') + ' ' + (job.company || '')).toLowerCase();
        if (!hay.includes(search)) return false;
      }
      if (band && en.fit_band !== band) return false;
      if (category && en.search_category !== category) return false;
      if (arrangement && job.work_arrangement !== arrangement) return false;
      if (visa === 'h1b_friendly') {
        if (job.visa_status !== 'sponsors' && job.visa_status !== 'cap_exempt') return false;
      } else if (visa && job.visa_status !== visa) return false;
      if (minSalary > 0 && (!job.salary_min || job.salary_min < minSalary)) return false;
      if (minScore > 0 && (en.fit_score ?? 0) < minScore) return false;
      if (quickOnly && !en.quick_apply_potential) return false;
      if (hideBlockers && en.credential_blocker) return false;
      return true;
    });

    filtered = sortJobs(filtered);
    renderGrid(filtered);
  }

  // ── Init ───────────────────────────────────────────────────────────────────

  async function init() {
    try {
      const res = await fetch('./data.json');
      if (!res.ok) throw new Error('data.json not found — run node export.js first');
      const data = await res.json();

      allJobs  = sortJobs(data.jobs || []);
      filtered = allJobs;

      const ts = data.enriched_at || data.exported_at;
      if (ts) {
        document.getElementById('updatedAt').textContent =
          'Last updated: ' + new Date(ts).toLocaleString();
      }

      renderStats(allJobs);

      // Set slider maxima from data
      const maxSal = Math.max(0, ...allJobs.map(j => j.salary_max || 0));
      document.getElementById('filterSalary').max = Math.ceil(maxSal / 1000 / 50) * 50 || 300;

      applyFilters();

    } catch (err) {
      document.getElementById('jobsGrid').innerHTML =
        `<div class="no-results">Could not load data — run <code>node export.js</code> then <code>npm run analyze</code>.</div>`;
      console.error(err);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    init();

    document.getElementById('filterSearch').addEventListener('input', applyFilters);
    document.getElementById('filterBand').addEventListener('change', applyFilters);
    document.getElementById('filterCategory').addEventListener('change', applyFilters);
    document.getElementById('filterArrangement').addEventListener('change', applyFilters);
    document.getElementById('filterVisa').addEventListener('change', applyFilters);
    document.getElementById('filterQuickApply').addEventListener('change', applyFilters);
    document.getElementById('filterHideBlockers').addEventListener('change', applyFilters);

    document.getElementById('filterSalary').addEventListener('input', function () {
      document.getElementById('salaryDisplay').textContent = this.value;
      applyFilters();
    });
    document.getElementById('filterScore').addEventListener('input', function () {
      document.getElementById('scoreDisplay').textContent = this.value;
      applyFilters();
    });

    document.getElementById('clearFilters').addEventListener('click', () => {
      document.getElementById('filterSearch').value        = '';
      document.getElementById('filterBand').value          = '';
      document.getElementById('filterCategory').value      = '';
      document.getElementById('filterArrangement').value   = '';
      document.getElementById('filterVisa').value          = '';
      document.getElementById('filterSalary').value        = '0';
      document.getElementById('filterScore').value         = '0';
      document.getElementById('filterQuickApply').checked  = false;
      document.getElementById('filterHideBlockers').checked = true;
      document.getElementById('salaryDisplay').textContent = '0';
      document.getElementById('scoreDisplay').textContent  = '0';
      filtered = sortJobs(allJobs);
      renderGrid(filtered);
    });

    document.getElementById('drawerClose').addEventListener('click', closeDrawer);
    document.getElementById('drawerOverlay').addEventListener('click', closeDrawer);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDrawer(); });
  });
})();
