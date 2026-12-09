/**
 * ============================================================================
 * KPEMBE M/A JHS FRONTEND ENGINE & PWA CONTROLLER
 * ============================================================================
 * - Multiple images support (comma-separated)
 * - News always sorted newest first
 * - Fast loading with cache + parallel requests
 * - Shows the correct grading system on results
 * - Mobile-friendly PDF download (full table visible)
 */

const API_URL = 'https://script.google.com/macros/s/AKfycbyt1DpRBeydHqc1pjXTTqEvTi-Hryzl7ijp1k9P1aSEWdWbP-LmBc2QeXrMjOki7el0rQ/exec';
const API_TIMEOUT = 12000;
const CACHE_VERSION = 'v5';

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

/* ====================== PDF DOWNLOAD (MOBILE-FRIENDLY) ====================== */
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

    try {
      // Create a clean clone optimized for A4
      const clone = element.cloneNode(true);
      clone.id = 'temp-pdf-clone';
      
      // Hide print-excluded UI elements (e.g. download button, swipe hint)
      clone.querySelectorAll('.no-print, #downloadPdfBtn').forEach(el => {
        el.style.display = 'none';
      });

      // Force A4-friendly centered layout
      clone.style.cssText = `
        display: block !important;
        width: 190mm !important;
        max-width: 190mm !important;
        padding: 6mm !important;
        margin: 0 auto !important;
        background: #ffffff !important;
        color: #000000 !important;
        box-sizing: border-box !important;
        font-size: 11px !important;
        line-height: 1.35 !important;
      `;

      // Make the table fit and center/middle-align cleanly
      const table = clone.querySelector('#resultsTable');
      if (table) {
        table.style.cssText = `
          width: 100% !important;
          min-width: 0 !important;
          margin: 0 auto !important;
          font-size: 9.5px !important;
          border-collapse: collapse !important;
        `;
        
        table.querySelectorAll('th, td').forEach((cell, idx) => {
          cell.style.padding = '4px 4px';
          cell.style.fontSize = '9.5px';
          cell.style.verticalAlign = 'middle';
          const isFirstCol = cell.cellIndex === 0;
          cell.style.textAlign = isFirstCol ? 'left' : 'center';
          cell.style.whiteSpace = isFirstCol ? 'normal' : 'nowrap';
        });
      }

      // Make header smaller
      const header = clone.querySelector('.results-header');
      if (header) {
        header.style.marginBottom = '8px';
        header.querySelectorAll('h2, h3, p').forEach(el => {
          el.style.fontSize = el.tagName === 'H2' ? '14px' : '11px';
          el.style.margin = '2px 0';
        });
      }

      // Make summary and grading system more compact
      const summary = clone.querySelector('#summaryDetails');
      if (summary) {
        summary.style.fontSize = '10px';
      }

      // Force everything visible
      clone.querySelectorAll('*').forEach(el => {
        if (!el.classList.contains('no-print') && el.id !== 'downloadPdfBtn') {
          el.style.visibility = 'visible';
          el.style.opacity = '1';
          el.style.overflow = 'visible';
        }
      });

      // Temporarily add to body
      document.body.appendChild(clone);

      const opt = {
        margin:       [6, 6, 6, 6],
        filename:     `Kpembe_JHS_Result_${Date.now()}.pdf`,
        image:        { type: 'jpeg', quality: 0.98 },
        html2canvas:  { 
          scale: 2.2,
          useCORS: true,
          allowTaint: true,
          logging: false,
          letterRendering: true,
          scrollY: 0,
          scrollX: 0,
          backgroundColor: '#ffffff',
          windowWidth: 794,
          width: 794
        },
        jsPDF:        { 
          unit: 'mm', 
          format: 'a4', 
          orientation: 'portrait',
          compress: true
        },
        pagebreak:    { 
          mode: ['css', 'legacy'], 
          avoid: ['.results-header', 'tr', '#summaryDetails', '.results-card'] 
        }
      };

      await html2pdf().set(opt).from(clone).save();

      // Clean up
      document.body.removeChild(clone);
      pdfBtn.innerHTML = originalText;
      pdfBtn.disabled = false;

    } catch (err) {
      console.error('PDF Generation Error:', err);
      alert('Could not generate PDF properly on this device.\n\nPlease try again or take a screenshot of the results.');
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

  container.style.background = '#ffffff';
  container.style.padding = '1.2rem';
  container.style.borderRadius = '12px';

  detailsDiv.innerHTML = `
    <div style="margin-bottom:1rem;background:var(--light-bg);padding:0.85rem;border-radius:var(--radius-sm);border:1px solid var(--glass-border);">
      <p style="margin-bottom:0.2rem;"><strong>Student Name:</strong> ${escapeHTML(data.name)}</p>
      <p style="margin-bottom:0.2rem;">
        <strong>Admission Number:</strong> ${escapeHTML(data.serial)} |
        <strong>Class:</strong> ${escapeHTML(data.className)} (${escapeHTML(data.year || '2025/2026')})
      </p>
      <p><strong>Date of Birth:</strong> ${escapeHTML(data.dob)}</p>
    </div>`;

  if (data.subjects && data.subjects.length > 0) {
    tbody.innerHTML = data.subjects.map(sub => `
      <tr>
        <td style="font-weight:600;text-align:left;vertical-align:middle;">${escapeHTML(sub.title)}</td>
        <td style="text-align:center;vertical-align:middle;">${escapeHTML(sub.ca)}</td>
        <td style="text-align:center;vertical-align:middle;">${escapeHTML(sub.exam)}</td>
        <td style="font-weight:700;color:var(--primary-orange);text-align:center;vertical-align:middle;">${escapeHTML(sub.total)}</td>
        <td style="text-align:center;vertical-align:middle;"><strong>${escapeHTML(sub.grade)}</strong></td>
        <td style="text-align:center;vertical-align:middle;">${escapeHTML(sub.remark || '')}</td>
      </tr>`).join('');
  } else {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;vertical-align:middle;">No subject results found.</td></tr>`;
  }

  summaryDiv.innerHTML = `
    <div style="margin-top:1rem;padding:0.85rem;background:var(--light-orange);border-radius:var(--radius-sm);display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.5rem;">
      <p><strong>${isMock ? 'Aggregate' : 'Overall Total Score'}:</strong> ${escapeHTML(data.average || data.totalScore)}</p>
      <p><strong>Class Rank Position:</strong> ${escapeHTML(data.position)}</p>
    </div>

    <div style="margin-top:1.8rem;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:1.1rem;">
      <h4 style="margin:0 0 0.9rem;font-size:0.98rem;color:#0f172a;font-weight:700;">Grading System</h4>
      <div style="overflow-x:auto;">
        <table style="width:100%;border-collapse:collapse;font-size:0.84rem;min-width:0;margin:0 auto;">
          <thead>
            <tr style="background:#f1f5f9;">
              <th style="padding:0.55rem 0.6rem;border:1px solid #cbd5e1;text-align:left;vertical-align:middle;">Marks (%)</th>
              <th style="padding:0.55rem 0.6rem;border:1px solid #cbd5e1;text-align:center;vertical-align:middle;">Grade</th>
              <th style="padding:0.55rem 0.6rem;border:1px solid #cbd5e1;text-align:left;vertical-align:middle;">Interpretation</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style="padding:0.5rem 0.6rem;border:1px solid #e2e8f0;vertical-align:middle;">90 – 100</td>
              <td style="padding:0.5rem 0.6rem;border:1px solid #e2e8f0;text-align:center;vertical-align:middle;font-weight:700;color:#16a34a;">1</td>
              <td style="padding:0.5rem 0.6rem;border:1px solid #e2e8f0;vertical-align:middle;">Highest</td>
            </tr>
            <tr>
              <td style="padding:0.5rem 0.6rem;border:1px solid #e2e8f0;vertical-align:middle;">80 – 89</td>
              <td style="padding:0.5rem 0.6rem;border:1px solid #e2e8f0;text-align:center;vertical-align:middle;font-weight:700;color:#16a34a;">2</td>
              <td style="padding:0.5rem 0.6rem;border:1px solid #e2e8f0;vertical-align:middle;">Higher</td>
            </tr>
            <tr>
              <td style="padding:0.5rem 0.6rem;border:1px solid #e2e8f0;vertical-align:middle;">70 – 79</td>
              <td style="padding:0.5rem 0.6rem;border:1px solid #e2e8f0;text-align:center;vertical-align:middle;font-weight:700;color:#16a34a;">3</td>
              <td style="padding:0.5rem 0.6rem;border:1px solid #e2e8f0;vertical-align:middle;">High</td>
            </tr>
            <tr style="background:#fefce8;">
              <td style="padding:0.5rem 0.6rem;border:1px solid #e2e8f0;vertical-align:middle;">65 – 69</td>
              <td style="padding:0.5rem 0.6rem;border:1px solid #e2e8f0;text-align:center;vertical-align:middle;font-weight:700;">4</td>
              <td style="padding:0.5rem 0.6rem;border:1px solid #e2e8f0;vertical-align:middle;">High Average</td>
            </tr>
            <tr style="background:#fefce8;">
              <td style="padding:0.5rem 0.6rem;border:1px solid #e2e8f0;vertical-align:middle;">60 – 64</td>
              <td style="padding:0.5rem 0.6rem;border:1px solid #e2e8f0;text-align:center;vertical-align:middle;font-weight:700;">5</td>
              <td style="padding:0.5rem 0.6rem;border:1px solid #e2e8f0;vertical-align:middle;">Average</td>
            </tr>
            <tr style="background:#fefce8;">
              <td style="padding:0.5rem 0.6rem;border:1px solid #e2e8f0;vertical-align:middle;">55 – 59</td>
              <td style="padding:0.5rem 0.6rem;border:1px solid #e2e8f0;text-align:center;vertical-align:middle;font-weight:700;">6</td>
              <td style="padding:0.5rem 0.6rem;border:1px solid #e2e8f0;vertical-align:middle;">Low Average</td>
            </tr>
            <tr>
              <td style="padding:0.5rem 0.6rem;border:1px solid #e2e8f0;vertical-align:middle;">50 – 54</td>
              <td style="padding:0.5rem 0.6rem;border:1px solid #e2e8f0;text-align:center;vertical-align:middle;font-weight:700;color:#dc2626;">7</td>
              <td style="padding:0.5rem 0.6rem;border:1px solid #e2e8f0;vertical-align:middle;">Low</td>
            </tr>
            <tr>
              <td style="padding:0.5rem 0.6rem;border:1px solid #e2e8f0;vertical-align:middle;">40 – 49</td>
              <td style="padding:0.5rem 0.6rem;border:1px solid #e2e8f0;text-align:center;vertical-align:middle;font-weight:700;color:#dc2626;">8</td>
              <td style="padding:0.5rem 0.6rem;border:1px solid #e2e8f0;vertical-align:middle;">Lower</td>
            </tr>
            <tr>
              <td style="padding:0.5rem 0.6rem;border:1px solid #e2e8f0;vertical-align:middle;">0 – 39</td>
              <td style="padding:0.5rem 0.6rem;border:1px solid #e2e8f0;text-align:center;vertical-align:middle;font-weight:700;color:#dc2626;">9</td>
              <td style="padding:0.5rem 0.6rem;border:1px solid #e2e8f0;vertical-align:middle;">Lowest</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `;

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
