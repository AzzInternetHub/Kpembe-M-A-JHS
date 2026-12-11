/**
 * ============================================================================
 * KPEMBE M/A JHS FRONTEND ENGINE & PWA CONTROLLER
 * ============================================================================
 * - Multiple images support (comma-separated)
 * - News always sorted newest first
 * - Fast loading with cache + parallel requests
 * - Kpembe D/A-style Pupil's Report Card layout
 * - Mock Examinations: Grades (1-9) & 4 Best Core + 2 Best Elective Aggregate
 * - JHS 1-3: Cumulative raw scores & per-subject Position
 * - Mobile-friendly PDF download (native print on phones)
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

/* ====================== PDF DOWNLOAD (RELIABLE MOBILE VERSION) ====================== */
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
    pdfBtn.innerHTML = '<span class="spinner"></span> Preparing...';
    pdfBtn.disabled = true;

    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || window.innerWidth < 768;

    try {
      if (isMobile) {
        const originalTheme = document.documentElement.getAttribute('data-theme');
        document.documentElement.setAttribute('data-theme', 'light');
        element.scrollIntoView({ behavior: 'instant', block: 'start' });
        await new Promise(resolve => setTimeout(resolve, 300));
        window.print();
        setTimeout(() => {
          if (originalTheme) {
            document.documentElement.setAttribute('data-theme', originalTheme);
          } else {
            document.documentElement.removeAttribute('data-theme');
          }
        }, 1000);
      } else {
        await generatePDFWithHtml2Pdf(element);
      }
    } catch (err) {
      console.error('PDF Error:', err);
      alert('Opening print dialog...\n\nOn your phone: choose "Save as PDF" or "Print to PDF".');
      window.print();
    } finally {
      pdfBtn.innerHTML = originalText;
      pdfBtn.disabled = false;
    }
  });
}

async function generatePDFWithHtml2Pdf(element) {
  const existingClone = document.getElementById('temp-pdf-clone');
  if (existingClone) existingClone.remove();

  const clone = element.cloneNode(true);
  clone.id = 'temp-pdf-clone';

  clone.querySelectorAll('.no-print, #downloadPdfBtn, .btn').forEach(el => {
    el.style.display = 'none';
  });

  clone.style.cssText = `
    display: block !important;
    position: fixed !important;
    top: 0 !important;
    left: -9999px !important;
    z-index: -9999 !important;
    width: 794px !important;
    max-width: 794px !important;
    padding: 16px !important;
    margin: 0 !important;
    background: #ffffff !important;
    color: #000000 !important;
    box-sizing: border-box !important;
  `;

  document.body.appendChild(clone);
  clone.offsetHeight;

  const opt = {
    margin: [6, 6, 6, 6],
    filename: `Kpembe_JHS_Result_${Date.now()}.pdf`,
    image: { type: 'jpeg', quality: 0.95 },
    html2canvas: {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      logging: false,
      backgroundColor: '#ffffff',
      windowWidth: 794,
      width: 794,
      foreignObjectRendering: false
    },
    jsPDF: {
      unit: 'mm',
      format: 'a4',
      orientation: 'portrait',
      compress: true
    }
  };

  await html2pdf().set(opt).from(clone).save();
  if (clone.parentNode) clone.parentNode.removeChild(clone);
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
  const rankOrGradeCol = document.getElementById('rankOrGradeCol');
  const keyToGradesEl = document.getElementById('keyToGrades');
  if (!container || !detailsDiv || !tbody || !summaryDiv) return;

  const isMock = (data.className || '').toLowerCase().includes('mock');
  const meta = data.meta || {};
  const scoreValue = data.average || data.totalScore || '';

  container.style.background = '#ffffff';
  container.style.color = '#0f172a';
  container.style.borderRadius = '12px';

  if (rankOrGradeCol) {
    rankOrGradeCol.textContent = isMock ? 'Grade' : 'Position';
  }
  if (keyToGradesEl) {
    keyToGradesEl.style.display = isMock ? 'block' : 'none';
  }

  const dotted = (val) => val ? escapeHTML(val) : '&nbsp;';

  detailsDiv.innerHTML = `
    <div class="kpembe-meta-lines">
      <div class="dotted-row">
        <span class="dotted-field grow-1">
          <span class="field-lbl">Name of Student:</span>
          <span class="field-dots">${escapeHTML(data.name)}</span>
        </span>
      </div>
      <div class="dotted-row">
        <span class="dotted-field">
          <span class="field-lbl">Class:</span>
          <span class="field-dots">${escapeHTML(data.className)}</span>
        </span>
        <span class="dotted-field">
          <span class="field-lbl">Year:</span>
          <span class="field-dots">${escapeHTML(data.year || '')}</span>
        </span>
        <span class="dotted-field">
          <span class="field-lbl">Term:</span>
          <span class="field-dots">${dotted(meta.term)}</span>
        </span>
      </div>
      <div class="dotted-row">
        <span class="dotted-field grow-1">
          <span class="field-lbl">Next Term Begins:</span>
          <span class="field-dots">${dotted(meta.nextTerm)}</span>
        </span>
        <span class="dotted-field">
          <span class="field-lbl">Date:</span>
          <span class="field-dots">${dotted(meta.reportDate)}</span>
        </span>
      </div>
    </div>`;

  const subjects = Array.isArray(data.subjects) ? data.subjects : [];
  if (subjects.length > 0) {
    const coreSubjects = subjects.filter(s => isCoreSubjectTitle(s.title));
    const electiveSubjects = subjects.filter(s => !isCoreSubjectTitle(s.title));
    const orderedSubjects = coreSubjects.concat(electiveSubjects);

    tbody.innerHTML = orderedSubjects.map(sub => {
      const fifthCol = isMock
        ? escapeHTML(sub.grade)
        : escapeHTML(sub.subjectPosition || '-');
      const remarkText = isMock
        ? (sub.remark || '')
        : (sub.rawRemark || getRawScoreRemark(sub.total));

      return `
        <tr>
          <td class="sub-name-cell">${escapeHTML(sub.title)}</td>
          <td>${escapeHTML(sub.ca === '' || sub.ca == null ? '-' : sub.ca)}</td>
          <td>${escapeHTML(sub.exam)}</td>
          <td style="font-weight:700;">${escapeHTML(sub.total)}</td>
          <td style="font-weight:700;">${fifthCol}</td>
          <td class="remark-cell">${escapeHTML(remarkText)}</td>
        </tr>`;
    }).join('');
  } else {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;">No subject results found.</td></tr>`;
  }

  const summaryBanner = isMock
    ? `<div class="report-score-strip">
         <span><strong>Aggregate (4 Best Core + 2 Best Elective):</strong> ${escapeHTML(scoreValue)}</span>
         <span><strong>Position:</strong> ${escapeHTML(data.position)}</span>
       </div>`
    : `<div class="report-score-strip">
         <span><strong>Total Score:</strong> ${escapeHTML(data.totalScore || scoreValue)}</span>
         <span><strong>Class Position:</strong> ${escapeHTML(data.position)}</span>
       </div>`;

  summaryDiv.innerHTML = `
    ${summaryBanner}
    <div class="kpembe-bottom-lines">
      <div class="dotted-row">
        <span class="dotted-field">
          <span class="field-lbl">Attendance:</span>
          <span class="field-dots">${dotted(meta.attendance)}</span>
        </span>
        <span class="dotted-field">
          <span class="field-lbl">Out of:</span>
          <span class="field-dots">${dotted(meta.attendanceOutOf)}</span>
        </span>
        <span class="dotted-field grow-1">
          <span class="field-lbl">Promoted to:</span>
          <span class="field-dots">${dotted(meta.promotedTo)}</span>
        </span>
      </div>
      <div class="dotted-row">
        <span class="dotted-field grow-1">
          <span class="field-lbl">Conduct:</span>
          <span class="field-dots">${dotted(meta.conduct)}</span>
        </span>
      </div>
      <div class="dotted-row">
        <span class="dotted-field grow-1">
          <span class="field-lbl">Attitude:</span>
          <span class="field-dots">${dotted(meta.attitude)}</span>
        </span>
      </div>
      <div class="dotted-row">
        <span class="dotted-field grow-1">
          <span class="field-lbl">Interest:</span>
          <span class="field-dots">${dotted(meta.interest)}</span>
        </span>
      </div>
      <div class="dotted-row">
        <span class="dotted-field grow-1">
          <span class="field-lbl">Class Teacher's Remarks:</span>
          <span class="field-dots">${dotted(meta.teacherRemark)}</span>
        </span>
      </div>
      <div class="dotted-row">
        <span class="dotted-field grow-1">
          <span class="field-lbl">Head Teacher's Remark:</span>
          <span class="field-dots">${dotted(meta.headRemark)}</span>
        </span>
      </div>
    </div>`;

  container.style.display = 'block';
  container.scrollIntoView({ behavior: 'smooth' });
}

function getRawScoreRemark(total) {
  const t = parseFloat(total) || 0;
  if (t >= 80) return 'EXCELLENT';
  if (t >= 70) return 'V. GOOD';
  if (t >= 60) return 'GOOD';
  if (t >= 50) return 'CREDIT';
  if (t >= 40) return 'PASS';
  return 'WEAK';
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
