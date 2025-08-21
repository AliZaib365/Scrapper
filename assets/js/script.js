  const urlsContainer = document.getElementById('urlsContainer');
  const urlRowTemplate = document.getElementById('urlRowTemplate');
  const addUrlBtn = document.getElementById('addUrlBtn');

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

  addUrlBtn.onclick = () => addUrlRow();
  addUrlRow(true);

  document.getElementById('streamForm').onsubmit = function (e) {
      e.preventDefault();
      const name = document.getElementById('nameInput').value;
      // Validate all URLs before submission
      const urlInputs = Array.from(document.querySelectorAll('.url-input'));
      for (const input of urlInputs) {
          if (!input.checkValidity()) {
              input.reportValidity();
              return;
          }
      }
      const urls = urlInputs.map(input => input.value);

      var data = JSON.stringify({ name, urls }, null, 2);

      fetch('/scrape', {
          method: 'POST',
          headers: {
              'Content-Type': 'application/json'
          },
          body: data
      })
          .then(response => response.json())
          .then(data => {
              console.log('Success:', data);
              alert('Scraping request sent successfully!');
          })
          .catch((error) => {
              console.error('Error:', error);
              alert('An error occurred while sending the scraping request.');
          });
  };