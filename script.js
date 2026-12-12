var BILL_KEY = 'prb';
var LIST_KEY = 'prb_bills';
var ACTIVE_KEY = 'prb_active';
var BASE_TITLE = document.title;

var $ = function (i) {
  return document.getElementById(i);
};

var activeBillId = '';
var lastDeleted = null;
var toastTimer = null;
var saveStatusTimer = null;

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function parseNum(s) {
  var t = String(s || '').replace(/,/g, '').trim();
  if (!t || !/^-?\d*(\.\d+)?$/.test(t)) {
    return NaN;
  }
  var v = parseFloat(t);
  return isFinite(v) ? v : NaN;
}

function fit(t) {
  t.style.height = 'auto';
  t.style.height = t.scrollHeight + 'px';
}

function getRowFields(tr) {
  return tr.querySelectorAll('input,textarea');
}

function getRowValues(tr) {
  return [].map.call(getRowFields(tr), function (el) {
    return el.value;
  });
}

function refreshRowButtons() {
  var rows = $('rows').children;
  for (var i = 0; i < rows.length; i++) {
    var up = rows[i].querySelector('.mv-up');
    var dn = rows[i].querySelector('.mv-dn');
    if (up) {
      up.disabled = i === 0;
    }
    if (dn) {
      dn.disabled = i === rows.length - 1;
    }
  }
}

function showToast(message, undoHandler) {
  var toast = $('toast');
  clearTimeout(toastTimer);
  toast.innerHTML = '';
  var span = document.createElement('span');
  span.textContent = message;
  toast.appendChild(span);
  if (undoHandler) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'Undo';
    btn.onclick = function () {
      hideToast();
      undoHandler();
    };
    toast.appendChild(btn);
  }
  toast.hidden = false;
  toastTimer = setTimeout(hideToast, 6000);
}

function hideToast() {
  clearTimeout(toastTimer);
  $('toast').hidden = true;
}

function showSaveStatus(label) {
  var el = $('saveStatus');
  clearTimeout(saveStatusTimer);
  el.textContent = label || 'Saved';
  el.classList.add('show');
  saveStatusTimer = setTimeout(function () {
    el.classList.remove('show');
  }, 1800);
}

function add(r, index) {
  r = r || ['', '', '', '', '', '', '', ''];
  var tr = document.createElement('tr');
  var h =
    '<td class="s">' +
    '<div class="row-actions">' +
    '<button type="button" class="mv-up" title="Move row up">↑</button>' +
    '<button type="button" class="mv-dn" title="Move row down">↓</button>' +
    '<button type="button" class="ins" title="Insert row below">+</button>' +
    '<button type="button" class="dup" title="Duplicate row">⧉</button>' +
    '<button type="button" class="x" title="Delete row">×</button>' +
    '</div>' +
    '<input class="sec" placeholder="Section"><span class="sn"></span></td>' +
    '<td class="d"><textarea rows="1"></textarea></td>';
  for (var i = 2; i < 8; i++) {
    var mode = (i === 2 || i === 3 || i === 5 || i === 6 || i === 7) ? ' inputmode="decimal"' : '';
    h += '<td class="' + (i === 6 ? 'rt' : i === 7 ? 'a' : '') + '"><input' + mode + '></td>';
  }
  tr.innerHTML = h;
  var f = getRowFields(tr);
  for (i = 0; i < 8; i++) {
    f[i].value = r[i] || '';
  }

  tr.querySelector('.mv-up').onclick = function () {
    if (tr.previousElementSibling) {
      $('rows').insertBefore(tr, tr.previousElementSibling);
      refreshRowButtons();
      save();
    }
  };

  tr.querySelector('.mv-dn').onclick = function () {
    if (tr.nextElementSibling) {
      $('rows').insertBefore(tr.nextElementSibling, tr);
      refreshRowButtons();
      save();
    }
  };

  tr.querySelector('.ins').onclick = function () {
    var idx = Array.prototype.indexOf.call($('rows').children, tr) + 1;
    var created = add(null, idx);
    created.querySelector('textarea').focus();
    calc();
  };

  tr.querySelector('.dup').onclick = function () {
    var idx = Array.prototype.indexOf.call($('rows').children, tr) + 1;
    var created = add(getRowValues(tr), idx);
    created.querySelector('textarea').focus();
    calc();
  };

  tr.querySelector('.x').onclick = function () {
    var idx = Array.prototype.indexOf.call($('rows').children, tr);
    var values = getRowValues(tr);
    lastDeleted = { index: idx, values: values };
    tr.remove();
    refreshRowButtons();
    calc();
    showToast('Row deleted', function () {
      if (!lastDeleted) {
        return;
      }
      var targetIdx = Math.min(lastDeleted.index, $('rows').children.length);
      var restored = add(lastDeleted.values, targetIdx);
      lastDeleted = null;
      calc();
      restored.querySelector('textarea').focus();
    });
  };

  tr.addEventListener('input', function (e) {
    if (e.target.tagName === 'TEXTAREA') {
      fit(e.target);
    }
    calc();
  });

  var tbody = $('rows');
  if (typeof index === 'number' && index >= 0 && index < tbody.children.length) {
    tbody.insertBefore(tr, tbody.children[index]);
  } else {
    tbody.appendChild(tr);
  }
  refreshRowButtons();
  fit(tr.querySelector('textarea'));
  return tr;
}

function inr(n) {
  return n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

function words(n) {
  var a = 'One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen'.split(' '),
    t = 'Twenty Thirty Forty Fifty Sixty Seventy Eighty Ninety'.split(' ');

  function two(x) {
    return x < 20 ? a[x - 1] : t[Math.floor(x / 10) - 2] + (x % 10 ? ' ' + a[x % 10 - 1] : '');
  }

  function th(x) {
    var s = '';
    if (x > 99) {
      s = a[Math.floor(x / 100) - 1] + ' Hundred';
      x %= 100;
      if (x) {
        s += ' ';
      }
    }
    return s + (x ? two(x) : '');
  }

  function indianInt(x) {
    if (x <= 0) {
      return '';
    }
    var p = [];
    var q = Math.floor(x / 1e7);
    if (q) {
      p.push(indianInt(q) + ' Crore');
      x -= q * 1e7;
    }
    q = Math.floor(x / 1e5);
    if (q) {
      p.push(two(q) + ' Lakh');
      x -= q * 1e5;
    }
    q = Math.floor(x / 1e3);
    if (q) {
      p.push(two(q) + ' Thousand');
      x -= q * 1e3;
    }
    if (x) {
      p.push(th(x));
    }
    return p.join(' ');
  }

  var totalPaise = Math.round((n + Number.EPSILON) * 100);
  if (totalPaise <= 0) {
    return '';
  }
  var rupees = Math.floor(totalPaise / 100);
  var paise = totalPaise % 100;
  var out = [];
  if (rupees > 0) {
    out.push(indianInt(rupees) + (rupees === 1 ? ' Rupee' : ' Rupees'));
  }
  if (paise > 0) {
    out.push(two(paise) + (paise === 1 ? ' Paisa' : ' Paise'));
  }
  return out.join(' and ') + ' Only';
}

function calc() {
  var s = 0;
  [].forEach.call(document.querySelectorAll('td.a input'), function (i) {
    s += parseNum(i.value) || 0;
  });
  s = round2(s);
  $('gt').textContent = inr(s);
  $('wd').textContent = words(s);
  save();
}

function getBillState() {
  var r = [].map.call($('rows').children, getRowValues);
  return {
    c: $('cl').value,
    b: $('bn').value,
    d: $('dt').value,
    r: r
  };
}

function calcRowsTotal(rows) {
  var s = 0;
  (rows || []).forEach(function (row) {
    s += parseNum(row && row[7]) || 0;
  });
  return round2(s);
}

function save() {
  try {
    localStorage.setItem(BILL_KEY, JSON.stringify(getBillState()));
  } catch (e) {}
}

function saveToBillsList(showToastMsg) {
  var state = getBillState();
  if (!activeBillId && !hasFormedContent(state)) {
    if (showToastMsg) {
      showToast('Enter client name or items before saving.');
    }
    return false;
  }
  var list = getSavedBills();
  var id = activeBillId || ('bill_' + Date.now());
  var entry = {
    id: id,
    c: state.c,
    b: state.b,
    d: state.d,
    r: state.r,
    total: calcRowsTotal(state.r),
    updatedAt: new Date().toISOString()
  };
  var idx = -1;
  for (var i = 0; i < list.length; i++) {
    if (list[i].id === id) {
      idx = i;
      break;
    }
  }
  if (idx >= 0) {
    list[idx] = entry;
  } else {
    list.unshift(entry);
  }
  activeBillId = id;
  try {
    localStorage.setItem(ACTIVE_KEY, activeBillId);
  } catch (e) {}
  setSavedBills(list);
  renderSavedBills();
  save();
  showSaveStatus('Saved');
  if (showToastMsg) {
    showToast('Saved "' + billLabel(entry) + '"');
  }
  return true;
}

function load(d) {
  $('rows').innerHTML = '';
  (d || []).forEach(function (row) {
    add(row);
  });
  calc();
}

function applyBillState(state, savedId) {
  state = state || {};
  activeBillId = savedId || '';
  try {
    if (activeBillId) {
      localStorage.setItem(ACTIVE_KEY, activeBillId);
    } else {
      localStorage.removeItem(ACTIVE_KEY);
    }
  } catch (e) {}
  $('cl').value = state.c || '';
  $('bn').value = state.b || '';
  $('dt').value = state.d || today();
  load(Array.isArray(state.r) && state.r.length ? state.r : []);
  if (!$('rows').children.length) {
    for (var i = 0; i < 8; i++) {
      add();
    }
  }
  fit($('cl'));
  renderSavedBills();
}

function today() {
  var d = new Date();
  return d.getDate() + '-' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()] + '-' + d.getFullYear();
}

function getSavedBills() {
  try {
    var list = JSON.parse(localStorage.getItem(LIST_KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}

function setSavedBills(list) {
  try {
    localStorage.setItem(LIST_KEY, JSON.stringify(list));
  } catch (e) {}
}

function billLabel(item) {
  var num = (item.b || '').trim();
  var client = (item.c || '').replace(/\s+/g, ' ').trim();
  if (num && client) {
    return '#' + num + ' - ' + client;
  }
  if (num) {
    return 'Bill #' + num;
  }
  if (client) {
    return client;
  }
  return 'Untitled (' + (item.d || today()) + ')';
}

function renderSavedBills() {
  var list = getSavedBills();
  var countEl = $('savedCount');
  if (countEl) {
    countEl.textContent = String(list.length);
  }
  var hasActive = list.some(function (item) {
    return item.id === activeBillId;
  });
  if (!hasActive) {
    activeBillId = '';
  }

  var container = $('savedList');
  if (!container) {
    return;
  }
  var q = ($('savedSearch') ? $('savedSearch').value : '').trim().toLowerCase();
  var filtered = list.filter(function (item) {
    if (!q) {
      return true;
    }
    return billLabel(item).toLowerCase().indexOf(q) !== -1 || (item.d || '').toLowerCase().indexOf(q) !== -1;
  });

  container.innerHTML = '';
  if (!filtered.length) {
    var empty = document.createElement('div');
    empty.className = 'saved-empty';
    empty.textContent = list.length
      ? 'No matching saved bills.'
      : 'No saved bills yet. Start typing a bill and it will be stored here automatically.';
    container.appendChild(empty);
    return;
  }

  filtered.forEach(function (item) {
    var card = document.createElement('div');
    card.className = 'saved-card' + (item.id === activeBillId ? ' active' : '');
    card.tabIndex = 0;

    var meta = document.createElement('div');
    meta.className = 'saved-meta';

    var name = document.createElement('div');
    name.className = 'saved-name';
    name.textContent = billLabel(item);
    if (item.id === activeBillId) {
      var badge = document.createElement('span');
      badge.className = 'saved-badge';
      badge.textContent = 'Editing';
      name.appendChild(badge);
    }

    var totalVal = typeof item.total === 'number' ? item.total : calcRowsTotal(item.r);
    var sub = document.createElement('div');
    sub.className = 'saved-sub';
    sub.textContent = (item.d || today()) + ' · ₹' + inr(round2(totalVal));

    meta.appendChild(name);
    meta.appendChild(sub);

    var del = document.createElement('button');
    del.type = 'button';
    del.className = 'saved-del';
    del.title = 'Delete saved bill';
    del.textContent = '×';
    del.onclick = function (e) {
      e.stopPropagation();
      showConfirm({
        title: 'Delete saved bill?',
        message: 'Remove "' + billLabel(item) + '" from Saved Bills? This cannot be undone.',
        confirmText: 'Delete',
        danger: true
      }, function () {
        var next = getSavedBills().filter(function (x) {
          return x.id !== item.id;
        });
        setSavedBills(next);
        if (item.id === activeBillId) {
          resetBlank('');
        } else {
          renderSavedBills();
        }
        showToast('Deleted "' + billLabel(item) + '"');
      });
    };

    var openBill = function () {
      if (item.id === activeBillId && !hasUnsavedChanges()) {
        toggleSavedPanel(false);
        return;
      }
      var doOpen = function () {
        applyBillState(item, item.id);
        toggleSavedPanel(false);
        showToast('Opened "' + billLabel(item) + '" for editing');
      };
      if (hasUnsavedChanges()) {
        showConfirm({
          title: 'Open saved bill?',
          message: 'Current unsaved changes will be replaced by "' + billLabel(item) + '".',
          confirmText: 'Open Bill'
        }, doOpen);
      } else {
        doOpen();
      }
    };

    card.onclick = openBill;
    card.onkeydown = function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openBill();
      }
    };

    card.appendChild(meta);
    card.appendChild(del);
    container.appendChild(card);
  });
}

function toggleSavedPanel(forceOpen) {
  var panel = $('savedPanel');
  var btn = $('savedToggle');
  var open = typeof forceOpen === 'boolean' ? forceOpen : panel.hidden;
  panel.hidden = !open;
  btn.classList.toggle('open', open);
  btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  if (open) {
    renderSavedBills();
    if ($('savedSearch') && getSavedBills().length > 2) {
      $('savedSearch').focus();
    }
  }
}

function showConfirm(opts, onConfirm) {
  var modal = $('confirmModal');
  $('modalTitle').textContent = opts.title || 'Confirm';
  $('modalMsg').textContent = opts.message || '';
  var okBtn = $('modalOk');
  var cancelBtn = $('modalCancel');
  okBtn.textContent = opts.confirmText || 'Confirm';
  okBtn.className = 'modal-btn ' + (opts.danger ? 'danger' : 'confirm');

  var close = function () {
    modal.hidden = true;
    document.removeEventListener('keydown', onKey);
  };
  var onKey = function (e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      close();
      onConfirm();
    }
  };
  cancelBtn.onclick = close;
  modal.onclick = function (e) {
    if (e.target === modal) {
      close();
    }
  };
  okBtn.onclick = function () {
    close();
    onConfirm();
  };
  modal.hidden = false;
  document.addEventListener('keydown', onKey);
  okBtn.focus();
}

function isBillEqual(a, b) {
  return JSON.stringify({
    c: a.c || '',
    b: a.b || '',
    d: a.d || '',
    r: a.r || []
  }) === JSON.stringify({
    c: b.c || '',
    b: b.b || '',
    d: b.d || '',
    r: b.r || []
  });
}

function hasFormedContent(state) {
  if ((state.c || '').trim()) {
    return true;
  }
  return (state.r || []).some(function (row) {
    return row.some(function (cell) {
      return String(cell || '').trim() !== '';
    });
  });
}

function hasUnsavedChanges() {
  var current = getBillState();
  if (activeBillId) {
    var saved = getSavedBills().find(function (item) {
      return item.id === activeBillId;
    });
    if (saved) {
      return !isBillEqual(current, saved);
    }
  }
  return hasFormedContent(current);
}

function getPdfBaseName() {
  var cl = $('cl').value.replace(/\s+/g, ' ').trim();
  return cl.replace(/[\\/:*?"<>|]+/g, '-').trim();
}

function setPrintTitle() {
  document.title = getPdfBaseName() || BASE_TITLE;
}

$('rows').addEventListener('focusout', function (e) {
  if (e.target.closest('td.a')) {
    var v = parseNum(e.target.value);
    if (!isNaN(v)) {
      e.target.value = inr(round2(v));
      calc();
    }
  }
});

$('rows').addEventListener('keydown', function (e) {
  var tr = e.target.closest('tr');
  if (!tr || tr !== $('rows').lastElementChild) {
    return;
  }
  if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
    e.preventDefault();
    add().querySelector('textarea').focus();
  } else if (e.key === 'Tab' && !e.shiftKey && e.target.closest('td.a')) {
    e.preventDefault();
    add().querySelector('input.sec').focus();
  }
});

document.addEventListener('keydown', function (e) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault();
    saveToBillsList(true);
  } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
    e.preventDefault();
    triggerPrint();
  }
});

$('ad').onclick = function () {
  add().querySelector('textarea').focus();
};

function validateClientName() {
  var toBox = $('cl').closest('.to');
  if (!$('cl').value.trim()) {
    if (toBox) {
      toBox.classList.add('invalid');
    }
    showToast('Please enter the Client Name before downloading or printing.');
    $('cl').focus();
    return false;
  }
  if (toBox) {
    toBox.classList.remove('invalid');
  }
  return true;
}

function triggerPrint() {
  if (!validateClientName()) {
    return;
  }
  saveToBillsList(false);
  document.querySelectorAll('textarea').forEach(fit);
  setPrintTitle();
  try {
    window.print();
  } catch (e) {
    document.title = BASE_TITLE;
  }
}

function buildPdfElement() {
  var origPage = document.querySelector('.page');
  var clone = origPage.cloneNode(true);
  clone.classList.add('pdf-export');

  var cloneTo = clone.querySelector('.to');
  if (cloneTo) {
    cloneTo.classList.remove('invalid');
  }

  var topBar = document.createElement('div');
  topBar.className = 'pdf-top-bar';
  clone.insertBefore(topBar, clone.firstChild);

  [].forEach.call(clone.querySelectorAll('.row-actions'), function (el) {
    el.remove();
  });

  var origFields = origPage.querySelectorAll('input, textarea');
  var cloneFields = clone.querySelectorAll('input, textarea');
  for (var i = 0; i < cloneFields.length; i++) {
    var box = document.createElement('div');
    box.className = 'pdf-val';
    box.textContent = origFields[i] ? origFields[i].value : '';
    cloneFields[i].parentNode.replaceChild(box, cloneFields[i]);
  }

  [].forEach.call(clone.querySelectorAll('tbody tr .sn'), function (sn, idx) {
    var num = document.createElement('span');
    num.className = 'sn-num';
    num.textContent = String(idx + 1);
    sn.parentNode.replaceChild(num, sn);
  });

  return clone;
}

function downloadPdf() {
  if (!validateClientName()) {
    return;
  }
  if (typeof html2pdf === 'undefined') {
    showToast('PDF library unavailable offline; opening print dialog.');
    triggerPrint();
    return;
  }

  var btn = $('dlPdf');
  var origLabel = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Generating PDF...';

  var filename = getPdfBaseName() + '.pdf';
  var pdfEl = buildPdfElement();

  var cleanup = function () {
    btn.disabled = false;
    btn.textContent = origLabel;
  };

  var hcOpt = {
    scale: 2,
    useCORS: true,
    backgroundColor: '#ffffff',
    scrollX: 0,
    scrollY: 0
  };
  if (window.innerWidth < 720) {
    hcOpt.windowWidth = 704;
  }

  var opt = {
    margin: [10, 12, 12, 12],
    filename: filename,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: hcOpt,
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
    pagebreak: { mode: ['css', 'legacy'], avoid: ['tr', '.footer-block'] }
  };

  html2pdf()
    .set(opt)
    .from(pdfEl)
    .toPdf()
    .get('pdf')
    .then(function (pdf) {
      var total = pdf.internal.getNumberOfPages();
      var w = pdf.internal.pageSize.getWidth();
      var h = pdf.internal.pageSize.getHeight();
      pdf.setFontSize(8);
      pdf.setTextColor(119);
      for (var p = 1; p <= total; p++) {
        pdf.setPage(p);
        pdf.text('Page ' + p + ' of ' + total, w / 2, h - 6, { align: 'center' });
      }
      pdf.save(filename);
      saveToBillsList(false);
      cleanup();
      showToast('Downloaded & saved ' + filename);
    })
    .catch(function () {
      cleanup();
      showToast('Could not generate PDF directly; opening print dialog.');
      triggerPrint();
    });
}

$('dlPdf').onclick = downloadPdf;
$('pr').onclick = triggerPrint;

function resetBlank(billNo) {
  activeBillId = '';
  try {
    localStorage.removeItem(ACTIVE_KEY);
  } catch (e) {}
  $('cl').value = '';
  $('bn').value = billNo || '';
  $('dt').value = today();
  load([]);
  for (var i = 0; i < 8; i++) {
    add();
  }
  fit($('cl'));
  renderSavedBills();
}

$('nw').onclick = function () {
  var n = parseInt($('bn').value, 10);
  var nextNo = isNaN(n) ? '' : n + 1;
  if (!hasUnsavedChanges()) {
    resetBlank(nextNo);
    return;
  }
  showConfirm({
    title: 'Start a new blank bill?',
    message: 'Current unsaved changes will be cleared. Click Cancel to Save bill or Download PDF first.',
    confirmText: 'Start New Bill'
  }, function () {
    resetBlank(nextNo);
    showToast('Started a new blank bill');
  });
};

$('sv').onclick = function () {
  saveToBillsList(true);
};

$('savedToggle').onclick = function () {
  toggleSavedPanel();
};

$('savedSearch').oninput = function () {
  renderSavedBills();
};

window.addEventListener('beforeprint', function () {
  document.querySelectorAll('textarea').forEach(fit);
  setPrintTitle();
});

window.addEventListener('afterprint', function () {
  document.title = BASE_TITLE;
});

document.querySelector('.page').addEventListener('input', function (e) {
  if (e.target.id === 'cl' && e.target.value.trim()) {
    var toBox = e.target.closest('.to');
    if (toBox) {
      toBox.classList.remove('invalid');
    }
  }
  if (e.target.tagName === 'TEXTAREA' && !e.target.closest('tbody')) {
    fit(e.target);
  }
  save();
});

try {
  activeBillId = localStorage.getItem(ACTIVE_KEY) || '';
  var D = JSON.parse(localStorage.getItem(BILL_KEY));
  if (D && Array.isArray(D.r) && D.r.length) {
    applyBillState(D, activeBillId);
  } else {
    resetBlank('');
  }
} catch (e) {
  resetBlank('');
}
