(function(){
  // ================= Settings =================
  var DRIVE_API_KEY = 'AIzaSyAShSEAzwAe93HiA2Xubd-iXprlCXBcWwo';

  // One entry per tool. To change a file, change only its fileId.
  var TOOLS = [
    { key:'proq', label:'PROQ-100', fileId:'152b6UWv3cCeJaX9On7TW08gn-c72fX-5' },
    { key:'agdt', label:'AGDT',     fileId:'1n9v_NCl2SpJgFfLP3mE6hwWPSFGNAnZo' }
  ];

  document.getElementById('todayStamp').textContent =
    new Date().toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' });

  // ================= Shared helpers =================
  function esc(s){
    return String(s).replace(/[&<>"']/g, function(c){
      return { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c];
    });
  }
  // lower-case, collapse repeated spaces, trim
  function norm(s){
    return String(s === null || s === undefined ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase();
  }
  function fmtCell(v){
    if (v instanceof Date){
      if (isNaN(v.getTime())) return '';
      return String(v.getDate()).padStart(2,'0') + '-' + String(v.getMonth()+1).padStart(2,'0') + '-' + v.getFullYear();
    }
    return (v === null || v === undefined) ? '' : v;
  }
  function nowStamp(){
    return new Date().toLocaleTimeString('en-GB', { hour:'2-digit', minute:'2-digit' });
  }
  // split pasted text, drop blanks and duplicates, keep pasted order
  function parsePasted(text){
    var out = [], seen = {};
    text.split(/[\r\n,;]+/).forEach(function(p){
      var t = p.replace(/\s+/g, ' ').trim();
      if (!t) return;
      var k = t.toLowerCase();
      if (seen[k]) return;
      seen[k] = true;
      out.push(t);
    });
    return out;
  }

  // ================= Tabs =================
  var tabsEl = document.getElementById('tabs');
  var viewsEl = document.getElementById('views');
  var instances = {};

  TOOLS.forEach(function(cfg, i){
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tab' + (i === 0 ? ' active' : '');
    btn.textContent = cfg.label;
    btn.setAttribute('data-key', cfg.key);
    tabsEl.appendChild(btn);

    var view = document.createElement('div');
    view.id = 'view-' + cfg.key;
    view.style.display = (i === 0) ? '' : 'none';
    viewsEl.appendChild(view);

    instances[cfg.key] = createTool(cfg, view);

    btn.addEventListener('click', function(){
      Array.prototype.forEach.call(tabsEl.children, function(b){ b.classList.toggle('active', b === btn); });
      TOOLS.forEach(function(t){
        document.getElementById('view-' + t.key).style.display = (t.key === cfg.key) ? '' : 'none';
      });
      instances[cfg.key].ensureLoaded();
    });
  });
  instances[TOOLS[0].key].ensureLoaded();

  // ================= One search tool =================
  function createTool(cfg, root){
    var k = cfg.key;
    root.innerHTML =
      '<section class="panel">' +
        '<div class="panel-head"><h2>01 — Load ' + esc(cfg.label) + '</h2><div class="meta js-meta"></div></div>' +
        '<div class="dropzone js-drop">' +
          '<div class="icon">⇪</div>' +
          '<div class="primary">Click to browse, or drop a file here</div>' +
          '<div class="secondary">Accepts .xlsx, .xls, .xlsb, .csv — or wait for the Google Drive copy to load</div>' +
          '<input type="file" class="file-input js-file" accept=".xlsx,.xls,.xlsb,.csv">' +
        '</div>' +
        '<div class="js-summary" style="display:none; margin-top:16px;">' +
          '<div class="file-summary">' +
            '<div class="stat"><b class="js-statFile">—</b><span class="stat-label">FILE</span></div>' +
            '<div class="stat"><b class="js-statSheet">—</b><span class="stat-label">SHEET</span></div>' +
            '<div class="stat"><b class="js-statRows">0</b><span class="stat-label">ROWS</span></div>' +
            '<div class="stat"><b class="js-statCols">0</b><span class="stat-label">COLUMNS</span></div>' +
            '<div class="js-sheetWrap" style="display:none; min-width:180px;">' +
              '<label class="field-label">Sheet</label><select class="js-sheet"></select>' +
            '</div>' +
            '<div class="summary-btns">' +
              '<button class="ghost js-reload" type="button">Reload from Drive</button>' +
              '<button class="ghost js-change" type="button">Load a different file</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</section>' +

      '<section class="panel js-searchPanel" style="display:none;">' +
        '<div class="panel-head"><h2>02 — Search ' + esc(cfg.label) + '</h2></div>' +
        '<div class="field-row">' +
          '<div><label class="field-label">Search by</label>' +
            '<div class="radio-group">' +
              '<label><input type="radio" name="mode-' + k + '" value="meter" checked> Meter Sr. No.</label>' +
              '<label><input type="radio" name="mode-' + k + '" value="substation"> Substation Name</label>' +
              '<label><input type="radio" name="mode-' + k + '" value="both"> Either</label>' +
            '</div></div>' +
          '<div><label class="field-label">Meter Sr. No. column</label><select class="js-meterCol"></select></div>' +
          '<div><label class="field-label">Substation Name column</label><select class="js-subCol"></select></div>' +
        '</div>' +
        '<label class="field-label">Paste one or more values — one per line, or separated by commas</label>' +
        '<textarea class="search-input js-input" placeholder="X2050837&#10;X2050839&#10;33/11 KV LIMBEJALGAON"></textarea>' +
        '<div class="hint">Matching is exact and case-insensitive. Extra spaces are ignored. Results follow your pasted order.</div>' +
        '<div class="btn-row">' +
          '<button class="primary js-search" type="button">Search</button>' +
          '<button class="ghost js-clear" type="button">Clear</button>' +
        '</div>' +
      '</section>' +

      '<section class="panel js-resultsPanel" style="display:none;">' +
        '<div class="panel-head"><h2>03 — Results</h2>' +
          '<div style="display:flex; gap:10px; flex-wrap:wrap;">' +
            '<button class="export js-export" type="button" disabled>Export to Excel</button>' +
            '<button class="ghost js-exportJob" type="button" disabled>Export for job assignment</button>' +
            '<button class="primary js-assign" type="button" disabled>Assignment text</button>' +
          '</div></div>' +
        '<div class="status-line js-status"></div>' +
        '<div class="js-missing"></div>' +
        '<div class="js-detail"></div>' +
        '<div class="table-wrap js-table"><div class="empty-state">Run a search to see matching rows here.</div></div>' +
      '</section>' +

      '<div class="modal js-modal" style="display:none;"><div class="modal-box">' +
        '<div class="detail-head"><b>Assignment text — ' + esc(cfg.label) + '</b><button class="ghost js-modalClose" type="button">Close</button></div>' +
        '<div class="field-row">' +
          '<div><label class="field-label">Job type</label>' +
            '<select class="js-jobType"><option value="removal">removal</option><option value="repair">repair</option>' +
            '<option value="breakdown">breakdown</option><option value="other">other…</option></select></div>' +
          '<div class="js-otherWrap" style="display:none;"><label class="field-label">Job type (custom)</label>' +
            '<input type="text" class="js-jobOther" placeholder="e.g. installation"></div>' +
          '<div><label class="field-label">User ID</label>' +
            '<input type="text" class="js-userId" placeholder="e.g. 138VikramB" autocomplete="off"></div>' +
        '</div>' +
        '<label class="field-label">Result — one line per substation</label>' +
        '<textarea class="assign-out js-assignOut" readonly></textarea>' +
        '<div class="hint js-assignHint"></div>' +
        '<div class="btn-row">' +
          '<button class="primary js-copy" type="button" disabled>Copy text</button>' +
          '<button class="ghost js-downloadTxt" type="button" disabled>Download .txt</button>' +
        '</div>' +
      '</div></div>';

    function $(sel){ return root.querySelector(sel); }
    var dropzone = $('.js-drop'), fileInput = $('.js-file'), meta = $('.js-meta');
    var summary = $('.js-summary'), sheetPicker = $('.js-sheet'), sheetWrap = $('.js-sheetWrap');
    var searchPanel = $('.js-searchPanel'), resultsPanel = $('.js-resultsPanel');
    var meterColSel = $('.js-meterCol'), subColSel = $('.js-subCol');
    var input = $('.js-input'), statusLine = $('.js-status'), missingWrap = $('.js-missing');
    var detailWrap = $('.js-detail'), tableWrap = $('.js-table');
    var exportBtn = $('.js-export'), exportJobBtn = $('.js-exportJob'), assignBtn = $('.js-assign');

    var workbook = null, rows = [], columns = [], lastResults = [];
    var lastFileName = cfg.label, lastMeterCol = '', lastSubCol = '';
    var loadToken = 0, autoTried = false;

    // ---------- loading ----------
    function loadFromBuffer(buffer, fileName, note){
      try{
        if (typeof XLSX === 'undefined') throw new Error('The Excel reader (SheetJS) did not load. Check your internet connection and press Ctrl + F5.');
        workbook = XLSX.read(new Uint8Array(buffer), { type:'array', cellDates:true });
        lastFileName = String(fileName).replace(/\.[^.]+$/, '') || cfg.label;
        sheetPicker.innerHTML = '';
        workbook.SheetNames.forEach(function(n){
          var o = document.createElement('option'); o.value = n; o.textContent = n; sheetPicker.appendChild(o);
        });
        sheetWrap.style.display = workbook.SheetNames.length > 1 ? 'block' : 'none';
        loadSheet(firstNonEmptySheet());
        $('.js-statFile').textContent = fileName;
        summary.style.display = 'block';
        searchPanel.style.display = 'block';
        resultsPanel.style.display = 'block';
        meta.textContent = note + ' at ' + nowStamp();
      }catch(err){
        meta.textContent = 'Could not read file: ' + err.message;
        alert('Could not read this file.\n\n' + err.message);
      }
    }

    function firstNonEmptySheet(){
      for (var i = 0; i < workbook.SheetNames.length; i++){
        var n = workbook.SheetNames[i];
        if (XLSX.utils.sheet_to_json(workbook.Sheets[n], { defval:'' }).length > 0) return n;
      }
      return workbook.SheetNames[0];
    }

    function loadSheet(name){
      sheetPicker.value = name;
      var json = XLSX.utils.sheet_to_json(workbook.Sheets[name], { defval:'', raw:true });
      columns = [];
      var seen = {};
      json.forEach(function(r){
        Object.keys(r).forEach(function(c){ if (!seen[c]){ seen[c] = true; columns.push(c); } });
      });
      rows = json.map(function(r){
        var o = {};
        columns.forEach(function(c){ o[c] = fmtCell(r[c]); });
        return o;
      });
      $('.js-statSheet').textContent = name;
      $('.js-statRows').textContent = rows.length;
      $('.js-statCols').textContent = columns.length;
      fillColumnSelectors();
      clearResults();
    }

    function guess(cands){
      var lower = columns.map(function(c){ return String(c).toLowerCase(); });
      for (var i = 0; i < cands.length; i++){
        var idx = lower.findIndex(function(c){ return c.indexOf(cands[i]) !== -1; });
        if (idx !== -1) return columns[idx];
      }
      return null;
    }

    function fillColumnSelectors(){
      meterColSel.innerHTML = '';
      subColSel.innerHTML = '<option value="">— none —</option>';
      columns.forEach(function(c){
        [meterColSel, subColSel].forEach(function(sel){
          var o = document.createElement('option'); o.value = c; o.textContent = c; sel.appendChild(o);
        });
      });
      var m = guess(['meter sr', 'meter serial', 'meter no', 'meter', 'srno', 'serial']);
      meterColSel.value = m !== null ? m : (columns[0] || '');
      var s = guess(['substation name', 'substation']);
      subColSel.value = s !== null ? s : '';
    }

    function loadFromDrive(){
      var token = ++loadToken;
      meta.textContent = 'Loading from Google Drive...';
      fetch('https://www.googleapis.com/drive/v3/files/' + cfg.fileId + '?alt=media&key=' + DRIVE_API_KEY, { cache:'no-store' })
        .then(function(r){
          if (!r.ok) throw new Error('Google Drive returned status ' + r.status);
          return r.arrayBuffer();
        })
        .then(function(buf){
          if (token !== loadToken) return;          // a manual upload happened meanwhile
          loadFromBuffer(buf, cfg.label + ' (Google Drive)', 'Loaded from Drive');
        })
        .catch(function(err){
          if (token !== loadToken) return;
          meta.textContent = 'Drive load failed: ' + err.message + ' (you can still upload a file manually)';
          console.warn(cfg.label + ' Drive load failed:', err);
        });
    }

    function handleFile(file){
      loadToken++;                                   // cancels any pending Drive load
      meta.textContent = 'Reading ' + file.name + '...';
      var reader = new FileReader();
      reader.onload = function(e){ loadFromBuffer(e.target.result, file.name, 'Loaded from file'); };
      reader.onerror = function(){ meta.textContent = 'Could not read the file.'; alert('There was a problem reading the file. Please try again.'); };
      reader.readAsArrayBuffer(file);
    }

    dropzone.addEventListener('click', function(){ fileInput.click(); });
    fileInput.addEventListener('click', function(e){ e.stopPropagation(); });
    dropzone.addEventListener('dragover', function(e){ e.preventDefault(); dropzone.classList.add('drag'); });
    dropzone.addEventListener('dragleave', function(){ dropzone.classList.remove('drag'); });
    dropzone.addEventListener('drop', function(e){
      e.preventDefault(); dropzone.classList.remove('drag');
      if (e.dataTransfer.files && e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
    });
    fileInput.addEventListener('change', function(e){
      if (e.target.files && e.target.files[0]) handleFile(e.target.files[0]);
      fileInput.value = '';
    });
    $('.js-change').addEventListener('click', function(){ fileInput.value = ''; fileInput.click(); });
    $('.js-reload').addEventListener('click', loadFromDrive);
    sheetPicker.addEventListener('change', function(){ loadSheet(sheetPicker.value); });

    // ---------- searching ----------
    function mode(){
      var c = root.querySelector('input[name="mode-' + k + '"]:checked');
      return c ? c.value : 'meter';
    }

    function buildIndex(col){
      var map = {};
      if (!col) return map;
      rows.forEach(function(r, i){
        var key = norm(r[col]);
        if (!key) return;
        (map[key] = map[key] || []).push(i);
      });
      return map;
    }

    function runSearch(){
      var terms = parsePasted(input.value);
      if (!terms.length){ clearResults(); return; }
      var m = mode(), meterCol = meterColSel.value, subCol = subColSel.value;

      var maps = [];
      if ((m === 'meter' || m === 'both') && meterCol) maps.push(buildIndex(meterCol));
      if ((m === 'substation' || m === 'both') && subCol) maps.push(buildIndex(subCol));

      var picked = [], seenRow = {}, found = {}, termSet = {};
      terms.forEach(function(t){
        var key = norm(t);
        termSet[key] = true;
        maps.forEach(function(map){
          if (map[key]){
            found[key] = true;
            map[key].forEach(function(i){ if (!seenRow[i]){ seenRow[i] = true; picked.push(i); } });
          }
        });
      });
      var missing = terms.filter(function(t){ return !found[norm(t)]; });
      lastResults = picked.map(function(i){ return rows[i]; });
      render(terms, termSet, missing, m, meterCol, subCol);
    }

    function clearResults(){
      lastResults = [];
      statusLine.innerHTML = '';
      missingWrap.innerHTML = '';
      detailWrap.innerHTML = '';
      tableWrap.innerHTML = '<div class="empty-state">Run a search to see matching rows here.</div>';
      exportBtn.disabled = true;
      exportJobBtn.disabled = true; assignBtn.disabled = true;
    }

    function highlight(value, termSet){
      return termSet[norm(value)] ? '<mark>' + esc(value) + '</mark>' : esc(value);
    }

    function render(terms, termSet, missing, m, meterCol, subCol){
      var foundCount = terms.length - missing.length;
      detailWrap.innerHTML = '';
      statusLine.innerHTML =
        '<span class="pill total">' + terms.length + ' value' + (terms.length === 1 ? '' : 's') + ' searched</span>' +
        '<span class="pill found">' + foundCount + ' matched</span>' +
        (missing.length ? '<span class="pill missing">' + missing.length + ' not found</span>' : '') +
        '<span class="pill total">' + lastResults.length + ' row' + (lastResults.length === 1 ? '' : 's') + ' returned</span>';
      missingWrap.innerHTML = missing.length
        ? '<div class="missing-list"><b>Not found:</b> ' + missing.map(esc).join(', ') + '</div>' : '';

      if (!lastResults.length){
        tableWrap.innerHTML = '<div class="empty-state">No rows matched the values you pasted.</div>';
        exportBtn.disabled = true; exportJobBtn.disabled = true; assignBtn.disabled = true;
        return;
      }

      var html = '<table><thead><tr>';
      columns.forEach(function(c){ html += '<th>' + esc(c) + '</th>'; });
      html += '</tr></thead><tbody>';
      lastResults.forEach(function(r, i){
        html += '<tr data-i="' + i + '">';
        columns.forEach(function(c){
          var val = r[c], cls = '', u = String(val).toUpperCase();
          if (u === 'AMR') cls = 'status-amr'; else if (u === 'NONAMR') cls = 'status-nonamr';
          var content;
          if (c === meterCol && (m === 'meter' || m === 'both')) content = highlight(val, termSet);
          else if (subCol && c === subCol && (m === 'substation' || m === 'both')) content = highlight(val, termSet);
          else content = esc(val);
          html += '<td class="' + cls + '">' + content + '</td>';
        });
        html += '</tr>';
      });
      html += '</tbody></table>';
      tableWrap.innerHTML = html;
      exportBtn.disabled = false; exportJobBtn.disabled = false; assignBtn.disabled = false;
      lastMeterCol = meterCol; lastSubCol = subCol;

      Array.prototype.forEach.call(tableWrap.querySelectorAll('tbody tr'), function(tr){
        tr.addEventListener('click', function(){ showDetail(parseInt(tr.getAttribute('data-i'), 10)); });
      });
      if (lastResults.length === 1) showDetail(0);
    }

    // click a result row to see every field of that meter
    function showDetail(i){
      var r = lastResults[i];
      if (!r) return;
      Array.prototype.forEach.call(tableWrap.querySelectorAll('tbody tr'), function(tr){
        tr.classList.toggle('sel', tr.getAttribute('data-i') === String(i));
      });
      var title = lastMeterCol ? r[lastMeterCol] : ('Row ' + (i + 1));
      var h = '<div class="detail-card"><div class="detail-head"><b>' + esc(cfg.label) + ' — ' + esc(title) +
              '</b><button class="ghost js-closeDetail" type="button">Close</button></div><div class="kv">';
      columns.forEach(function(c){
        var v = r[c], cls = 'v', u = String(v).toUpperCase();
        if (v === '') cls += ' empty'; else if (u === 'AMR') cls += ' amr'; else if (u === 'NONAMR') cls += ' nonamr';
        h += '<div><div class="k">' + esc(c) + '</div><div class="' + cls + '">' + (v === '' ? '—' : esc(v)) + '</div></div>';
      });
      h += '</div></div>';
      detailWrap.innerHTML = h;
      detailWrap.querySelector('.js-closeDetail').addEventListener('click', function(){
        detailWrap.innerHTML = '';
        Array.prototype.forEach.call(tableWrap.querySelectorAll('tr.sel'), function(tr){ tr.classList.remove('sel'); });
      });
    }

    $('.js-search').addEventListener('click', runSearch);
    $('.js-clear').addEventListener('click', function(){ input.value = ''; clearResults(); });
    function rerun(){ if (input.value.trim()) runSearch(); }
    meterColSel.addEventListener('change', rerun);
    subColSel.addEventListener('change', rerun);
    Array.prototype.forEach.call(root.querySelectorAll('input[name="mode-' + k + '"]'), function(el){
      el.addEventListener('change', rerun);
    });

    // ---------- exports ----------
    function stamp(){ return new Date().toISOString().slice(0, 10); }
    exportBtn.addEventListener('click', function(){
      if (!lastResults.length) return;
      var ws = XLSX.utils.json_to_sheet(lastResults, { header: columns });
      var wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Search results');
      XLSX.writeFile(wb, cfg.label + '_search_results_' + stamp() + '.xlsx');
    });
    exportJobBtn.addEventListener('click', function(){
      if (!lastResults.length) return;
      var jobRows = lastResults.map(function(r, i){
        return {
          'SrNo.': i + 1,
          'Meter No.': lastMeterCol && r[lastMeterCol] !== undefined ? r[lastMeterCol] : '',
          'Substation': lastSubCol && r[lastSubCol] !== undefined ? r[lastSubCol] : '',
          'Job Id': ''
        };
      });
      var ws = XLSX.utils.json_to_sheet(jobRows, { header: ['SrNo.', 'Meter No.', 'Substation', 'Job Id'] });
      ws['!cols'] = [{ wch: 8 }, { wch: 20 }, { wch: 30 }, { wch: 16 }];
      var wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Job assignment');
      XLSX.writeFile(wb, cfg.label + '_job_assignment_' + stamp() + '.xlsx');
    });

    // ---------- assignment text: "<job type> <substation> <meters> to <user id>" ----------
    var modal = $('.js-modal'), jobTypeSel = $('.js-jobType'), jobOther = $('.js-jobOther'), otherWrap = $('.js-otherWrap');
    var userIdInput = $('.js-userId'), assignOut = $('.js-assignOut'), assignHint = $('.js-assignHint');
    var copyBtn = $('.js-copy'), dlBtn = $('.js-downloadTxt');

    function buildAssignText(){
      var type = jobTypeSel.value === 'other' ? jobOther.value.trim() : jobTypeSel.value;
      var uid = userIdInput.value.trim();
      var groups = {}, order = [];
      lastResults.forEach(function(r){
        var met = lastMeterCol ? String(r[lastMeterCol]).trim() : '';
        if (!met) return;
        var sub = lastSubCol ? String(r[lastSubCol]).trim() : '';
        if (!Object.prototype.hasOwnProperty.call(groups, sub)){ groups[sub] = []; order.push(sub); }
        if (groups[sub].indexOf(met) === -1) groups[sub].push(met);
      });
      if (!uid){
        assignOut.value = '';
        assignHint.textContent = 'Enter the user ID to generate the text.';
        copyBtn.disabled = true; dlBtn.disabled = true;
        return;
      }
      var lines = order.map(function(sub){
        return [type, sub, groups[sub].join(', ')].filter(function(x){ return x; }).join(' ') + ' to ' + uid;
      });
      assignOut.value = lines.join('\n');
      assignHint.textContent = lines.length + ' line' + (lines.length === 1 ? '' : 's') + ' · ' +
        lastResults.length + ' meter row' + (lastResults.length === 1 ? '' : 's') +
        (lastSubCol ? '' : ' · no substation column selected, so all meters are on one line');
      copyBtn.disabled = !lines.length; dlBtn.disabled = !lines.length;
    }

    function openAssign(){
      if (!lastResults.length) return;
      modal.style.display = 'flex';
      buildAssignText();
      userIdInput.focus();
    }
    function closeAssign(){ modal.style.display = 'none'; }

    assignBtn.addEventListener('click', openAssign);
    $('.js-modalClose').addEventListener('click', closeAssign);
    modal.addEventListener('click', function(e){ if (e.target === modal) closeAssign(); });
    modal.addEventListener('keydown', function(e){ if (e.key === 'Escape') closeAssign(); });
    jobTypeSel.addEventListener('change', function(){
      otherWrap.style.display = jobTypeSel.value === 'other' ? 'block' : 'none';
      buildAssignText();
    });
    jobOther.addEventListener('input', buildAssignText);
    userIdInput.addEventListener('input', buildAssignText);

    copyBtn.addEventListener('click', function(){
      var text = assignOut.value;
      function done(){ var old = copyBtn.textContent; copyBtn.textContent = 'Copied!'; setTimeout(function(){ copyBtn.textContent = old; }, 1500); }
      if (navigator.clipboard && navigator.clipboard.writeText){
        navigator.clipboard.writeText(text).then(done, function(){ assignOut.select(); document.execCommand('copy'); done(); });
      } else {
        assignOut.select(); document.execCommand('copy'); done();
      }
    });
    dlBtn.addEventListener('click', function(){
      var blob = new Blob([assignOut.value + '\n'], { type:'text/plain' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = cfg.label + '_assignment_' + stamp() + '.txt';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function(){ URL.revokeObjectURL(a.href); }, 1000);
    });

    return {
      ensureLoaded: function(){
        if (!autoTried){ autoTried = true; loadFromDrive(); }
      }
    };
  }
})();
