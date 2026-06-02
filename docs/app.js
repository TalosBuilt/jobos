(function () {
  'use strict';

  let allJobs = [];
  let filtered = [];

  // ── Helpers ──────────────────────────────────────────────────────────────

  function fmtSalary(job) {
    const { salary_min: min, salary_max: max, salary_period: period } = job;
    if (!min && !max) return null;
    const k = n => n >= 1000 ? '$' + Math.round(n / 1000) + 'k' : '$' + n;
    const suffix = period === 'year' ? '/yr' : period === 'hour' ? '/hr' : period ? '/' + period : '';
    if (min && max) return k(min) + '–' + k(max) + suffix;
    if (min) return 'From ' + k(min) + suffix;
    return 'Up to ' + k(max) + suffix;
  }

  function visaBadge(status) {
    if (status === 'cap_exempt') return '<span class="visa-badge visa-cap-exempt">🟢 Cap-Exempt</span>';
    if (status === 'sponsors') return '<span class="visa-badge visa-sponsors">🔵 Sponsors H1B</span>';
    if (status === 'does_not_sponsor') return '<span class="visa-badge visa-no">✗ Won\'t Sponsor</span>';
    return '<span class="visa-badge visa-unknown">? Visa Unknown</span>';
  }

  function arrangementBadge(arr) {
    const labels = { remote: 'Remote', hybrid: 'Hybrid', onsite: 'Onsite', not_specified: 'Location TBD' };
    return `<span class="arrangement-badge arr-${arr}">${labels[arr] || arr}</span>`;
  }

  function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function avgSalary(jobs) {
    const withSalary = jobs.filter(j => j.salary_min);
    if (!withSalary.length) return null;
    return Math.round(withSalary.reduce((s, j) => s + j.salary_min, 0) / withSalary.length);
  }

  // ── Stats ─────────────────────────────────────────────────────────────────

  function renderStats(jobs) {
    document.getElementById('statTotal').textContent = jobs.length.toLocaleString();

    const avg = avgSalary(jobs);
    document.getElementById('statAvgSalary').textContent = avg
      ? '$' + Math.round(avg / 1000) + 'k/yr'
      : '—';

    const remote = jobs.filter(j => j.work_arrangement === 'remote').length;
    const hybrid = jobs.filter(j => j.work_arrangement === 'hybrid').length;
    document.getElementById('statRemote').textContent = remote + ' / ' + hybrid;

    const h1bFriendly = jobs.filter(j => j.visa_status === 'sponsors' || j.visa_status === 'cap_exempt').length;
    document.getElementById('statVisa').textContent = h1bFriendly || '0';
  }

  // ── Cards ─────────────────────────────────────────────────────────────────

  function renderCard(job) {
    const salary = fmtSalary(job);
    const benefits = (job.benefits || []).slice(0, 3);
    const types = (job.job_type || []).slice(0, 2);

    return `
      <article class="job-card" data-id="${escapeHtml(job.id)}">
        <div class="card-header">
          <div class="card-title">${escapeHtml(job.title || 'Untitled')}</div>
          ${visaBadge(job.visa_status)}
        </div>
        <div class="card-company">
          <span class="company-name">${escapeHtml(job.company || 'Unknown')}</span>
          ${job.company_rating ? `<span class="company-rating">⭐ ${job.company_rating}</span>` : ''}
        </div>
        <div class="card-location">
          <span>${escapeHtml(job.location || '')}</span>
          ${arrangementBadge(job.work_arrangement || 'not_specified')}
        </div>
        ${salary
          ? `<div class="card-salary">${salary}</div>`
          : `<div class="card-salary no-data">Salary not listed</div>`
        }
        ${types.length ? `
          <div class="card-tags">
            ${types.map(t => `<span class="tag">${escapeHtml(t)}</span>`).join('')}
          </div>` : ''
        }
        ${benefits.length ? `
          <div class="card-benefits">
            ${benefits.map(b => `<span class="benefit-chip">${escapeHtml(b)}</span>`).join('')}
          </div>` : ''
        }
        <div class="card-footer">
          <a class="btn-view" href="${escapeHtml(job.url)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">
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

  // ── Drawer ────────────────────────────────────────────────────────────────

  function openDrawer(id) {
    const job = allJobs.find(j => j.id === id);
    if (!job) return;

    const salary = fmtSalary(job);
    const content = document.getElementById('drawerContent');
    content.innerHTML = `
      <div class="drawer-job-title">${escapeHtml(job.title || 'Untitled')}</div>
      <div class="drawer-meta">
        <span>${escapeHtml(job.company || '')}</span>
        ${job.company_rating ? `<span>⭐ ${job.company_rating}</span>` : ''}
        <span>${escapeHtml(job.location || '')}</span>
        ${arrangementBadge(job.work_arrangement || 'not_specified')}
        ${visaBadge(job.visa_status)}
        ${salary ? `<span style="color:var(--green);font-weight:600">${salary}</span>` : ''}
      </div>

      ${(job.job_type || []).length ? `
        <div class="drawer-section">
          <h3>Job type</h3>
          <div class="card-tags">
            ${job.job_type.map(t => `<span class="tag">${escapeHtml(t)}</span>`).join('')}
          </div>
        </div>` : ''
      }

      ${(job.benefits || []).length ? `
        <div class="drawer-section">
          <h3>Benefits</h3>
          <div class="card-benefits">
            ${job.benefits.map(b => `<span class="benefit-chip">${escapeHtml(b)}</span>`).join('')}
          </div>
        </div>` : ''
      }

      ${(job.visa_signals || []).length ? `
        <div class="drawer-section">
          <h3>Visa signals found</h3>
          <div class="card-benefits">
            ${job.visa_signals.map(s => `<span class="benefit-chip">${escapeHtml(s)}</span>`).join('')}
          </div>
        </div>` : ''
      }

      ${job.description ? `
        <div class="drawer-section">
          <h3>Description</h3>
          <div class="drawer-description">${escapeHtml(job.description)}</div>
        </div>` : ''
      }

      <a class="drawer-link" href="${escapeHtml(job.url)}" target="_blank" rel="noopener">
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

  // ── Filtering ─────────────────────────────────────────────────────────────

  function applyFilters() {
    const search = document.getElementById('filterSearch').value.toLowerCase();
    const arrangement = document.getElementById('filterArrangement').value;
    const visa = document.getElementById('filterVisa').value;
    const minSalary = parseInt(document.getElementById('filterSalary').value, 10) * 1000;

    filtered = allJobs.filter(job => {
      if (search) {
        const hay = ((job.title || '') + ' ' + (job.company || '')).toLowerCase();
        if (!hay.includes(search)) return false;
      }
      if (arrangement && job.work_arrangement !== arrangement) return false;
      if (visa === 'h1b_friendly') {
        if (job.visa_status !== 'sponsors' && job.visa_status !== 'cap_exempt') return false;
      } else if (visa && job.visa_status !== visa) return false;
      if (minSalary > 0 && (!job.salary_min || job.salary_min < minSalary)) return false;
      return true;
    });

    renderGrid(filtered);
  }

  // ── Init ──────────────────────────────────────────────────────────────────

  async function init() {
    try {
      const res = await fetch('./data.json');
      if (!res.ok) throw new Error('data.json not found');
      const data = await res.json();

      allJobs = data.jobs || [];
      filtered = allJobs;

      if (data.exported_at) {
        document.getElementById('updatedAt').textContent =
          'Last updated: ' + new Date(data.exported_at).toLocaleString();
      }

      renderStats(allJobs);
      renderGrid(filtered);

      // Set salary slider max based on data
      const maxSal = Math.max(0, ...allJobs.map(j => j.salary_max || 0));
      const sliderMax = Math.ceil(maxSal / 1000 / 50) * 50 || 300;
      document.getElementById('filterSalary').max = sliderMax;

    } catch (err) {
      document.getElementById('jobsGrid').innerHTML =
        `<div class="no-results">Could not load data.json — run <code>node export.js</code> first.</div>`;
      console.error(err);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    init();

    document.getElementById('filterSearch').addEventListener('input', applyFilters);
    document.getElementById('filterArrangement').addEventListener('change', applyFilters);
    document.getElementById('filterVisa').addEventListener('change', applyFilters);
    document.getElementById('filterSalary').addEventListener('input', function () {
      document.getElementById('salaryDisplay').textContent = this.value;
      applyFilters();
    });

    document.getElementById('clearFilters').addEventListener('click', () => {
      document.getElementById('filterSearch').value = '';
      document.getElementById('filterArrangement').value = '';
      document.getElementById('filterVisa').value = '';
      document.getElementById('filterSalary').value = '0';
      document.getElementById('salaryDisplay').textContent = '0';
      filtered = allJobs;
      renderGrid(filtered);
    });

    document.getElementById('drawerClose').addEventListener('click', closeDrawer);
    document.getElementById('drawerOverlay').addEventListener('click', closeDrawer);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDrawer(); });
  });
})();
