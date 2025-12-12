// public/js/main.js
document.addEventListener('DOMContentLoaded', function () {
  const form = document.getElementById('scanForm');
  const startBtn = document.getElementById('startBtn');
  const exampleBtn = document.getElementById('exampleBtn');
  const copyOptions = document.getElementById('copyOptions');
  const downloadBtn = document.getElementById('downloadBtn');

  if (form && startBtn) {
    form.addEventListener('submit', function () {
      startBtn.disabled = true;
      startBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Scanning...';
    });
  }

  if (exampleBtn) {
    exampleBtn.addEventListener('click', function () {
      document.getElementById('target').value = '192.168.1.0/28';
      document.getElementById('ports').value = '22,80,443';
      document.getElementById('concurrency').value = '200';
      document.getElementById('timeout').value = '1500';
      document.getElementById('delayMin').value = '10';
      document.getElementById('delayMax').value = '80';
    });
  }

  if (copyOptions) {
    copyOptions.addEventListener('click', function () {
      const optionsPre = document.getElementById('optionsJson');
      if (!optionsPre) return;
      navigator.clipboard.writeText(optionsPre.textContent).then(() => {
        copyOptions.classList.remove('btn-outline-secondary');
        copyOptions.classList.add('btn-success');
        setTimeout(() => {
          copyOptions.classList.remove('btn-success');
          copyOptions.classList.add('btn-outline-secondary');
        }, 1200);
      }).catch(() => {
        alert('Copy failed');
      });
    });
  }

  if (downloadBtn) {
    downloadBtn.addEventListener('click', function (e) {
      e.preventDefault();
      const resultEl = document.getElementById('resultJson');
      if (!resultEl) return;
      const data = resultEl.textContent;
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'scan-result.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    });
  }

  // View raw banner modal handler
  document.querySelectorAll('.view-raw-btn').forEach(btn => {
    btn.addEventListener('click', function () {
      const row = btn.closest('tr');
      if (!row) return;
      const pre = row.querySelector('.raw-banner');
      if (!pre) return;
      const content = pre.textContent || pre.innerText || '';
      const modalEl = document.getElementById('rawBannerModal');
      const modalContent = document.getElementById('rawBannerModalContent');
      if (!modalEl || !modalContent) return;
      modalContent.textContent = content;
      const bsModal = new bootstrap.Modal(modalEl);
      bsModal.show();
    });
  });

  // filter toggle: show only open ports
  const filterOpenOnly = document.getElementById('filterOpenOnly');
  if (filterOpenOnly) {
    filterOpenOnly.addEventListener('change', function () {
      const showOpenOnly = filterOpenOnly.checked;
      document.querySelectorAll('.results-table tbody tr').forEach(function (tr) {
        const status = tr.getAttribute('data-status');
        if (showOpenOnly) {
          if (status !== 'open') tr.style.display = 'none';
        } else {
          tr.style.display = '';
        }
      });
    });
  }
});
