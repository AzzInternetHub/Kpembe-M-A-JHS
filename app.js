/**
 * ============================================================================
 * KPEMBE M/A JHS FRONTEND ENGINE & PWA CONTROLLER
 * ============================================================================
 *
 * PERFORMANCE STRATEGY
 * ----------------------------------------------------------------------------
 * 1. Cached data is displayed immediately for instant perceived loading.
 * 2. Fresh data is ALWAYS requested from Google Apps Script afterwards.
 * 3. Fresh data replaces cached data immediately when received.
 * 4. API requests bypass browser cache to avoid outdated API responses.
 * 5. Staff and News are loaded in parallel.
 * 6. API requests have timeout protection.
 * 7. Existing functionality and backend actions are preserved.
 *
 * UPDATES
 * - News now supports multiple images (comma-separated URLs).
 * - Multiple images are displayed in a horizontal scrollable gallery.
 */

const API_URL =
  'https://script.google.com/macros/s/AKfycbyt1DpRBeydHqc1pjXTTqEvTi-Hryzl7ijp1k9P1aSEWdWbP-LmBc2QeXrMjOki7el0rQ/exec';

/*
 * API REQUEST TIMEOUT
 *
 * This prevents a button or loading state from staying active forever
 * if Google Apps Script temporarily becomes slow or unavailable.
 */
const API_TIMEOUT = 15000;

/*
 * CACHE VERSION
 *
 * Increase this only when the structure of cached frontend data changes.
 */
const CACHE_VERSION = 'v2';

/* ============================================================================
APP INITIALIZATION
============================================================================ */
document.addEventListener(
  'DOMContentLoaded',
  () => {
    /*
     * Run lightweight UI initialization immediately.
     * These do not need to wait for the backend.
     */
    initThemeToggle();
    initTabs();
    initPWAInstallPrompt();
    initImageLightbox();
    initResultSearch();
    initComplaintForm();
    initSMSSignup();
    initPDFDownload();

    /*
     * Load dynamic content in parallel.
     *
     * This is faster than:
     * loadStaffData();
     * loadNewsData();
     *
     * one after another.
     */
    Promise.allSettled([
      loadStaffData(),
      loadNewsData()
    ]);
  }
);

/* ============================================================================
RESULT SEARCH
============================================================================ */
function initResultSearch() {
  const resultForm =
    document.getElementById(
      'resultForm'
    );

  if (!resultForm) return;

  resultForm.addEventListener(
    'submit',
    async (e) => {
      e.preventDefault();

      const submitBtn =
        document.getElementById(
          'searchSubmitBtn'
        );

      /*
       * Prevent accidental double submissions.
       */
      if (
        submitBtn &&
        submitBtn.disabled
      ) {
        return;
      }

      const payload = {
        action:
          'checkResult',
        name:
          document
            .getElementById('resName')
            .value
            .trim(),
        dob:
          document
            .getElementById('resDob')
            .value,
        className:
          document
            .getElementById('resClass')
            .value,
        serial:
          document
            .getElementById('resSerial')
            .value
            .trim()
      };

      /*
       * Basic validation before contacting Google Apps Script.
       * This saves an unnecessary network request.
       */
      if (
        !payload.name ||
        !payload.dob ||
        !payload.className ||
        !payload.serial
      ) {
        alert(
          'Please complete all result search fields.'
        );
        return;
      }

      setLoadingState(
        submitBtn,
        true,
        'Searching...'
      );

      try {
        /*
         * Results are always fetched fresh.
         * We never use cached examination results.
         */
        const response =
          await postData(
            payload,
            {
              cacheMode: 'no-store'
            }
          );

        if (
          response.status ===
          'success'
        ) {
          displayResults(
            response.result
          );
        } else {
          alert(
            response.message ||
            'No matching result record found.'
          );
        }
      } catch (err) {
        console.error(
          'Result Search Error:',
          err
        );
        alert(
          'Unable to retrieve the result right now. Please try again.'
        );
      } finally {
        setLoadingState(
          submitBtn,
          false
        );
      }
    }
  );
}

/* ============================================================================
ANONYMOUS COMPLAINT / SUGGESTION
============================================================================ */
function initComplaintForm() {
  const complaintForms =
    document.querySelectorAll(
      '#complaintForm'
    );

  if (!complaintForms.length) return;

  complaintForms.forEach(
    (complaintForm) => {
      complaintForm.addEventListener(
        'submit',
        async (e) => {
          e.preventDefault();

          /*
           * Prevent duplicate submissions.
           */
          const submitBtn =
            complaintForm.querySelector(
              '#complaintSubmitBtn'
            ) ||
            complaintForm.querySelector(
              'button[type="submit"]'
            );

          if (
            submitBtn &&
            submitBtn.disabled
          ) {
            return;
          }

          const messageField =
            complaintForm.querySelector(
              '#complaintMsg'
            );

          const message =
            messageField
              ? messageField.value.trim()
              : '';

          if (!message) {
            alert(
              'Please write your feedback before submitting.'
            );
            return;
          }

          setLoadingState(
            submitBtn,
            true,
            'Submitting...'
          );

          try {
            const res =
              await postData(
                {
                  action:
                    'submitComplaint',
                  message:
                    message
                },
                {
                  cacheMode: 'no-store'
                }
              );

            if (
              res.status ===
              'success'
            ) {
              alert(
                'Thank you. Your feedback has been submitted anonymously.'
              );
              complaintForm.reset();
            } else {
              alert(
                res.message ||
                'Unable to submit feedback. Please try again.'
              );
            }
          } catch (error) {
            console.error(
              'Complaint Submission Error:',
              error
            );
            alert(
              'Unable to submit your feedback right now. Please try again.'
            );
          } finally {
            setLoadingState(
              submitBtn,
              false
            );
          }
        }
      );
    }
  );
}

/* ============================================================================
SMS PUBLIC SIGNUP
============================================================================ */
function initSMSSignup() {
  const form =
    document.getElementById(
      'smsSignupForm'
    );

  if (!form) return;

  form.addEventListener(
    'submit',
    async (e) => {
      e.preventDefault();

      const button =
        document.getElementById(
          'smsSignupBtn'
        );

      /*
       * Prevent duplicate signup submissions.
       */
      if (
        button &&
        button.disabled
      ) {
        return;
      }

      const payload = {
        action:
          'signupSMS',
        name:
          document
            .getElementById(
              'smsSignupName'
            )
            .value
            .trim(),
        role:
          document
            .getElementById(
              'smsSignupRole'
            )
            .value,
        phone:
          document
            .getElementById(
              'smsSignupPhone'
            )
            .value
            .trim()
      };

      /*
       * Validate before sending.
       */
      if (
        !payload.name ||
        !payload.role ||
        !payload.phone
      ) {
        alert(
          'Please complete all SMS signup fields.'
        );
        return;
      }

      setLoadingState(
        button,
        true,
        'Signing you up...'
      );

      try {
        const result =
          await postData(
            payload,
            {
              cacheMode: 'no-store'
            }
          );

        if (
          result.status ===
          'success'
        ) {
          alert(
            result.message ||
            'You have successfully signed up for SMS updates.'
          );
          form.reset();
        } else {
          alert(
            result.message ||
            'Unable to complete SMS signup.'
          );
        }
      } catch (error) {
        console.error(
          'SMS Signup Error:',
          error
        );
        alert(
          'Unable to complete SMS signup right now. Please try again.'
        );
      } finally {
        setLoadingState(
          button,
          false
        );
      }
    }
  );
}

/* ============================================================================
PDF DOWNLOAD
============================================================================ */
function initPDFDownload() {
  const pdfBtn =
    document.getElementById(
      'downloadPdfBtn'
    );

  if (!pdfBtn) return;

  pdfBtn.addEventListener(
    'click',
    () => {
      const element =
        document.getElementById(
          'pdfContent'
        );

      if (!element) {
        alert(
          'There is no result report available to download.'
        );
        return;
      }

      const opt = {
        margin:
          [
            0.5,
            0.5,
            0.5,
            0.5
          ],
        filename:
          'Kpembe_JHS_Result_Report.pdf',
        image: {
          type:
            'jpeg',
          quality:
            0.98
        },
        html2canvas: {
          scale:
            2,
          useCORS:
            true,
          allowTaint:
            true,
          logging:
            false,
          letterRendering:
            true,
          scrollY:
            0,
          scrollX:
            0
        },
        jsPDF: {
          unit:
            'in',
          format:
            'a4',
          orientation:
            'portrait'
        }
      };

      const originalText =
        pdfBtn.innerHTML;

      pdfBtn.innerHTML =
        '<span class="spinner"></span> Generating PDF...';
      pdfBtn.disabled =
        true;

      html2pdf()
        .set(opt)
        .from(element)
        .save()
        .then(() => {
          pdfBtn.innerHTML =
            originalText;
          pdfBtn.disabled =
            false;
        })
        .catch(err => {
          console.error(
            'PDF Generation Error:',
            err
          );
          alert(
            'Could not generate PDF directly. Taking a screenshot is recommended on this browser.'
          );
          pdfBtn.innerHTML =
            originalText;
          pdfBtn.disabled =
            false;
        });
    }
  );
}

/* ============================================================================
THEME SWITCHER
============================================================================ */
function initThemeToggle() {
  const themeToggleBtn =
    document.getElementById(
      'themeToggleBtn'
    );

  if (!themeToggleBtn) return;

  const themeIcon =
    themeToggleBtn.querySelector(
      '.theme-icon'
    );

  const currentTheme =
    localStorage.getItem(
      'theme'
    ) ||
    'light';

  document.documentElement
    .setAttribute(
      'data-theme',
      currentTheme
    );

  if (themeIcon) {
    themeIcon.textContent =
      currentTheme === 'dark'
        ? '☀️'
        : '🌙';
  }

  themeToggleBtn.addEventListener(
    'click',
    () => {
      const theme =
        document.documentElement
          .getAttribute(
            'data-theme'
          );

      if (
        theme === 'dark'
      ) {
        document.documentElement
          .setAttribute(
            'data-theme',
            'light'
          );
        localStorage.setItem(
          'theme',
          'light'
        );
        if (themeIcon) {
          themeIcon.textContent =
            '🌙';
        }
      } else {
        document.documentElement
          .setAttribute(
            'data-theme',
            'dark'
          );
        localStorage.setItem(
          'theme',
          'dark'
        );
        if (themeIcon) {
          themeIcon.textContent =
            '☀️';
        }
      }
    }
  );
}

/* ============================================================================
TAB NAVIGATION
============================================================================ */
function initTabs() {
  const switchTab =
    (targetId) => {
      document
        .querySelectorAll(
          '.tab-content'
        )
        .forEach(
          tab =>
            tab.classList.remove(
              'active'
            )
        );

      document
        .querySelectorAll(
          '.nav-tab, .mobile-tab-btn'
        )
        .forEach(
          btn =>
            btn.classList.remove(
              'active'
            )
        );

      const activeTab =
        document.getElementById(
          targetId
        );

      if (activeTab) {
        activeTab.classList.add(
          'active'
        );

        document
          .querySelectorAll(
            `[data-target="${targetId}"]`
          )
          .forEach(
            btn =>
              btn.classList.add(
                'active'
              )
          );

        window.scrollTo({
          top: 0,
          behavior: 'smooth'
        });
      }
    };

  document.addEventListener(
    'click',
    (e) => {
      const targetBtn =
        e.target.closest(
          '[data-target]'
        );

      if (targetBtn) {
        const targetTabId =
          targetBtn.getAttribute(
            'data-target'
          );
        switchTab(
          targetTabId
        );
      }
    }
  );
}

/* ============================================================================
PWA INSTALL
============================================================================ */
function initPWAInstallPrompt() {
  let deferredPrompt;

  const pwaBanner =
    document.getElementById(
      'pwaBanner'
    );

  const installBtn =
    document.getElementById(
      'pwaInstallBtn'
    );

  const closeBtn =
    document.getElementById(
      'pwaCloseBtn'
    );

  const pwaInstruction =
    document.getElementById(
      'pwaInstruction'
    );

  const isIOS =
    /iPad|iPhone|iPod/.test(
      navigator.userAgent
    ) &&
    !window.MSStream;

  if (
    isIOS &&
    pwaBanner
  ) {
    pwaBanner.style.display =
      'flex';

    if (pwaInstruction) {
      pwaInstruction.textContent =
        'Tap Share button (iOS) and select "Add to Home Screen"';
    }

    if (installBtn) {
      installBtn.style.display =
        'none';
    }
  }

  window.addEventListener(
    'beforeinstallprompt',
    (e) => {
      e.preventDefault();
      deferredPrompt =
        e;

      if (pwaBanner) {
        pwaBanner.style.display =
          'flex';
      }
    }
  );

  if (installBtn) {
    installBtn.addEventListener(
      'click',
      async () => {
        if (!deferredPrompt) return;

        try {
          deferredPrompt.prompt();
          const {
            outcome
          } =
            await deferredPrompt.userChoice;

          if (
            outcome ===
            'accepted' &&
            pwaBanner
          ) {
            pwaBanner.style.display =
              'none';
          }
        } catch (error) {
          console.error(
            'PWA Install Error:',
            error
          );
        }

        deferredPrompt =
          null;
      }
    );
  }

  if (closeBtn) {
    closeBtn.addEventListener(
      'click',
      () => {
        if (pwaBanner) {
          pwaBanner.style.display =
            'none';
        }
      }
    );
  }
}

/* ============================================================================
DISPLAY RESULTS
============================================================================ */
function displayResults(data) {
  const container =
    document.getElementById(
      'reportContainer'
    );

  const detailsDiv =
    document.getElementById(
      'studentDetails'
    );

  const tbody =
    document.querySelector(
      '#resultsTable tbody'
    );

  const summaryDiv =
    document.getElementById(
      'summaryDetails'
    );

  if (
    !container ||
    !detailsDiv ||
    !tbody ||
    !summaryDiv
  ) {
    return;
  }

  detailsDiv.innerHTML = `
    <div
      style="
        margin-bottom:1rem;
        background:var(--light-bg);
        padding:0.85rem;
        border-radius:var(--radius-sm);
        border:1px solid var(--glass-border);
      "
    >
      <p style="margin-bottom:0.2rem;">
        <strong>
          Student Name:
        </strong>
        ${escapeHTML(data.name)}
      </p>
      <p style="margin-bottom:0.2rem;">
        <strong>
          Admission Number:
        </strong>
        ${escapeHTML(data.serial)}
        |
        <strong>
          Class:
        </strong>
        ${escapeHTML(data.className)}
        (${escapeHTML(data.year || '2025/2026')})
      </p>
      <p>
        <strong>
          Date of Birth:
        </strong>
        ${escapeHTML(data.dob)}
      </p>
    </div>
  `;

  if (
    data.subjects &&
    data.subjects.length > 0
  ) {
    tbody.innerHTML =
      data.subjects
        .map(
          sub => `
            <tr>
              <td
                style="font-weight:600;"
              >
                ${escapeHTML(sub.title)}
              </td>
              <td>
                ${escapeHTML(sub.ca)}
              </td>
              <td>
                ${escapeHTML(sub.exam)}
              </td>
              <td
                style="
                  font-weight:700;
                  color:var(--primary-orange);
                "
              >
                ${escapeHTML(sub.total)}
              </td>
              <td>
                <strong>
                  ${escapeHTML(sub.grade)}
                </strong>
              </td>
              <td>
                ${escapeHTML(
                  sub.remark ||
                  sub.interp ||
                  ''
                )}
              </td>
            </tr>
          `
        )
        .join('');
  } else {
    tbody.innerHTML = `
      <tr>
        <td
          colspan="6"
          style="text-align:center;"
        >
          No subject results found.
        </td>
      </tr>
    `;
  }

  summaryDiv.innerHTML = `
    <div
      style="
        margin-top:1rem;
        padding:0.85rem;
        background:var(--light-orange);
        border-radius:var(--radius-sm);
        display:flex;
        justify-content:space-between;
        flex-wrap:wrap;
        gap:0.5rem;
      "
    >
      <p>
        <strong>
          Overall Total Score:
        </strong>
        ${escapeHTML(data.totalScore)}
      </p>
      <p>
        <strong>
          Class Rank Position:
        </strong>
        ${escapeHTML(data.position)}
      </p>
    </div>
  `;

  container.style.display =
    'block';

  container.scrollIntoView({
    behavior: 'smooth'
  });
}

/* ============================================================================
SAFE HTML HELPER
============================================================================ */
function escapeHTML(value) {
  return String(
    value ?? ''
  )
    .replace(
      /&/g,
      '&amp;'
    )
    .replace(
      /</g,
      '&lt;'
    )
    .replace(
      />/g,
      '&gt;'
    )
    .replace(
      /"/g,
      '&quot;'
    )
    .replace(
      /'/g,
      '&#039;'
    );
}

/* ============================================================================
IMAGE LIGHTBOX
============================================================================ */
function initImageLightbox() {
  const lightbox =
    document.getElementById(
      'lightbox'
    );

  const lightboxImg =
    document.getElementById(
      'lightboxImg'
    );

  if (
    !lightbox ||
    !lightboxImg
  ) return;

  document.body.addEventListener(
    'click',
    (e) => {
      const targetImg =
        e.target.closest(
          '.zoomable'
        ) ||
        (
          e.target.tagName ===
          'IMG' &&
          e.target.closest(
            '.img-preview-container'
          )
        );

      if (!targetImg) return;

      if (
        targetImg.tagName ===
        'IMG'
      ) {
        lightboxImg.src =
          targetImg.src;
      } else {
        const nestedImg =
          targetImg.querySelector(
            'img'
          );
        if (nestedImg) {
          lightboxImg.src =
            nestedImg.src;
        }
      }

      lightbox.style.display =
        'flex';
    }
  );

  lightbox.addEventListener(
    'click',
    () => {
      lightbox.style.display =
        'none';
    }
  );
}

/* ============================================================================
STAFF
============================================================================ */
async function loadStaffData() {
  const staffGrid =
    document.getElementById(
      'staffGrid'
    );

  if (!staffGrid) return;

  /*
   * FIRST:
   * Display cached staff immediately.
   *
   * This makes the interface feel instant for returning visitors.
   */
  loadCachedData(
    'kpembe_staff',
    renderStaff
  );

  /*
   * SECOND:
   * Always fetch the latest staff from Google Sheets.
   *
   * This is deliberately NOT skipped even if cached data exists.
   */
  try {
    const res =
      await postData(
        {
          action:
            'getStaff'
        },
        {
          cacheMode:
            'no-store'
        }
      );

    if (
      res.status ===
      'success'
    ) {
      const freshData =
        Array.isArray(res.data)
          ? res.data
          : [];

      /*
       * Always update local cache with latest server data.
       */
      saveCachedData(
        'kpembe_staff',
        freshData
      );

      /*
       * Always render the fresh server response.
       *
       * This means newly added/edited/deleted staff
       * appears without waiting for the cache to expire.
       */
      renderStaff(
        freshData
      );
    }
  } catch (error) {
    console.error(
      'Staff Loading Error:',
      error
    );
  }
}

/* ============================================================================
STAFF RENDER
============================================================================ */
function renderStaff(data) {
  const staffGrid =
    document.getElementById(
      'staffGrid'
    );

  if (!staffGrid) return;

  if (
    !Array.isArray(data) ||
    data.length === 0
  ) {
    staffGrid.innerHTML = `
      <div
        class="card"
        style="text-align:center;"
      >
        <h3>
          Staff Information
        </h3>
        <p
          style="
            margin-top:0.5rem;
            color:var(--muted-text);
          "
        >
          Staff information will appear here.
        </p>
      </div>
    `;
    return;
  }

  staffGrid.innerHTML =
    data
      .map(
        stf => `
          <div
            class="card"
            style="text-align:center;"
          >
            <div
              class="img-preview-container"
              style="
                display:inline-block;
                position:relative;
                cursor:pointer;
              "
              title="Click to view full image"
            >
              <img
                src="${escapeHTML(
                  stf.PhotoURL || ''
                )}"
                alt="${escapeHTML(
                  stf.Name || ''
                )}"
                class="zoomable staff-avatar"
              >
              <span class="view-badge">
                🔍 Click to view
              </span>
            </div>
            <h4
              style="
                margin-top:0.8rem;
                font-size:1.05rem;
                font-weight:700;
              "
            >
              ${escapeHTML(
                stf.Name || ''
              )}
            </h4>
            <p
              style="
                font-size:0.8rem;
                color:var(--muted-text);
              "
            >
              ${escapeHTML(
                stf.Email || ''
              )}
            </p>
            <p
              style="
                margin-top:0.5rem;
                font-size:0.85rem;
              "
            >
              ${escapeHTML(
                stf.Bio || ''
              )}
            </p>
          </div>
        `
      )
      .join('');
}

/* ============================================================================
NEWS
============================================================================ */
async function loadNewsData() {
  const newsGrid =
    document.getElementById(
      'newsGrid'
    );

  if (!newsGrid) return;

  /*
   * FIRST:
   * Display cached news immediately.
   */
  loadCachedData(
    'kpembe_news',
    renderNews
  );

  /*
   * SECOND:
   * Always ask Google Apps Script for the latest news.
   */
  try {
    const res =
      await postData(
        {
          action:
            'getNews'
        },
        {
          cacheMode:
            'no-store'
        }
      );

    if (
      res.status ===
      'success'
    ) {
      const freshData =
        Array.isArray(res.data)
          ? res.data
          : [];

      /*
       * Update cache immediately.
       */
      saveCachedData(
        'kpembe_news',
        freshData
      );

      /*
       * Replace anything currently displayed
       * with the newest data from Google Sheets.
       */
      renderNews(
        freshData
      );
    }
  } catch (error) {
    console.error(
      'News Loading Error:',
      error
    );
  }
}

/* ============================================================================
NEWS RENDER – SUPPORTS MULTIPLE IMAGES (COMMA SEPARATED)
============================================================================ */
function renderNews(data) {
  const newsGrid =
    document.getElementById(
      'newsGrid'
    );

  if (!newsGrid) return;

  if (
    !Array.isArray(data) ||
    data.length === 0
  ) {
    newsGrid.innerHTML = `
      <div
        class="card"
        style="text-align:center;"
      >
        <h3>
          School News
        </h3>
        <p
          style="
            margin-top:0.5rem;
            color:var(--muted-text);
          "
        >
          No news updates available at the moment.
        </p>
      </div>
    `;
    return;
  }

  newsGrid.innerHTML =
    data
      .map(item => {
        // Split comma-separated image URLs and clean them
        const imageUrls = String(item.ImageURL || '')
          .split(',')
          .map(u => u.trim())
          .filter(u => u.length > 0);

        let imageHTML = '';

        if (imageUrls.length === 1) {
          // Single image – same as before
          imageHTML = `
            <div
              class="img-preview-container"
              style="
                position:relative;
                margin-bottom:0.8rem;
                cursor:pointer;
              "
            >
              <img
                src="${escapeHTML(imageUrls[0])}"
                class="zoomable"
                loading="lazy"
                decoding="async"
                style="
                  width:100%;
                  height:160px;
                  object-fit:cover;
                  border-radius:var(--radius-sm);
                  display:block;
                "
              >
              <span class="view-badge">
                🔍 Click to view
              </span>
            </div>
          `;
        } else if (imageUrls.length > 1) {
          // Multiple images – horizontal scrollable gallery
          imageHTML = `
            <div
              class="news-gallery"
              style="
                display:flex;
                gap:0.6rem;
                overflow-x:auto;
                -webkit-overflow-scrolling:touch;
                scroll-snap-type:x mandatory;
                padding-bottom:0.4rem;
                margin-bottom:0.8rem;
              "
            >
              ${imageUrls.map(url => `
                <div
                  class="img-preview-container"
                  style="
                    flex:0 0 auto;
                    width:220px;
                    position:relative;
                    cursor:pointer;
                    scroll-snap-align:start;
                  "
                >
                  <img
                    src="${escapeHTML(url)}"
                    class="zoomable"
                    loading="lazy"
                    decoding="async"
                    style="
                      width:100%;
                      height:150px;
                      object-fit:cover;
                      border-radius:var(--radius-sm);
                      display:block;
                    "
                  >
                  <span class="view-badge">
                    🔍
                  </span>
                </div>
              `).join('')}
            </div>
            <p
              style="
                font-size:0.75rem;
                color:var(--muted-text);
                margin-top:-0.4rem;
                margin-bottom:0.6rem;
              "
            >
              ← Swipe to see more photos →
            </p>
          `;
        }

        return `
          <div class="card">
            ${imageHTML}
            <h4>
              ${escapeHTML(
                item.Title || ''
              )}
            </h4>
            <small
              style="color:var(--muted-text);"
            >
              ${escapeHTML(
                item.Date || ''
              )}
            </small>
            <p
              style="
                margin-top:0.5rem;
                font-size:0.9rem;
              "
            >
              ${escapeHTML(
                item.Content || ''
              )}
            </p>
          </div>
        `;
      })
      .join('');
}

/* ============================================================================
FAST LOCAL CACHE
============================================================================ */

/*
 * Save data with a timestamp.
 *
 * The timestamp is informational only.
 * We DO NOT use it to prevent fresh server requests.
 */
function saveCachedData(
  key,
  data
) {
  try {
    localStorage.setItem(
      `${key}_${CACHE_VERSION}`,
      JSON.stringify({
        timestamp:
          Date.now(),
        data:
          data
      })
    );
  } catch (error) {
    /*
     * LocalStorage can fail if storage is full
     * or disabled. The website should continue working.
     */
    console.warn(
      'Could not save cache:',
      error
    );
  }
}

/*
 * Load cached data immediately if available.
 *
 * IMPORTANT:
 * This does NOT replace the server request.
 * It only makes the interface appear instantly.
 */
function loadCachedData(
  key,
  renderFunction
) {
  try {
    const cached =
      localStorage.getItem(
        `${key}_${CACHE_VERSION}`
      );

    if (!cached) return false;

    const parsed =
      JSON.parse(
        cached
      );

    if (
      !parsed ||
      !Array.isArray(parsed.data)
    ) {
      return false;
    }

    renderFunction(
      parsed.data
    );
    return true;
  } catch (error) {
    console.warn(
      'Could not read cache:',
      error
    );
    return false;
  }
}

/* ============================================================================
BUTTON LOADER
============================================================================ */
function setLoadingState(
  button,
  isLoading,
  loadingText = 'Processing...'
) {
  if (!button) return;

  let btnText =
    button.querySelector(
      '.btn-text'
    );

  let spinner =
    button.querySelector(
      '.spinner'
    );

  if (isLoading) {
    /*
     * Store original text only once.
     */
    if (
      !button.dataset.originalText
    ) {
      if (btnText) {
        button.dataset.originalText =
          btnText.textContent;
      } else {
        button.dataset.originalText =
          button.innerHTML;
      }
    }

    button.disabled =
      true;

    button.setAttribute(
      'aria-busy',
      'true'
    );

    if (!spinner) {
      spinner =
        document.createElement(
          'span'
        );
      spinner.className =
        'spinner';

      /*
       * Insert spinner before text.
       */
      button.prepend(
        spinner
      );
    }

    spinner.style.display =
      'inline-block';

    if (btnText) {
      btnText.textContent =
        loadingText;
    }
  } else {
    button.disabled =
      false;

    button.removeAttribute(
      'aria-busy'
    );

    if (spinner) {
      spinner.style.display =
        'none';
    }

    if (
      btnText &&
      button.dataset.originalText
    ) {
      btnText.textContent =
        button.dataset.originalText;
    }

    /*
     * Remove the saved text so the next loading
     * cycle stores the correct current button text.
     */
    delete button.dataset.originalText;
  }
}

/* ============================================================================
API REQUEST ENGINE
============================================================================ */

/**
 * postData()
 *
 * Central API engine for the entire website.
 *
 * Features:
 * - Always uses the latest server response.
 * - Browser cache is bypassed for API calls.
 * - Timeout protection.
 * - Safe JSON handling.
 * - Preserves the existing Google Apps Script API.
 * - No backend changes required.
 */
async function postData(
  data,
  options = {}
) {
  const cacheMode =
    options.cacheMode ||
    'no-store';

  const controller =
    new AbortController();

  const timeoutId =
    setTimeout(
      () => {
        controller.abort();
      },
      options.timeout ||
      API_TIMEOUT
    );

  try {
    const response =
      await fetch(
        API_URL,
        {
          method:
            'POST',
          headers: {
            /*
             * Keep this exactly as text/plain.
             *
             * This works well with Google Apps Script
             * and avoids unnecessary CORS preflight behavior.
             */
            'Content-Type':
              'text/plain;charset=utf-8'
          },
          body:
            JSON.stringify(
              data
            ),
          /*
           * Important:
           *
           * API responses should not be reused from an
           * old browser cache.
           */
          cache:
            cacheMode,
          signal:
            controller.signal
        }
      );

    if (!response.ok) {
      throw new Error(
        `API request failed with status ${response.status}`
      );
    }

    const text =
      await response.text();

    /*
     * Protect the application from malformed responses.
     */
    if (!text) {
      throw new Error(
        'Empty response from backend.'
      );
    }

    let result;

    try {
      result =
        JSON.parse(
          text
        );
    } catch (jsonError) {
      console.error(
        'Invalid JSON returned by API:',
        text
      );
      throw new Error(
        'Invalid response received from backend.'
      );
    }

    return result;
  } catch (err) {
    if (
      err.name ===
      'AbortError'
    ) {
      console.error(
        'API request timed out.'
      );
      return {
        status:
          'error',
        message:
          'The server is taking too long to respond. Please try again.'
      };
    }

    console.error(
      'API Request Error:',
      err
    );

    return {
      status:
        'error',
      message:
        'Unable to connect to backend engine.'
    };
  } finally {
    clearTimeout(
      timeoutId
    );
  }
}
