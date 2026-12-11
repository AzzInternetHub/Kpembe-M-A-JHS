/**
 * ============================================================================
 * KPEMBE M/A JHS FRONTEND ENGINE & PWA CONTROLLER
 * ============================================================================
 * - Multiple images support (comma-separated)
 * - News always sorted newest first
 * - Fast loading with cache + parallel requests
 * - Official Ghanaian Terminal Report Card layout
 * - Mobile-friendly PDF download (full table visible on A4)
 */

const API_URL = 'https://script.google.com/macros/s/AKfycbyt1DpRBeydHqc1pjXTTqEvTi-Hryzl7ijp1k9P1aSEWdWbP-LmBc2QeXrMjOki7el0rQ/exec';
const API_TIMEOUT = 12000;
const CACHE_VERSION = 'v5';

const CORE_SUBJECT_KEYS = [
  'english', 'english language', 'eng',
  'science', 'integrated science', 'sci',
  'mathematics', 'maths', 'math',
  'social studies', 'social', 'soc'
];

function isCoreSubjectTitle(title) {
  const t = String(title || '').trim().toLowerCase();
  return CORE_SUBJECT_KEYS.some(c => t.indexOf(c) !== -1 || c.indexOf(t) !== -1);
}

document.addEventListener('DOMContentLoaded', () => {
  initThemeToggle();
  initTabs();
  initPWAInstallPrompt();
  initImageLightbox();
  initResultSearch();
  initComplaintForm();
  initSMSSignup();
  initPDFDownload();

  // Parallel loading for speed
  Promise.allSettled([
    loadStaffData(),
    loadNewsData()
  ]);
});

/* ====================== RESULT SEARCH ====================== */
function initResultSearch() {
  const resultForm = document.getElementById('resultForm');
  if (!resultForm) return;

  resultForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = document.getElementById('searchSubmitBtn');
    if (submitBtn && submitBtn.disabled) return;

    const payload = {
      action: 'checkResult',
      name: document.getElementById('resName').value.trim(),
      dob: document.getElementById('resDob').value,
      className: document.getElementById('resClass').value,
      serial: document.getElementById('resSerial').value.trim()
    };

    if (!payload.name || !payload.dob || !payload.className || !payload.serial) {
      alert('Please complete all result search fields.');
      return;
    }

    setLoadingState(submitBtn, true, 'Searching...');
    try {
      const response = await postData(payload, { cacheMode: 'no-store' });
      if (response.status === 'success') {
        displayResults(response.result);
      } else {
        alert(response.message || 'No matching result record found.');
      }
    } catch (err) {
      console.error('Result Search Error:', err);
      alert('Unable to retrieve the result right now. Please try again.');
    } finally {
      setLoadingState(submitBtn, false);
    }
  });
}

/* ====================== COMPLAINT ====================== */
function initComplaintForm() {
  const forms = document.querySelectorAll('#complaintForm');
  if (!forms.length) return;

  forms.forEach(form => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = form.querySelector('#complaintSubmitBtn') || form.querySelector('button[type="submit"]');
      if (submitBtn && submitBtn.disabled) return;

      const messageField = form.querySelector('#complaintMsg');
      const message = messageField ? messageField.value.trim() : '';
      if (!message) {
        alert('Please write your feedback before submitting.');
        return;
      }

      setLoadingState(submitBtn, true, 'Submitting...');
      try {
        const res = await postData({ action: 'submitComplaint', message }, { cacheMode: 'no-store' });
        if (res.status === 'success') {
          alert('Thank you. Your feedback has been submitted anonymously.');
          form.reset();
        } else {
          alert(res.message || 'Unable to submit feedback. Please try again.');
        }
      } catch (error) {
        console.error(error);
        alert('Unable to submit your feedback right now. Please try again.');
      } finally {
        setLoadingState(submitBtn, false);
      }
    });
  });
}

/* ====================== SMS SIGNUP ====================== */
function initSMSSignup() {
  const form = document.getElementById('smsSignupForm');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const button = document.getElementById('smsSignupBtn');
    if (button && button.disabled) return;

    const payload = {
      action: 'signupSMS',
      name: document.getElementById('smsSignupName').value.trim(),
      role: document.getElementById('smsSignupRole').value,
      phone: document.getElementById('smsSignupPhone').value.trim()
    };

    if (!payload.name || !payload.role || !payload.phone) {
      alert('Please complete all SMS signup fields.');
      return;
    }

    setLoadingState(button, true, 'Signing you up...');
    try {
      const result = await postData(payload, { cacheMode: 'no-store' });
      if (result.status === 'success') {
        alert(result.message || 'You have successfully signed up for SMS updates.');
        form.reset();
      } else {
        alert(result.message || 'Unable to complete SMS signup.');
      }
    } catch (error) {
      console.error(error);
      alert('Unable to complete SMS signup right now. Please try again.');
    } finally {
      setLoadingState(button, false);
    }
  });
}

/* ====================== PDF DOWNLOAD (MOBILE-FRIENDLY + FIXED) ====================== */
function initPDFDownload() {
  const pdfBtn = document.getElementById('downloadPdfBtn');
  if (!pdfBtn) return;

  pdfBtn.addEventListener('click', async () => {
    const element = document.getElementById('reportContainer') || document.getElementById('pdfContent');

    if (!element || element.style.display === 'none') {
      alert('Please check a result first before downloading.');
      return;
    }

    const originalText = pdfBtn.innerHTML;
    pdfBtn.innerHTML = '<span class="spinner"></span> Generating PDF...';
    pdfBtn.disabled = true;

    let clone = null;
    let timeoutId = null;

    try {
      // Clean any previous failed clone
      const existingClone = document.getElementById('temp-pdf-clone');
      if (existingClone) existingClone.remove();

      // Detect mobile / iOS for safer settings
      const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || window.innerWidth < 768;
      const scale = isMobile ? 1.5 : 2;
      const pdfWidth = 794; // ~A4 width at 96dpi

      // Create clean clone
      clone = element.cloneNode(true);
      clone.id = 'temp-pdf-clone';

      // Hide non-print elements
      clone.querySelectorAll('.no-print, #downloadPdfBtn, .btn').forEach(el => {
        el.style.display = 'none';
      });

      // Force clean printable styles
      clone.style.cssText = `
        display: block !important;
        position: fixed !important;
        top: 0 !important;
        left: -9999px !important;
        z-index: -9999 !important;
        pointer-events: none !important;
        width: ${pdfWidth}px !important;
        max-width: ${pdfWidth}px !important;
        min-height: 1123px !important;
        padding: 20px !important;
        margin: 0 !important;
        background: #ffffff !important;
        color: #000000 !important;
        box-sizing: border-box !important;
        border: none !important;
        border-radius: 0 !important;
        box-shadow: none !important;
        font-size: 11px !important;
        line-height: 1.35 !important;
        overflow: visible !important;
      `;

      // Table optimization
      const table = clone.querySelector('#resultsTable');
      if (table) {
        table.style.cssText = `
          width: 100% !important;
          min-width: 0 !important;
          margin: 0 auto !important;
          font-size: 10px !important;
          border-collapse: collapse !important;
          table-layout: fixed !important;
        `;

        table.querySelectorAll('th, td').forEach(cell => {
          if (cell.parentElement.classList.contains('subject-group-row')) {
            cell.style.padding = '5px 6px';
            cell.style.fontSize = '10px';
            cell.style.textAlign = 'left';
            cell.style.verticalAlign = 'middle';
            cell.style.fontWeight = '700';
          } else {
            cell.style.padding = '4px 5px';
            cell.style.fontSize = '10px';
            cell.style.verticalAlign = 'middle';
            cell.style.textAlign = (cell.cellIndex === 0) ? 'left' : 'center';
            cell.style.whiteSpace = 'normal';
            cell.style.wordBreak = 'break-word';
          }
        });
      }

      // Compact header
      const header = clone.querySelector('.results-header');
      if (header) {
        header.style.marginBottom = '8px';
        header.querySelectorAll('h2').forEach(el => {
          el.style.fontSize = '16px';
          el.style.margin = '0 0 3px';
        });
        header.querySelectorAll('p').forEach(el => {
          el.style.fontSize = '10px';
          el.style.margin = '1px 0';
        });
        header.querySelectorAll('.report-title').forEach(el => {
          el.style.fontSize = '13px';
          el.style.margin = '5px 0 0';
        });
      }

      // Force everything visible
      clone.querySelectorAll('*').forEach(el => {
        if (!el.classList.contains('no-print') && el.id !== 'downloadPdfBtn') {
          el.style.visibility = 'visible';
          el.style.opacity = '1';
          el.style.overflow = 'visible';
        }
      });

      document.body.appendChild(clone);

      // Force browser to calculate layout
      clone.offsetHeight;

      const opt = {
        margin:       [8, 8, 8, 8],
        filename:     `Kpembe_JHS_Result_${Date.now()}.pdf`,
        image:        { type: 'jpeg', quality: 0.95 },
        html2canvas:  {
          scale: scale,
          useCORS: true,
          allowTaint: true,
          logging: false,
          letterRendering: true,
          backgroundColor: '#ffffff',
          scrollX: 0,
          scrollY: 0,
          windowWidth: pdfWidth,
          width: pdfWidth,
          foreignObjectRendering: false
        },
        jsPDF:        {
          unit: 'mm',
          format: 'a4',
          orientation: 'portrait',
          compress: true
        },
        pagebreak:    {
          mode: ['css', 'legacy'],
          avoid: ['.results-header', 'tr', '#summaryDetails', '.report-signature', '.key-to-grades', '.report-summary-box']
        }
      };

      // Timeout so button never stays stuck forever (especially on iOS)
      const pdfPromise = html2pdf().set(opt).from(clone).save();
      const timeoutPromise = new Promise((_, reject) => {
        timeoutId = setTimeout(() => {
          reject(new Error('PDF generation timed out. Please try again or use screenshot.'));
        }, isMobile ? 25000 : 18000);
      });

      await Promise.race([pdfPromise, timeoutPromise]);

    } catch (err) {
      console.error('PDF Generation Error:', err);
      alert('Could not generate PDF on this device.\n\nPlease try again, or take a screenshot of the results.');
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
      if (clone && clone.parentNode) {
        clone.parentNode.removeChild(clone);
      }
      pdfBtn.innerHTML = originalText;
      pdfBtn.disabled = false;
    }
  });
}

/* ====================== THEME ====================== */
function initThemeToggle() {
  const btn = document.getElementById('themeToggleBtn');
  if (!btn) return;
  const icon = btn.querySelector('.theme-icon');
  const current = localStorage.getItem('theme') || 'light';
  document.documentElement.setAttribute('data-theme', current);
  if (icon) icon.textContent = current === 'dark' ? '☀️' : '🌙';

  btn.addEventListener('click', () => {
    const theme = document.documentElement.getAttribute('data-theme');
    if (theme === 'dark') {
      document.documentElement.setAttribute('data-theme', 'light');
      localStorage.setItem('theme', 'light');
      if (icon) icon.textContent = '🌙';
    } else {
      document.documentElement.setAttribute('data-theme', 'dark');
      localStorage.setItem('theme', 'dark');
      if (icon) icon.textContent = '☀️';
    }
  });
}

/* ====================== TABS ====================== */
function initTabs() {
  const switchTab = (targetId) => {
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.nav-tab, .mobile-tab-btn').forEach(b => b.classList.remove('active'));
    const active = document.getElementById(targetId);
    if (active) {
      active.classList.add('active');
      document.querySelectorAll(`[data-target="${targetId}"]`).forEach(b => b.classList.add('active'));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-target]');
    if (btn) switchTab(btn.getAttribute('data-target'));
  });
}

/* ====================== PWA ====================== */
function initPWAInstallPrompt() {
  let deferredPrompt;
  const banner = document.getElementById('pwaBanner');
  const installBtn = document.getElementById('pwaInstallBtn');
  const closeBtn = document.getElementById('pwaCloseBtn');
  const instruction = document.getElementById('pwaInstruction');

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
  if (isIOS && banner) {
    banner.style.display = 'flex';
    if (instruction) instruction.textContent = 'Tap Share button (iOS) and select "Add to Home Screen"';
    if (installBtn) installBtn.style.display = 'none';
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (banner) banner.style.display = 'flex';
  });

  if (installBtn) {
    installBtn.addEventListener('click', async () => {
      if (!deferredPrompt) return;
      try {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted' && banner) banner.style.display = 'none';
      } catch (err) { console.error(err); }
      deferredPrompt = null;
    });
  }

  if (closeBtn) {
    closeBtn.addEventListener('click', () => { if (banner) banner.style.display = 'none'; });
  }
}

/* ====================== DISPLAY RESULTS ====================== */
function displayResults(data) {
  const container = document.getElementById('reportContainer');
  const detailsDiv = document.getElementById('studentDetails');
  const tbody = document.querySelector('#resultsTable tbody');
  const summaryDiv = document.getElementById('summaryDetails');
  if (!container || !detailsDiv || !tbody || !summaryDiv) return;

  const isMock = (data.className || '').toLowerCase().includes('mock');
  const scoreLabel = isMock ? 'AGGREGATE' : 'TOTAL SCORE';
  const scoreValue = data.average || data.totalScore || '';

  container.style.background = '#ffffff';
  container.style.color = '#0f172a';
  container.style.borderRadius = '12px';

  detailsDiv.innerHTML = `
    <div class="student-meta-grid">
      <div class="meta-col">
        <div class="meta-row"><span class="meta-label">NAME</span><span class="meta-val">: ${escapeHTML(data.name)}</span></div>
        <div class="meta-row"><span class="meta-label">ADMISSION NO.</span><span class="meta-val">: ${escapeHTML(data.serial)}</span></div>
        <div class="meta-row"><span class="meta-label">DATE OF BIRTH</span><span class="meta-val">: ${escapeHTML(data.dob)}</span></div>
      </div>
      <div class="meta-col">
        <div class="meta-row"><span class="meta-label">CLASS</span><span class="meta-val">: ${escapeHTML(data.className)}</span></div>
        <div class="meta-row"><span class="meta-label">ACADEMIC YEAR</span><span class="meta-val">: ${escapeHTML(data.year || '2025/2026')}</span></div>
        <div class="meta-row"><span class="meta-label">${scoreLabel}</span><span class="meta-val">: ${escapeHTML(scoreValue)}${isMock ? '' : ' / 900'}</span></div>
      </div>
      <div class="meta-col">
        <div class="meta-row"><span class="meta-label">POSITION</span><span class="meta-val">: <strong>${escapeHTML(data.position)}</strong></span></div>
      </div>
    </div>`;

  const subjects = Array.isArray(data.subjects) ? data.subjects : [];
  if (subjects.length > 0) {
    const coreSubjects = subjects.filter(s => isCoreSubjectTitle(s.title));
    const electiveSubjects = subjects.filter(s => !isCoreSubjectTitle(s.title));

    const renderSubjectRow = (sub) => `
      <tr>
        <td style="text-align:left;vertical-align:middle;font-weight:500;">${escapeHTML(sub.title)}</td>
        <td style="text-align:center;vertical-align:middle;">${escapeHTML(sub.ca === '' || sub.ca == null ? '-' : sub.ca)}</td>
        <td style="text-align:center;vertical-align:middle;">${escapeHTML(sub.exam)}</td>
        <td style="text-align:center;vertical-align:middle;font-weight:700;">${escapeHTML(sub.total)}</td>
        <td style="text-align:center;vertical-align:middle;font-weight:700;">${escapeHTML(sub.grade)}</td>
        <td style="text-align:center;vertical-align:middle;">${escapeHTML(sub.remark || '')}</td>
      </tr>`;

    let rowsHTML = '';
    if (coreSubjects.length > 0) {
      rowsHTML += `<tr class="subject-group-row"><td colspan="6">CORE</td></tr>`;
      rowsHTML += coreSubjects.map(renderSubjectRow).join('');
    }
    if (electiveSubjects.length > 0) {
      rowsHTML += `<tr class="subject-group-row"><td colspan="6">ELECTIVE</td></tr>`;
      rowsHTML += electiveSubjects.map(renderSubjectRow).join('');
    }
    tbody.innerHTML = rowsHTML;
  } else {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;vertical-align:middle;">No subject results found.</td></tr>`;
  }

  summaryDiv.innerHTML = `
    <div class="report-summary-box">
      <div class="summary-line">
        <span class="summary-label">${isMock ? 'AGGREGATE (4 CORE + 2 ELECTIVE)' : 'OVERALL TOTAL SCORE'}</span>
        <span class="summary-val">: <strong>${escapeHTML(scoreValue)}</strong></span>
      </div>
      <div class="summary-line">
        <span class="summary-label">CLASS RANK POSITION</span>
        <span class="summary-val">: <strong>${escapeHTML(data.position)}</strong></span>
      </div>
    </div>`;

  container.style.display = 'block';
  container.scrollIntoView({ behavior: 'smooth' });
}

function escapeHTML(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/* ====================== LIGHTBOX ====================== */
function initImageLightbox() {
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightboxImg');
  if (!lightbox || !lightboxImg) return;

  document.body.addEventListener('click', (e) => {
    const target = e.target.closest('.zoomable') || (e.target.tagName === 'IMG' && e.target.closest('.img-preview-container'));
    if (!target) return;
    if (target.tagName === 'IMG') lightboxImg.src = target.src;
    else {
      const nested = target.querySelector('img');
      if (nested) lightboxImg.src = nested.src;
    }
    lightbox.style.display = 'flex';
  });

  lightbox.addEventListener('click', () => { lightbox.style.display = 'none'; });
}

/* ====================== STAFF ====================== */
async function loadStaffData() {
  const grid = document.getElementById('staffGrid');
  if (!grid) return;

  loadCachedData('kpembe_staff', renderStaff);

  try {
    const res = await postData({ action: 'getStaff' }, { cacheMode: 'no-store' });
    if (res.status === 'success') {
      const fresh = Array.isArray(res.data) ? res.data : [];
      saveCachedData('kpembe_staff', fresh);
      renderStaff(fresh);
    }
  } catch (err) { console.error('Staff Loading Error:', err); }
}

function renderStaff(data) {
  const grid = document.getElementById('staffGrid');
  if (!grid) return;

  if (!Array.isArray(data) || data.length === 0) {
    grid.innerHTML = `<div class="card" style="text-align:center;"><h3>Staff Information</h3><p style="margin-top:0.5rem;color:var(--muted-text);">Staff information will appear here.</p></div>`;
    return;
  }

  grid.innerHTML = data.map(stf => `
    <div class="card" style="text-align:center;">
      <div class="img-preview-container" style="display:inline-block;position:relative;cursor:pointer;" title="Click to view full image">
        <img src="${escapeHTML(stf.PhotoURL || '')}" alt="${escapeHTML(stf.Name || '')}" class="zoomable staff-avatar">
        <span class="view-badge">🔍 Click to view</span>
      </div>
      <h4 style="margin-top:0.8rem;font-size:1.05rem;font-weight:700;">${escapeHTML(stf.Name || '')}</h4>
      <p style="font-size:0.8rem;color:var(--muted-text);">${escapeHTML(stf.Email || '')}</p>
      <p style="margin-top:0.5rem;font-size:0.85rem;">${escapeHTML(stf.Bio || '')}</p>
    </div>`).join('');
}

/* ====================== NEWS (NEWEST FIRST + MULTI IMAGE) ====================== */
async function loadNewsData() {
  const grid = document.getElementById('newsGrid');
  if (!grid) return;

  loadCachedData('kpembe_news', renderNews);

  try {
    const res = await postData({ action: 'getNews' }, { cacheMode: 'no-store' });
    if (res.status === 'success') {
      const fresh = Array.isArray(res.data) ? res.data : [];
      saveCachedData('kpembe_news', fresh);
      renderNews(fresh);
    }
  } catch (err) { console.error('News Loading Error:', err); }
}

function renderNews(data) {
  const grid = document.getElementById('newsGrid');
  if (!grid) return;

  if (!Array.isArray(data) || data.length === 0) {
    grid.innerHTML = `<div class="card" style="text-align:center;"><h3>School News</h3><p style="margin-top:0.5rem;color:var(--muted-text);">No news updates available at the moment.</p></div>`;
    return;
  }

  const sorted = [...data].sort((a, b) => {
    const dA = new Date(a.Date || a.date || 0);
    const dB = new Date(b.Date || b.date || 0);
    return dB - dA;
  });

  grid.innerHTML = sorted.map(item => {
    const imageUrls = String(item.ImageURL || '')
      .split(',')
      .map(u => u.trim())
      .filter(u => u.length > 0);

    let imageHTML = '';

    if (imageUrls.length === 1) {
      imageHTML = `
        <div class="img-preview-container" style="position:relative;margin-bottom:0.8rem;cursor:pointer;">
          <img src="${escapeHTML(imageUrls[0])}" class="zoomable" loading="lazy" decoding="async"
               style="width:100%;height:160px;object-fit:cover;border-radius:var(--radius-sm);display:block;">
          <span class="view-badge">🔍 Click to view</span>
        </div>`;
    } else if (imageUrls.length > 1) {
      imageHTML = `
        <div class="news-gallery" style="display:flex;gap:0.6rem;overflow-x:auto;-webkit-overflow-scrolling:touch;scroll-snap-type:x mandatory;padding-bottom:0.4rem;margin-bottom:0.8rem;">
          ${imageUrls.map(url => `
            <div class="img-preview-container" style="flex:0 0 auto;width:220px;position:relative;cursor:pointer;scroll-snap-align:start;">
              <img src="${escapeHTML(url)}" class="zoomable" loading="lazy" decoding="async"
                   style="width:100%;height:150px;object-fit:cover;border-radius:var(--radius-sm);display:block;">
              <span class="view-badge">🔍</span>
            </div>`).join('')}
        </div>
        <p style="font-size:0.75rem;color:var(--muted-text);margin-top:-0.4rem;margin-bottom:0.6rem;">← Swipe to see more photos →</p>`;
    }

    return `
      <div class="card">
        ${imageHTML}
        <h4>${escapeHTML(item.Title || '')}</h4>
        <small style="color:var(--muted-text);">${escapeHTML(item.Date || '')}</small>
        <p style="margin-top:0.5rem;font-size:0.9rem;">${escapeHTML(item.Content || '')}</p>
      </div>`;
  }).join('');
}

/* ====================== CACHE ====================== */
function saveCachedData(key, data) {
  try {
    localStorage.setItem(`${key}_${CACHE_VERSION}`, JSON.stringify({ timestamp: Date.now(), data }));
  } catch (e) { console.warn('Could not save cache:', e); }
}

function loadCachedData(key, renderFn) {
  try {
    const cached = localStorage.getItem(`${key}_${CACHE_VERSION}`);
    if (!cached) return false;
    const parsed = JSON.parse(cached);
    if (!parsed || !Array.isArray(parsed.data)) return false;
    renderFn(parsed.data);
    return true;
  } catch (e) {
    console.warn('Could not read cache:', e);
    return false;
  }
}

/* ====================== LOADING STATE ====================== */
function setLoadingState(button, isLoading, loadingText = 'Processing...') {
  if (!button) return;
  let btnText = button.querySelector('.btn-text');
  let spinner = button.querySelector('.spinner');

  if (isLoading) {
    if (!button.dataset.originalText) {
      button.dataset.originalText = btnText ? btnText.textContent : button.innerHTML;
    }
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    if (!spinner) {
      spinner = document.createElement('span');
      spinner.className = 'spinner';
      button.prepend(spinner);
    }
    spinner.style.display = 'inline-block';
    if (btnText) btnText.textContent = loadingText;
  } else {
    button.disabled = false;
    button.removeAttribute('aria-busy');
    if (spinner) spinner.style.display = 'none';
    if (btnText && button.dataset.originalText) btnText.textContent = button.dataset.originalText;
    delete button.dataset.originalText;
  }
}

/* ====================== API ====================== */
async function postData(data, options = {}) {
  const cacheMode = options.cacheMode || 'no-store';
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), options.timeout || API_TIMEOUT);

  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(data),
      cache: cacheMode,
      signal: controller.signal
    });

    if (!response.ok) throw new Error(`API request failed with status ${response.status}`);
    const text = await response.text();
    if (!text) throw new Error('Empty response from backend.');

    let result;
    try { result = JSON.parse(text); }
    catch (e) {
      console.error('Invalid JSON:', text);
      throw new Error('Invalid response received from backend.');
    }
    return result;
  } catch (err) {
    if (err.name === 'AbortError') {
      console.error('API request timed out.');
      return { status: 'error', message: 'The server is taking too long to respond. Please try again.' };
    }
    console.error('API Request Error:', err);
    return { status: 'error', message: 'Unable to connect to backend engine.' };
  } finally {
    clearTimeout(timeoutId);
  }
}
