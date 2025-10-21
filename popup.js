// Global state
let currentDomain = '';
let captchaImageWrapper = null;
let captchaInput = null;
let captchaSection = null;
let refreshCaptchaBtn = null;

// Initialize popup
document.addEventListener('DOMContentLoaded', async () => {
     // Get elements
     captchaImageWrapper = document.getElementById('captchaImageWrapper');
     captchaInput = document.getElementById('captchaInput');
     captchaSection = document.getElementById('captchaSection');
     refreshCaptchaBtn = document.getElementById('refreshCaptchaBtn');

     // Load captcha state
     await loadCaptchaFromStorage();

     // Get current domain
     await loadCurrentDomain();

     // Setup tab navigation
     setupTabs();

     // Setup button handlers
     setupButtonHandlers();

     // Setup refresh captcha
     refreshCaptchaBtn.addEventListener('click', handleRefreshCaptcha);

     // Load initial captcha if needed
     const state = getCaptchaState();
     if (state.shouldShow) {
          if (!state.image) {
               await handleLoadCaptcha();
          } else {
               displayCaptcha(state.image);
               captchaSection.style.display = 'block';
          }
     }
});

// Load current domain from active tab
async function loadCurrentDomain() {
     try {
          const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

          if (tab && tab.url) {
               const url = new URL(tab.url);
               currentDomain = url.hostname;
               document.getElementById('domainDisplay').textContent = currentDomain;
          } else {
               document.getElementById('domainDisplay').textContent = 'Unable to detect domain';
          }
     } catch (err) {
          console.error('Failed to get current domain:', err);
          document.getElementById('domainDisplay').textContent = 'Error loading domain';
     }
}

// Setup tab navigation
function setupTabs() {
     const tabBtns = document.querySelectorAll('.tab-btn');
     const tabPanels = document.querySelectorAll('.tab-panel');

     tabBtns.forEach(btn => {
          btn.addEventListener('click', () => {
               // Remove active class from all tabs and panels
               tabBtns.forEach(b => b.classList.remove('active'));
               tabPanels.forEach(p => p.classList.remove('active'));

               // Add active class to clicked tab and corresponding panel
               btn.classList.add('active');
               const tabName = btn.getAttribute('data-tab');
               document.getElementById(`${tabName}-panel`).classList.add('active');
          });
     });
}

// Setup button handlers
function setupButtonHandlers() {
     document.getElementById('checkSpfBtn').addEventListener('click', () => checkRecord('spf'));
     document.getElementById('checkDkimBtn').addEventListener('click', () => checkRecord('dkim'));
     document.getElementById('checkDmarcBtn').addEventListener('click', () => checkRecord('dmarc'));
     document.getElementById('checkMxBtn').addEventListener('click', () => checkRecord('mx'));
}

// Load captcha
async function handleLoadCaptcha() {
     try {
          captchaImageWrapper.innerHTML = '<div class="captcha-loading">Loading captcha...</div>';
          captchaSection.style.display = 'block';

          const state = await loadNewCaptcha();
          displayCaptcha(state.image);
     } catch (err) {
          captchaImageWrapper.innerHTML = '<div class="captcha-loading" style="color: #991b1b;">Failed to load captcha</div>';
     }
}

// Refresh captcha
async function handleRefreshCaptcha() {
     refreshCaptchaBtn.disabled = true;
     captchaInput.value = '';

     try {
          const state = await refreshCaptcha();
          displayCaptcha(state.image);
     } catch (err) {
          captchaImageWrapper.innerHTML = '<div class="captcha-loading" style="color: #991b1b;">Failed to refresh captcha</div>';
     } finally {
          refreshCaptchaBtn.disabled = false;
     }
}

// Display captcha image
function displayCaptcha(svgImage) {
     if (svgImage) {
          captchaImageWrapper.innerHTML = svgImage;
          captchaSection.style.display = 'block';
     }
}

// Check record
async function checkRecord(type) {
     const btn = document.getElementById(`check${capitalizeFirst(type)}Btn`);
     const resultContainer = document.getElementById(`${type}Result`);

     if (!currentDomain) {
          displayError(resultContainer, 'Unable to detect domain from current tab');
          return;
     }

     // Check if captcha is needed
     const state = getCaptchaState();
     if (state.shouldShow && !captchaInput.value.trim()) {
          if (!state.image) {
               await handleLoadCaptcha();
          } else {
               captchaSection.style.display = 'block';
          }
          displayError(resultContainer, 'Please complete the captcha verification');
          return;
     }

     // Disable button and show loading
     btn.disabled = true;
     btn.classList.add('loading');
     resultContainer.innerHTML = '';

     try {
          let data;
          const params = {
               domain: currentDomain,
               captchaProbe: captchaState.probe,
               captchaText: captchaInput.value.trim()
          };

          switch (type) {
               case 'spf':
                    data = await checkSpf(params);
                    break;
               case 'dkim':
                    const selector = document.getElementById('dkimSelector').value.trim() || 'default';
                    data = await checkDkim({ ...params, selector });
                    break;
               case 'dmarc':
                    data = await checkDmarc(params);
                    break;
               case 'mx':
                    data = await checkMx(params);
                    break;
          }

          // Log the full response
          console.log('=== Full API Response ===');
          console.log('Type:', type);
          console.log('Full data:', data);
          console.log('data.result:', data.result);
          console.log('data.result.valid:', data.result?.valid);
          console.log('========================');

          // Mark captcha as solved
          await markCaptchaSolved();
          captchaInput.value = '';
          captchaSection.style.display = 'none';

          // Display results
          displayResult(resultContainer, type, data.result);

     } catch (err) {
          console.error(`Error checking ${type}:`, err);

          if (err.status === 401) {
               // Captcha failed, refresh it
               await handleRefreshCaptcha();
               displayError(resultContainer, 'Captcha verification failed. Please try again.');
          } else {
               displayError(resultContainer, err.message || 'Failed to check record. Please try again.');
          }
     } finally {
          btn.disabled = false;
          btn.classList.remove('loading');
     }
}

// Display result
function displayResult(container, type, result) {
     console.log('=== displayResult called ===');
     console.log('Type:', type);
     console.log('Result object:', result);
     console.log('result.valid:', result.valid);
     console.log('result.score:', result.score);
     console.log('result.record:', result.record);
     console.log('result.rawRecord:', result.rawRecord);
     console.log('==========================');

     let html = '<table class="result-table">';

     // Status - If there's a score, record was found
     // Otherwise use backend's valid field
     let isValid;

     if (result.score) {
          // If backend returned a score, the record was definitely found
          isValid = true;
          console.log('✅ Has score - marking as Found');
     } else if (result.valid !== undefined && result.valid !== null) {
          // Use backend's explicit valid field
          isValid = result.valid === true;
          console.log('Using backend valid field:', isValid);
     } else {
          // Fallback: check if we have actual data
          switch (type) {
               case 'spf':
                    isValid = !!(result.rawRecord || result.record || result.policy || result.lookups !== undefined);
                    break;
               case 'dkim':
                    // DKIM uses rawRecord, not record
                    isValid = !!((result.rawRecord || result.record) && result.selector);
                    break;
               case 'dmarc':
                    // DMARC might use rawRecord too
                    isValid = !!(result.rawRecord || result.record || result.policy || result.checkedRecord);
                    break;
               case 'mx':
                    isValid = !!(result.records && result.records.length > 0);
                    break;
               default:
                    isValid = false;
          }
          console.log('Using fallback logic - isValid:', isValid);
     }

     console.log('Final isValid:', isValid);

     const statusBadge = isValid
          ? '<span class="status-badge success">Found</span>'
          : '<span class="status-badge error">Not Found</span>';

     html += `<tr><td>Status</td><td>${statusBadge}</td></tr>`;

     // Domain
     html += `<tr><td>Domain</td><td>${escapeHtml(result.domain || currentDomain)}</td></tr>`;

     // Type-specific fields - Display rawRecord OR record
     switch (type) {
          case 'spf':
               const spfRecord = result.rawRecord || result.record;
               if (spfRecord) {
                    html += `<tr><td>Record</td><td><span class="record-value">${escapeHtml(spfRecord)}</span></td></tr>`;
               }
               if (result.policy) {
                    html += `<tr><td>Policy</td><td>${escapeHtml(result.policy)}</td></tr>`;
               }
               if (result.lookups !== undefined) {
                    html += `<tr><td>DNS Lookups</td><td>${result.lookups}${result.lookups > 10 ? ' <span style="color: #d97706;">(⚠️ Exceeds limit)</span>' : ''}</td></tr>`;
               }
               break;

          case 'dkim':
               if (result.selector) {
                    html += `<tr><td>Selector</td><td>${escapeHtml(result.selector)}</td></tr>`;
               }
               const dkimRecord = result.rawRecord || result.record;
               if (dkimRecord) {
                    html += `<tr><td>Record</td><td><span class="record-value">${escapeHtml(dkimRecord)}</span></td></tr>`;
               }
               break;

          case 'dmarc':
               if (result.checkedRecord) {
                    html += `<tr><td>Checked Record</td><td>${escapeHtml(result.checkedRecord)}</td></tr>`;
               }
               const dmarcRecord = result.rawRecord || result.record;
               if (dmarcRecord) {
                    html += `<tr><td>Record</td><td><span class="record-value">${escapeHtml(dmarcRecord)}</span></td></tr>`;
               }
               if (result.policy) {
                    html += `<tr><td>Policy</td><td>${escapeHtml(result.policy)}</td></tr>`;
               }
               break;

          case 'mx':
               if (result.records && result.records.length > 0) {
                    html += `<tr><td>Records Found</td><td>${result.records.length}</td></tr>`;
                    html += `<tr><td>Mail Servers</td><td>`;
                    result.records.forEach((record, index) => {
                         html += `${index > 0 ? '<br>' : ''}Priority ${record.priority}: ${escapeHtml(record.exchange)}`;
                    });
                    html += `</td></tr>`;
               }
               break;
     }

     // Score
     if (result.score) {
          const scoreBadge = `<span class="score-badge">${result.score.value}/${result.score.outOf} (${escapeHtml(result.score.level)})</span>`;
          html += `<tr><td>Security Score</td><td>${scoreBadge}</td></tr>`;
     }

     html += '</table>';

     // View More button
     const toolUrl = getToolUrl(type, currentDomain);
     html += `<a href="${toolUrl}" target="_blank" class="view-more-btn">View Full Details on BlueFox.email →</a>`;

     container.innerHTML = html;
}


// Display error
function displayError(container, message) {
     container.innerHTML = `<div class="error-message">${escapeHtml(message)}</div>`;
}

// Get tool URL with domain query param
function getToolUrl(type, domain) {
     const baseUrl = 'https://bluefox.email/tools/deliverability';

     const toolPaths = {
          'spf': '/spf-checker',
          'dkim': '/dkim-checker',
          'dmarc': '/dmarc-checker',
          'mx': '/mx-checker'
     };

     const path = toolPaths[type] || '';
     return `${baseUrl}${path}?domain=${encodeURIComponent(domain)}`;
}

// Helper functions
function capitalizeFirst(str) {
     return str.charAt(0).toUpperCase() + str.slice(1);
}

function escapeHtml(text) {
     const div = document.createElement('div');
     div.textContent = text;
     return div.innerHTML;
}
