/**
 * Shared UI Controller for Virtual Labs (Carry Select Adder)
 * Handles mobile/popup navigation drawer, 5-star rating display & Rate Me modal,
 * Report a Bug modal, and shared helper utilities.
 */
(function (global) {
  'use strict';

  const STORAGE_RATING_KEY = 'csa_vlabs_user_rating';
  const STORAGE_BUGS_KEY = 'csa_vlabs_bug_reports';

  function getSavedRating() {
    try {
      const val = Number(localStorage.getItem(STORAGE_RATING_KEY));
      if (val >= 1 && val <= 5) return val;
    } catch (e) { /* ignore */ }
    return 4.5; // Default display matching reference screenshot
  }

  function renderHeaderStars(container, ratingVal) {
    if (!container) return;
    const fullCount = Math.floor(ratingVal);
    const hasHalf = ratingVal - fullCount >= 0.5;
    let html = '<div class="header-stars" title="Experiment Rating: ' + ratingVal + ' / 5">';
    for (let i = 1; i <= 5; i++) {
      if (i <= fullCount) {
        html += '<span class="header-star"><svg viewBox="0 0 24 24" width="22" height="22"><path fill="#f5c518" d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg></span>';
      } else if (i === fullCount + 1 && hasHalf) {
        html += '<span class="header-star"><svg viewBox="0 0 24 24" width="22" height="22"><defs><linearGradient id="halfStarGrad"><stop offset="50%" stop-color="#f5c518"/><stop offset="50%" stop-color="#ffffff"/></linearGradient></defs><path fill="url(#halfStarGrad)" stroke="#f5c518" stroke-width="1.4" d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg></span>';
      } else {
        html += '<span class="header-star"><svg viewBox="0 0 24 24" width="22" height="22"><path fill="#ffffff" stroke="#f5c518" stroke-width="1.5" d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg></span>';
      }
    }
    html += '</div>';
    container.innerHTML = html;
  }

  function ensureModals() {
    if (document.getElementById('vlRateModal')) return;

    const modalsHtml = `
      <div class="vl-modal-backdrop" id="vlRateModal" role="dialog" aria-modal="true" aria-labelledby="vlRateTitle">
        <div class="vl-modal-card">
          <div class="vl-modal-head">
            <h3 id="vlRateTitle">Rate This Experiment</h3>
            <button type="button" class="modal-close-btn" data-close-modal="vlRateModal" aria-label="Close">&times;</button>
          </div>
          <div class="vl-modal-body">
            <p style="margin-top:0;">How helpful was the <strong>Carry Select Adder</strong> Virtual Lab?</p>
            <div class="feedback-stars" id="modalRateStars" style="margin-bottom:14px;">
              <button type="button" class="feedback-star-btn active" data-star="1">&#9733;</button>
              <button type="button" class="feedback-star-btn active" data-star="2">&#9733;</button>
              <button type="button" class="feedback-star-btn active" data-star="3">&#9733;</button>
              <button type="button" class="feedback-star-btn active" data-star="4">&#9733;</button>
              <button type="button" class="feedback-star-btn active" data-star="5">&#9733;</button>
            </div>
            <div class="vl-form-group">
              <label for="rateComment">Optional Comment</label>
              <textarea id="rateComment" class="vl-textarea" rows="3" placeholder="Share your experience with this virtual lab..."></textarea>
            </div>
            <div id="rateStatusMsg" style="margin-bottom:10px;font-weight:600;color:#1e7e34;"></div>
            <div style="display:flex;gap:10px;justify-content:flex-end;">
              <button type="button" class="vl-btn vl-btn-secondary" data-close-modal="vlRateModal">Cancel</button>
              <button type="button" class="vl-btn vl-btn-primary" id="submitRateBtn">Submit Rating</button>
            </div>
          </div>
        </div>
      </div>

      <div class="vl-modal-backdrop" id="vlBugModal" role="dialog" aria-modal="true" aria-labelledby="vlBugTitle">
        <div class="vl-modal-card">
          <div class="vl-modal-head">
            <h3 id="vlBugTitle">Report a Bug — Carry Select Adder</h3>
            <button type="button" class="modal-close-btn" data-close-modal="vlBugModal" aria-label="Close">&times;</button>
          </div>
          <div class="vl-modal-body">
            <div class="local-storage-badge">Offline Mode: Bug reports are saved locally in your browser.</div>
            <div class="vl-form-group">
              <label for="bugCategory">Issue Category</label>
              <select id="bugCategory" class="vl-select">
                <option value="Simulation Not Working">Simulation Not Working</option>
                <option value="Incorrect Results/Observations">Incorrect Results / Observations</option>
                <option value="Insufficient/Incorrect Instructions">Insufficient / Incorrect Instructions</option>
                <option value="Quiz / Assessment Issue">Quiz / Assessment Issue</option>
                <option value="Content Not Visible">Content Not Visible</option>
              </select>
            </div>
            <div class="vl-form-group">
              <label for="bugDescription">Describe the Issue</label>
              <textarea id="bugDescription" class="vl-textarea" rows="3" placeholder="Please describe what happened and which page/step you were on..."></textarea>
            </div>
            <div id="bugStatusMsg" style="margin-bottom:10px;font-weight:600;"></div>
            <div style="display:flex;gap:10px;justify-content:flex-end;">
              <button type="button" class="vl-btn vl-btn-secondary" data-close-modal="vlBugModal">Close</button>
              <button type="button" class="vl-btn vl-btn-primary" id="submitBugBtn">Submit Report</button>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalsHtml);

    let chosenStars = 5;
    const starBtns = document.querySelectorAll('#modalRateStars .feedback-star-btn');
    starBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        chosenStars = Number(btn.getAttribute('data-star'));
        starBtns.forEach((b) => {
          b.classList.toggle('active', Number(b.getAttribute('data-star')) <= chosenStars);
        });
      });
    });

    document.getElementById('submitRateBtn').addEventListener('click', () => {
      try {
        localStorage.setItem(STORAGE_RATING_KEY, String(chosenStars));
      } catch (e) { /* ignore */ }
      renderHeaderStars(document.getElementById('headerStarsDisplay'), chosenStars);
      document.getElementById('rateStatusMsg').textContent =
        'Thank you! Rating (' + chosenStars + '/5) saved locally.';
      setTimeout(() => {
        document.getElementById('vlRateModal').classList.remove('open');
        document.getElementById('rateStatusMsg').textContent = '';
      }, 900);
    });

    document.getElementById('submitBugBtn').addEventListener('click', () => {
      const cat = document.getElementById('bugCategory').value;
      const desc = document.getElementById('bugDescription').value.trim();
      const msg = document.getElementById('bugStatusMsg');
      if (!desc) {
        msg.style.color = '#dc3545';
        msg.textContent = 'Please enter a brief description of the issue.';
        return;
      }
      try {
        const list = JSON.parse(localStorage.getItem(STORAGE_BUGS_KEY) || '[]');
        list.push({
          category: cat,
          description: desc,
          page: window.location.pathname.split('/').pop() || 'index.html',
          timestamp: new Date().toISOString()
        });
        localStorage.setItem(STORAGE_BUGS_KEY, JSON.stringify(list));
      } catch (e) { /* ignore */ }
      msg.style.color = '#1e7e34';
      msg.textContent = 'Bug report saved locally. Thank you for helping improve this lab!';
      document.getElementById('bugDescription').value = '';
    });

    document.querySelectorAll('[data-close-modal]').forEach((el) => {
      el.addEventListener('click', () => {
        const target = document.getElementById(el.getAttribute('data-close-modal'));
        if (target) target.classList.remove('open');
      });
    });

    document.querySelectorAll('.vl-modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.classList.remove('open');
      });
    });
  }

  function initHeaderAndNav() {
    ensureModals();

    const starsDisplay = document.getElementById('headerStarsDisplay');
    renderHeaderStars(starsDisplay, getSavedRating());

    if (starsDisplay) {
      starsDisplay.addEventListener('click', () => {
        document.getElementById('vlRateModal').classList.add('open');
      });
    }

    const rateBtn = document.getElementById('rateMeBtn');
    if (rateBtn) {
      rateBtn.addEventListener('click', () => {
        document.getElementById('vlRateModal').classList.add('open');
      });
    }

    const bugBtn = document.getElementById('reportBugBtn');
    if (bugBtn) {
      bugBtn.addEventListener('click', () => {
        document.getElementById('vlBugModal').classList.add('open');
      });
    }

    const drawer = document.getElementById('popupMenu');
    const toggleBtn = document.getElementById('sidebarToggleBtn');
    const closeDrawerBtn = document.getElementById('closeDrawerBtn');

    if (toggleBtn && drawer) {
      toggleBtn.addEventListener('click', () => {
        drawer.classList.toggle('open');
      });
    }
    if (closeDrawerBtn && drawer) {
      closeDrawerBtn.addEventListener('click', () => {
        drawer.classList.remove('open');
      });
    }
    if (drawer) {
      drawer.addEventListener('click', (e) => {
        if (e.target === drawer) drawer.classList.remove('open');
      });
    }
  }

  function triggerDownload(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  document.addEventListener('DOMContentLoaded', initHeaderAndNav);

  global.VLabUI = {
    triggerDownload
  };
})(window);
