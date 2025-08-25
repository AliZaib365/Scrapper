  const urlsContainer = document.getElementById('urlsContainer');
    const urlRowTemplate = document.getElementById('urlRowTemplate');
    const addUrlBtn = document.getElementById('addUrlBtn');
    const loadingOverlay = document.getElementById('loadingOverlay');
    const statusMessage = document.getElementById('statusMessage');
    const submitBtn = document.getElementById('createBtn');

    function setSubmitting(isSubmitting) {
      submitBtn.disabled = isSubmitting;
      if (isSubmitting) {
        submitBtn.dataset.originalText = submitBtn.innerHTML;
        submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Processing...';
      } else {
        submitBtn.innerHTML = submitBtn.dataset.originalText || '<i class="fas fa-download"></i> Start Scraping';
      }
    }

    let currentProgressInterval = null;

    function addUrlRow(isInitial = false) {
      const row = urlRowTemplate.content.cloneNode(true);
      const removeBtn = row.querySelector('.remove-btn');
      if (isInitial) {
        removeBtn.disabled = true;
        removeBtn.title = "Cannot remove the first URL field";
      }
      removeBtn.onclick = function () {
        if (urlsContainer.children.length > 1 && !removeBtn.disabled) {
          this.parentElement.remove();
          updateUrlLabels();
          enforceFirstRowCannotBeRemoved();
        }
      };
      urlsContainer.appendChild(row);
      updateUrlLabels();
      enforceFirstRowCannotBeRemoved();
    }

    function updateUrlLabels() {
      Array.from(urlsContainer.children).forEach((row, idx) => {
        row.querySelector('.url-label').textContent = `${idx + 1}.`;
      });
    }

    function enforceFirstRowCannotBeRemoved() {
      const rows = Array.from(urlsContainer.children);
      rows.forEach((row, idx) => {
        const btn = row.querySelector('.remove-btn');
        if (rows.length === 1 && idx === 0) {
          btn.disabled = true;
          btn.title = "Cannot remove the only URL field";
        } else if (idx === 0 && rows.length > 1) {
          btn.disabled = false;
          btn.title = "";
        }
      });
    }

    function showLoading() {
      loadingOverlay.style.display = "flex";
    }

    function hideLoading() {
      loadingOverlay.style.display = "none";
    }

    function showMessage(type, text) {
      statusMessage.className = "show " + type;
      statusMessage.textContent = text;
      statusMessage.style.display = "block";

      setTimeout(() => {
        statusMessage.classList.remove("show");
        setTimeout(() => {
          statusMessage.style.display = "none";
        }, 400);
      }, 4000);
    }

    function resetForm() {
      document.getElementById('streamForm').reset();
      urlsContainer.innerHTML = "";
      addUrlRow(true);
    }

    addUrlBtn.onclick = () => addUrlRow();
    addUrlRow(true);

    // Add close button functionality
    document.getElementById('closeProgressBtn').onclick = function() {
      document.getElementById('progressSection').style.display = 'none';
    };

    document.getElementById('streamForm').onsubmit = function (e) {
      e.preventDefault();

      const name = document.getElementById('nameInput').value;
      const urlInputs = Array.from(document.querySelectorAll('.url-input'));

      for (const input of urlInputs) {
        if (!input.checkValidity()) {
          input.reportValidity();
          return;
        }
      }

      const urls = urlInputs.map(input => input.value);
      const data = JSON.stringify({ name, urls }, null, 2);

      statusMessage.style.display = "none";
      
      // Show progress section
      document.getElementById('progressSection').style.display = 'block';
      
      // Reset progress
      resetProgress();

      // If a previous tracker is running, stop it
      if (currentProgressInterval) {
        clearInterval(currentProgressInterval);
        currentProgressInterval = null;
      }

      // Submit the form and start progress tracking
      setSubmitting(true);
      fetch('/scrape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: data
      })
      .then(response => response.json())
      .then(data => {
        if (data.error) {
          showMessage("error", "❌ " + data.error);
          setSubmitting(false);
          return;
        }
        
        // Start progress tracking
        if (data.sessionId) {
          trackProgress(data.sessionId);
        } else {
          setSubmitting(false);
        }
      })
      .catch((error) => {
        console.error('Error:', error);
        showMessage("error", "⚠️ An error occurred while sending the scraping request.");
        setSubmitting(false);
      });
    };

    function trackProgress(sessionId) {
      let consecutiveErrors = 0;
      let hasShownErrorToast = false;
      // Clear any previous interval
      if (currentProgressInterval) {
        clearInterval(currentProgressInterval);
      }
      currentProgressInterval = setInterval(async () => {
        try {
          const response = await fetch(`/scrape/progress/${sessionId}`);
          if (!response.ok) {
            // Stop polling on 404 (session gone) without spamming errors
            if (response.status === 404) {
              clearInterval(currentProgressInterval);
              currentProgressInterval = null;
              setSubmitting(false);
              return;
            }
            consecutiveErrors++;
            if (consecutiveErrors >= 3) {
              clearInterval(currentProgressInterval);
              currentProgressInterval = null;
              if (!hasShownErrorToast) {
                showMessage("error", "❌ Lost connection while getting progress.");
                hasShownErrorToast = true;
              }
              setSubmitting(false);
            }
            return;
          }
          
          // Successful response resets error counter
          consecutiveErrors = 0;
          const progress = await response.json();
          updateProgress(progress);
          
          // Check if completed or error
          if (progress.status === 'Completed' || progress.status === 'Error') {
            clearInterval(currentProgressInterval);
            currentProgressInterval = null;
            
            if (progress.status === 'Completed') {
              showMessage("success", "✅ Scraping & download completed!");
              resetForm();
              document.getElementById('currentStatus').textContent = 'Completed';
              document.getElementById('currentStatus').className = 'progress-status completed';
              setSubmitting(false);
            } else {
              if (!hasShownErrorToast) {
                showMessage("error", "❌ Processing failed");
                hasShownErrorToast = true;
              }
              document.getElementById('currentStatus').textContent = 'Error';
              document.getElementById('currentStatus').className = 'progress-status error';
              setSubmitting(false);
            }
          }
        } catch (error) {
          // Network/parse error: backoff and eventually stop
          consecutiveErrors++;
          if (consecutiveErrors >= 3) {
            clearInterval(currentProgressInterval);
            currentProgressInterval = null;
            if (!hasShownErrorToast) {
              showMessage("error", "⚠️ Connection error while tracking progress.");
              hasShownErrorToast = true;
            }
            setSubmitting(false);
          }
        }
      }, 1000); // Poll every second
    }

    function resetProgress() {
      document.getElementById('urlsProcessed').textContent = '0 / 0';
      document.getElementById('filesDownloaded').textContent = '0';
      const videosMutedEl = document.getElementById('videosMuted');
      if (videosMutedEl) videosMutedEl.textContent = '0';
      const totalImagesEl = document.getElementById('totalImages');
      const totalVideosEl = document.getElementById('totalVideos');
      if (totalImagesEl) totalImagesEl.textContent = '0';
      if (totalVideosEl) totalVideosEl.textContent = '0';
      document.getElementById('currentStatus').textContent = 'Processing...';
      document.getElementById('currentStatus').className = 'progress-status processing';
      document.getElementById('scrapingProgress').style.width = '0%';
      document.getElementById('scrapingText').textContent = '0%';
      document.getElementById('downloadProgress').style.width = '0%';
      document.getElementById('downloadText').textContent = '0%';
      const muteProgress = document.getElementById('muteProgress');
      const muteText = document.getElementById('muteText');
      if (muteProgress) muteProgress.style.width = '0%';
      if (muteText) muteText.textContent = '0%';
      document.getElementById('activityLog').innerHTML = '';
      const muteGroup = document.getElementById('muteProgress')?.closest('.progress-group');
      if (muteGroup) muteGroup.style.display = '';
    }

    function updateProgress(progress) {
      document.getElementById('urlsProcessed').textContent = `${progress.urlsProcessed} / ${progress.totalUrls}`;
      document.getElementById('filesDownloaded').textContent = progress.filesDownloaded;
      const videosMutedEl = document.getElementById('videosMuted');
      if (videosMutedEl) videosMutedEl.textContent = progress.videosMuted || 0;
      const totalImagesEl = document.getElementById('totalImages');
      const totalVideosEl = document.getElementById('totalVideos');
      if (totalImagesEl) totalImagesEl.textContent = progress.totalImages || 0;
      if (totalVideosEl) totalVideosEl.textContent = progress.totalVideos || 0;
      document.getElementById('currentStatus').textContent = progress.status;

      document.getElementById('scrapingProgress').style.width = `${progress.scrapingProgress}%`;
      document.getElementById('scrapingText').textContent = `${progress.scrapingProgress}%`;
      document.getElementById('downloadProgress').style.width = `${progress.downloadProgress}%`;
      document.getElementById('downloadText').textContent = `${progress.downloadProgress}%`;
      const muteProgress = document.getElementById('muteProgress');
      const muteText = document.getElementById('muteText');
      if (muteProgress) muteProgress.style.width = `${progress.muteProgress || 0}%`;
      if (muteText) muteText.textContent = `${progress.muteProgress || 0}%`;
      const muteGroup = document.getElementById('muteProgress')?.closest('.progress-group');
      if (muteGroup) muteGroup.style.display = progress.totalVideos === 0 ? 'none' : '';

      const activityLog = document.getElementById('activityLog');
      if (progress.activities && progress.activities.length > 0) {
        const latestActivity = progress.activities[progress.activities.length - 1];
        const logEntry = document.createElement('div');
        logEntry.className = `log-entry ${latestActivity.type}`;
        let iconClass = 'fas fa-info-circle';
        if (latestActivity.type === 'success') iconClass = 'fas fa-check-circle';
        if (latestActivity.type === 'error') iconClass = 'fas fa-exclamation-circle';
        if (latestActivity.type === 'warning') iconClass = 'fas fa-exclamation-triangle';
        logEntry.innerHTML = `<i class="${iconClass}"></i> [${new Date().toLocaleTimeString()}] ${latestActivity.message}`;
        activityLog.appendChild(logEntry);
        activityLog.scrollTop = activityLog.scrollHeight;
      }
    }