/* Tools1000+ - app engine */
(() => {
  'use strict';
  const $ = (s, el=document) => el.querySelector(s);
  const $$ = (s, el=document) => [...el.querySelectorAll(s)];
  const tools = window.TOOLS || [];
  const grid = $('#toolsGrid');
  const recentGrid = $('#recentGrid');
  const recentSection = $('#recentSection');
  const searchInput = $('#search');
  const clearSearch = $('#clearSearch');
  const resultCount = $('#resultCount');
  const listTitle = $('#listTitle');
  const emptyState = $('#emptyState');
  const loadMoreBtn = $('#loadMore');
  const hero = $('#hero');
  const statTotal = $('#statTotal');
  const statCats = $('#statCats');

  let activeCat = 'Semua';
  let query = '';
  let shown = 0;
  const PAGE = 40;
  let filtered = [];
  let currentTool = null;

  const store = {
    get(k, def){ try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch { return def; } },
    set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
  };

  let favs = store.get('favs', []);
  let recent = store.get('recent', []);
  let theme = store.get('theme', 'auto');

  function applyTheme() {
    const dark = theme === 'dark' || (theme === 'auto' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', dark);
    $('#btnTheme').textContent = dark ? '☀' : '◐';
  }
  applyTheme();
  window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (theme === 'auto') applyTheme(); });

  const iconClass = (cat) => ({
    'Teks':'ic-teks','Kalkulator':'ic-kalkulator','Generator':'ic-generator','Developer':'ic-developer',
    'Gambar/File':'ic-gambar','Seru-seruan':'ic-seru','Utilitas':'ic-utilitas','Keamanan':'ic-keamanan',
    'Android':'ic-android','AI':'ic-ai','Extra':'ic-extra'
  }[cat] || 'ic-utilitas');

  const esc = (s='') => String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const norm = (s='') => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const uid = () => Math.random().toString(36).slice(2,10);

  statTotal.textContent = tools.length;
  statCats.textContent = new Set(tools.map(t=>t.cat)).size;

  function getFiltered() {
    const q = norm(query.trim());
    return tools.filter(t => {
      if (activeCat === 'Favorit' && !favs.includes(t.id)) return false;
      if (activeCat !== 'Semua' && activeCat !== 'Favorit' && t.cat !== activeCat) return false;
      if (!q) return true;
      const hay = norm(t.name + ' ' + t.desc + ' ' + t.cat + ' ' + t.type);
      return q.split(/\s+/).filter(Boolean).every(w => hay.includes(w));
    });
  }

  function cardHTML(t, mini=false) {
    const fav = favs.includes(t.id);
    return `<button class="tool-card${mini?' mini':''}" data-open="${t.id}" aria-label="Buka ${esc(t.name)}">
      <div class="tool-top">
        <div class="tool-icon ${iconClass(t.cat)}">${esc(t.icon || t.cat[0])}</div>
        <button class="fav-btn ${fav?'on':''}" data-fav="${t.id}" aria-label="Favorit">${fav?'♥':'♡'}</button>
      </div>
      <div>
        <h3 class="tool-name">${esc(t.name)}</h3>
        <p class="tool-desc">${esc(t.desc)}</p>
      </div>
      <div class="tool-meta"><span class="badge">${esc(t.cat)}</span></div>
    </button>`;
  }

  function render(reset=true) {
    filtered = getFiltered();
    if (reset) { shown = 0; grid.innerHTML = ''; }
    const slice = filtered.slice(shown, shown + PAGE);
    grid.insertAdjacentHTML('beforeend', slice.map(t => cardHTML(t)).join(''));
    shown += slice.length;
    resultCount.textContent = filtered.length + ' tool';
    listTitle.textContent = activeCat === 'Semua' ? (query ? 'Hasil pencarian' : 'Semua Tools') : activeCat;
    emptyState.hidden = filtered.length !== 0;
    loadMoreBtn.hidden = shown >= filtered.length;
    hero.hidden = !!(query.trim() || activeCat !== 'Semua');
    renderRecent();
  }

  function renderRecent() {
    const items = recent.map(id => tools.find(t=>t.id===id)).filter(Boolean).slice(0, 4);
    recentSection.hidden = items.length === 0 || !!query.trim() || activeCat !== 'Semua';
    recentGrid.innerHTML = items.map(t => cardHTML(t, true)).join('');
  }

  function setCat(cat) {
    activeCat = cat;
    $$('.cat').forEach(b => b.classList.toggle('active', b.dataset.cat === cat));
    render(true);
  }

  searchInput.addEventListener('input', e => {
    query = e.target.value;
    clearSearch.hidden = !query;
    render(true);
  });
  clearSearch.addEventListener('click', () => { searchInput.value=''; query=''; clearSearch.hidden=true; render(true); searchInput.focus(); });

  $$('.cat').forEach(btn => btn.addEventListener('click', () => setCat(btn.dataset.cat)));
  loadMoreBtn.addEventListener('click', () => render(false));
  $('#goHome').addEventListener('click', () => { searchInput.value=''; query=''; clearSearch.hidden=true; setCat('Semua'); window.scrollTo({top:0,behavior:'smooth'}); });
  $('#btnFavView').addEventListener('click', () => setCat('Favorit'));
  $('#clearRecent').addEventListener('click', () => { recent = []; store.set('recent', recent); renderRecent(); });

  $('#btnTheme').addEventListener('click', () => {
    theme = theme === 'dark' ? 'light' : theme === 'light' ? 'auto' : 'dark';
    store.set('theme', theme);
    applyTheme();
    toast(theme === 'auto' ? 'Tema: ikut sistem' : theme === 'dark' ? 'Tema: gelap' : 'Tema: terang');
  });

  function toggleFav(id) {
    id = Number(id);
    if (favs.includes(id)) favs = favs.filter(x=>x!==id); else favs.push(id);
    store.set('favs', favs);
    render(true);
    if (currentTool && currentTool.id === id) syncFavBtn();
  }

  document.addEventListener('click', e => {
    const favBtn = e.target.closest('[data-fav]');
    if (favBtn) { e.preventDefault(); e.stopPropagation(); toggleFav(favBtn.dataset.fav); return; }
    const open = e.target.closest('[data-open]');
    if (open) { const t = tools.find(x=>x.id===Number(open.dataset.open)); if (t) openTool(t); }
  });

  // Modal
  const modal = $('#toolModal');
  const aiModal = $('#aiModal');
  function showModal(m) { m.classList.add('show'); m.setAttribute('aria-hidden','false'); document.body.style.overflow='hidden'; }
  function hideModal(m) { m.classList.remove('show'); m.setAttribute('aria-hidden','true'); if (!modal.classList.contains('show') && !aiModal.classList.contains('show')) document.body.style.overflow=''; }
  $('#modalBackdrop').addEventListener('click', () => hideModal(modal));
  $('#closeModal').addEventListener('click', () => hideModal(modal));
  $('#aiBackdrop').addEventListener('click', () => hideModal(aiModal));
  $('#closeAi').addEventListener('click', () => hideModal(aiModal));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { hideModal(modal); hideModal(aiModal); } });

  function pushRecent(id) {
    recent = [id, ...recent.filter(x=>x!==id)].slice(0, 12);
    store.set('recent', recent);
  }
  function syncFavBtn() {
    const on = currentTool && favs.includes(currentTool.id);
    $('#favToolBtn').textContent = on ? '♥' : '♡';
    $('#favToolBtn').classList.toggle('on', !!on);
  }
  $('#favToolBtn').addEventListener('click', () => { if (currentTool) toggleFav(currentTool.id); });

  function openTool(t) {
    currentTool = t;
    pushRecent(t.id);
    $('#toolTitle').textContent = t.name;
    $('#toolDesc').textContent = t.desc;
    const icon = $('#toolIcon');
    icon.textContent = t.icon || t.cat[0];
    icon.className = 'modal-icon ' + iconClass(t.cat);
    syncFavBtn();
    const body = $('#toolBody');
    body.innerHTML = '';
    try {
      renderTool(t, body);
    } catch (err) {
      body.innerHTML = `<div class="out">Terjadi error: ${esc(err.message)}</div>`;
    }
    showModal(modal);
    renderRecent();
  }

  // ---------- utilities ----------
  function toast(msg) {
    let el = document.getElementById('toast');
    if (!el) { el = document.createElement('div'); el.id='toast'; el.style.cssText='position:fixed;left:50%;bottom:20px;transform:translateX(-50%);background:#18211f;color:#fff;padding:10px 16px;border-radius:12px;font-size:.86rem;z-index:120;box-shadow:0 8px 20px rgba(0,0,0,.25);max-width:calc(100vw - 32px);text-align:center;transition:opacity .2s'; document.body.appendChild(el); }
    el.textContent = msg; el.style.opacity='1'; clearTimeout(el._t); el._t=setTimeout(()=>el.style.opacity='0',1800);
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); toast('Disalin'); }
    catch { const ta=document.createElement('textarea'); ta.value=text; ta.style.position='fixed'; ta.style.opacity='0'; document.body.appendChild(ta); ta.select(); try{document.execCommand('copy'); toast('Disalin');}catch{toast('Gagal menyalin');} ta.remove(); }
  }
  function downloadBlob(blob, name) {
    const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href), 1500);
  }
  function downloadText(text, name, type='text/plain') { downloadBlob(new Blob([text], {type}), name); }
  function readFileAsDataURL(file) { return new Promise((res,rej)=>{ const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=rej; r.readAsDataURL(file); }); }
  function readFileAsText(file) { return new Promise((res,rej)=>{ const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=rej; r.readAsText(file); }); }
  function readFileAsArrayBuffer(file) { return new Promise((res,rej)=>{ const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=rej; r.readAsArrayBuffer(file); }); }
  function loadImage(src) { return new Promise((res,rej)=>{ const i=new Image(); i.onload=()=>res(i); i.onerror=rej; i.src=src; }); }
  function debounce(fn, ms=250){ let t; return (...a)=>{ clearTimeout(t); t=setTimeout(()=>fn(...a),ms); }; }

  // ---------- AI settings ----------
  const aiDefaults = {
    openai: { endpoint:'https://api.openai.com/v1/chat/completions', model:'gpt-4o-mini' },
    groq: { endpoint:'https://api.groq.com/openai/v1/chat/completions', model:'llama-3.1-8b-instant' },
    openrouter: { endpoint:'https://openrouter.ai/api/v1/chat/completions', model:'openai/gpt-4o-mini' },
    gemini: { endpoint:'https://generativelanguage.googleapis.com/v1beta', model:'gemini-1.5-flash' },
    custom: { endpoint:'', model:'' }
  };
  function getAiCfg() { return Object.assign({provider:'openai', endpoint:aiDefaults.openai.endpoint, model:aiDefaults.openai.model, key:''}, store.get('aiCfg', {})); }
  function setAiCfg(cfg) { store.set('aiCfg', cfg); }

  $('#btnAiSettings').addEventListener('click', () => {
    const cfg = getAiCfg();
    $('#aiProvider').value = cfg.provider || 'openai';
    $('#aiEndpoint').value = cfg.endpoint || '';
    $('#aiModel').value = cfg.model || '';
    $('#aiKey').value = cfg.key || '';
    $('#aiStatus').textContent = '';
    $('#aiStatus').className = 'status';
    showModal(aiModal);
  });
  $('#aiProvider').addEventListener('change', e => {
    const d = aiDefaults[e.target.value] || aiDefaults.custom;
    if (d.endpoint) $('#aiEndpoint').value = d.endpoint;
    if (d.model) $('#aiModel').value = d.model;
  });
  $('#aiSave').addEventListener('click', () => {
    setAiCfg({ provider:$('#aiProvider').value, endpoint:$('#aiEndpoint').value.trim(), model:$('#aiModel').value.trim(), key:$('#aiKey').value.trim() });
    $('#aiStatus').textContent = 'Pengaturan AI disimpan di perangkat ini.';
    $('#aiStatus').className = 'status ok';
  });
  $('#aiTest').addEventListener('click', async () => {
    const cfg = { provider:$('#aiProvider').value, endpoint:$('#aiEndpoint').value.trim(), model:$('#aiModel').value.trim(), key:$('#aiKey').value.trim() };
    $('#aiStatus').textContent = 'Menguji koneksi...';
    $('#aiStatus').className = 'status';
    try { const r = await callAI('Jawab dengan satu kata: OK', cfg, {maxTokens:10}); $('#aiStatus').textContent = 'Berhasil: ' + r.slice(0,120); $('#aiStatus').className='status ok'; }
    catch(err) { $('#aiStatus').textContent = 'Gagal: ' + err.message; $('#aiStatus').className='status err'; }
  });

  async function callAI(prompt, cfgOverride, opts={}) {
    const cfg = cfgOverride || getAiCfg();
    if (!cfg.key) throw new Error('API key belum diisi. Buka pengaturan AI (🤖).');
    const system = opts.system || 'Kamu asisten yang membantu dan ringkas. Jawab dalam bahasa yang sama dengan pesan user.';
    if (cfg.provider === 'gemini') {
      const base = cfg.endpoint.replace(/\/$/,'');
      const url = `${base}/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.key)}`;
      const res = await fetch(url, {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({contents:[{role:'user',parts:[{text: (opts.system?opts.system+'\n\n':'') + prompt}]}], generationConfig:{maxOutputTokens: opts.maxTokens||1024, temperature: opts.temp ?? 0.7}})});
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Request gagal');
      return (data.candidates?.[0]?.content?.parts||[]).map(p=>p.text||'').join('').trim() || '(kosong)';
    } else {
      const res = await fetch(cfg.endpoint, {method:'POST', headers:{'Content-Type':'application/json','Authorization':'Bearer '+cfg.key}, body: JSON.stringify({model:cfg.model, messages:[{role:'system',content:system},{role:'user',content:prompt}], temperature: opts.temp ?? 0.7, max_tokens: opts.maxTokens||1024})});
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || data.message || 'Request gagal');
      return data.choices?.[0]?.message?.content?.trim() || '(kosong)';
    }
  }

  function aiToolUI(body, {title, placeholder, system, buttonLabel, mode}) {
    body.innerHTML = `
      <div class="tool-ui">
        <div class="help">Tool ini memakai API key AI kamu. Atur dulu lewat tombol 🤖 di atas kalau belum.</div>
        <label class="field"><span>Input</span><textarea id="aiIn" placeholder="${esc(placeholder||'Tulis di sini...')}"></textarea></label>
        ${mode==='chat'?'<div id="aiChatLog" class="out" style="min-height:160px;max-height:320px;overflow:auto"></div>':''}
        ${mode==='translate'?'<div class="row"><label class="field"><span>Dari</span><select id="aiFrom"><option value="auto">Deteksi otomatis</option><option value="Indonesia">Indonesia</option><option value="Inggris">Inggris</option><option value="Jawa">Jawa</option><option value="Sunda">Sunda</option><option value="Arab">Arab</option><option value="Jepang">Jepang</option><option value="Korea">Korea</option></select></label><label class="field"><span>Ke</span><select id="aiTo"><option value="Indonesia">Indonesia</option><option value="Inggris" selected>Inggris</option><option value="Jawa">Jawa</option><option value="Sunda">Sunda</option><option value="Arab">Arab</option><option value="Jepang">Jepang</option><option value="Korea">Korea</option></select></label></div>':''}
        ${mode==='tone'?'<label class="field"><span>Nada</span><select id="aiTone"><option>Formal</option><option>Santai</option><option>Ramah</option><option>Profesional</option><option>Lucu</option><option>Tegas</option></select></label>':''}
        <div class="row-actions">
          <button class="btn secondary" id="aiClear">Bersihkan</button>
          <button class="btn" id="aiRun">${esc(buttonLabel||'Proses dengan AI')}</button>
        </div>
        <label class="field"><span>Hasil</span><div class="out" id="aiOut">Hasil akan muncul di sini.</div></label>
        <div class="row-actions"><button class="btn secondary" id="aiCopy">Salin Hasil</button></div>
      </div>`;
    const out = $('#aiOut', body);
    const inp = $('#aiIn', body);
    $('#aiClear', body).onclick = () => { inp.value=''; out.textContent='Hasil akan muncul di sini.'; if($('#aiChatLog',body)) $('#aiChatLog',body).innerHTML=''; };
    $('#aiCopy', body).onclick = () => copyText(out.textContent);
    const run = async () => {
      const text = inp.value.trim();
      if (!text) { out.textContent='Masukkan teks dulu.'; return; }
      out.textContent = 'Memproses...';
      try {
        let prompt = text;
        if (mode==='summarize') prompt = `Ringkas teks berikut dengan jelas dan padat:\n\n${text}`;
        else if (mode==='translate') prompt = `Terjemahkan teks berikut dari ${$('#aiFrom',body).value} ke ${$('#aiTo',body).value}. Hanya keluarkan hasil terjemahan.\n\n${text}`;
        else if (mode==='fix') prompt = `Perbaiki tata bahasa, ejaan, dan kejelasan teks berikut. Pertahankan maknanya. Hanya keluarkan teks yang sudah diperbaiki.\n\n${text}`;
        else if (mode==='ideas') prompt = `Berikan 10 ide konten kreatif dan spesifik berdasarkan topik ini:\n\n${text}`;
        else if (mode==='brainstorm') prompt = `Lakukan brainstorm terstruktur untuk topik berikut. Beri beberapa sudut pandang, ide, dan langkah awal:\n\n${text}`;
        else if (mode==='explaincode') prompt = `Jelaskan kode berikut dengan bahasa sederhana. Sebutkan apa yang dilakukan, input/output, dan hal penting:\n\n${text}`;
        else if (mode==='regex') prompt = `Buatkan regex untuk kebutuhan berikut. Jelaskan polanya dan beri contoh cocok/tidak cocok.\n\n${text}`;
        else if (mode==='sql') prompt = `Bantu buat query SQL untuk kebutuhan berikut. Jika ada asumsi, sebutkan singkat.\n\n${text}`;
        else if (mode==='email') prompt = `Tulis email yang baik berdasarkan kebutuhan berikut:\n\n${text}`;
        else if (mode==='caption') prompt = `Buat 5 variasi caption media sosial untuk ini:\n\n${text}`;
        else if (mode==='productname') prompt = `Buat 15 ide nama produk yang menarik untuk:\n\n${text}`;
        else if (mode==='askdoc') { const doc = $('#aiDoc',body)?.value||''; prompt = `Berdasarkan dokumen berikut, jawab pertanyaan user.\n\nDOKUMEN:\n${doc}\n\nPERTANYAAN:\n${text}`; }
        else if (mode==='tone') prompt = `Ubah nada teks berikut menjadi nada ${$('#aiTone',body).value}. Pertahankan makna.\n\n${text}`;
        else if (mode==='bullets') prompt = `Ubah teks berikut menjadi poin-poin yang rapi:\n\n${text}`;
        else if (mode==='expand') prompt = `Kembangkan teks berikut menjadi lebih lengkap dan jelas:\n\n${text}`;
        else if (mode==='simple') prompt = `Sederhanakan teks berikut agar mudah dipahami orang awam:\n\n${text}`;
        else if (mode==='quiz') prompt = `Buat 5 soal latihan (dengan kunci jawaban) dari materi berikut:\n\n${text}`;
        else if (mode==='promptbuilder') prompt = `Bantu susun prompt AI yang jelas, spesifik, dan efektif untuk kebutuhan berikut. Berikan versi prompt final:\n\n${text}`;
        else if (mode==='commit') prompt = `Buat pesan commit git yang singkat dan jelas (conventional commit jika cocok) untuk perubahan berikut:\n\n${text}`;
        else if (mode==='error') prompt = `Jelaskan error berikut, kemungkinan penyebab, dan cara memperbaikinya:\n\n${text}`;
        else if (mode==='codereview') prompt = `Review kode berikut. Fokus pada bug, risiko, dan saran perbaikan yang konkret:\n\n${text}`;
        else if (mode==='roleplay') prompt = text;
        const r = await callAI(prompt, null, {system: system || undefined});
        out.textContent = r;
      } catch(err) { out.textContent = 'Error: ' + err.message; }
    };
    $('#aiRun', body).onclick = run;
  }

  // ---------- tool renderers ----------
  function renderTool(t, body) {
    const type = t.type || '';

    // AI tools
    const aiMap = {
      'ai-chat': {mode:'chat', buttonLabel:'Kirim', placeholder:'Tulis pesan...', system:'Kamu asisten yang ramah dan membantu.'},
      'ai-summarize': {mode:'summarize', buttonLabel:'Ringkas', placeholder:'Tempel teks panjang di sini...'},
      'ai-translate': {mode:'translate', buttonLabel:'Terjemahkan', placeholder:'Teks yang mau diterjemahkan...'},
      'ai-fixwriting': {mode:'fix', buttonLabel:'Perbaiki', placeholder:'Teks yang mau diperbaiki...'},
      'ai-ideas': {mode:'ideas', buttonLabel:'Buat Ide', placeholder:'Topik atau produk kamu...'},
      'ai-brainstorm': {mode:'brainstorm', buttonLabel:'Brainstorm', placeholder:'Masalah atau topik...'},
      'ai-explaincode': {mode:'explaincode', buttonLabel:'Jelaskan Kode', placeholder:'Tempel kode di sini...'},
      'ai-regex': {mode:'regex', buttonLabel:'Buat Regex', placeholder:'Jelaskan pola yang kamu butuhkan...'},
      'ai-sql': {mode:'sql', buttonLabel:'Buat SQL', placeholder:'Jelaskan data dan hasil yang kamu mau...'},
      'ai-email': {mode:'email', buttonLabel:'Tulis Email', placeholder:'Tujuan email, penerima, poin penting...'},
      'ai-caption': {mode:'caption', buttonLabel:'Buat Caption', placeholder:'Deskripsikan foto/produk/momen...'},
      'ai-productname': {mode:'productname', buttonLabel:'Buat Nama', placeholder:'Deskripsikan produk dan targetnya...'},
      'ai-askdoc': {mode:'askdoc', buttonLabel:'Tanya', placeholder:'Pertanyaan tentang dokumen...'},
      'ai-tone': {mode:'tone', buttonLabel:'Ubah Nada', placeholder:'Teks yang mau diubah nadanya...'},
      'ai-bullets': {mode:'bullets', buttonLabel:'Jadikan Poin', placeholder:'Teks panjang...'},
      'ai-expand': {mode:'expand', buttonLabel:'Kembangkan', placeholder:'Teks singkat...'},
      'ai-simple': {mode:'simple', buttonLabel:'Sederhanakan', placeholder:'Teks rumit...'},
      'ai-quizmaker': {mode:'quiz', buttonLabel:'Buat Soal', placeholder:'Materi pelajaran...'},
      'ai-qa': {mode:'chat', buttonLabel:'Tanya', placeholder:'Pertanyaan kamu...'},
      'ai-promptbuilder': {mode:'promptbuilder', buttonLabel:'Buat Prompt', placeholder:'Jelaskan apa yang ingin kamu minta ke AI...'},
      'ai-codereview': {mode:'codereview', buttonLabel:'Review Kode', placeholder:'Tempel kode...'},
      'ai-commit': {mode:'commit', buttonLabel:'Buat Commit', placeholder:'Jelaskan perubahan...'},
      'ai-error': {mode:'error', buttonLabel:'Jelaskan Error', placeholder:'Tempel pesan error...'},
      'ai-roleplay': {mode:'roleplay', buttonLabel:'Kirim', placeholder:'Mulai roleplay...', system:'Kamu roleplay sesuai permintaan user dengan konsisten dan seru.'},
    };
    if (aiMap[type]) { renderAiTool(body, aiMap[type], type); return; }
    if (type === 'ai-keys') { renderAiKeys(body); return; }
    if (type === 'ai-models') { renderAiKeys(body, true); return; }
    if (type === 'ai-history') { renderAiHistory(body); return; }
    if (type === 'ai-systemprompt') { renderAiSystemPrompt(body); return; }
    if (type === 'ai-tokens') { renderTokenEstimator(body); return; }
    if (type === 'ai-jsonmode') { renderAiJsonHelper(body); return; }

    // Text tools
    if (type.startsWith('text-') || type.startsWith('gen-lorem') || type.startsWith('gen-quote') || type.startsWith('gen-fakeword')) { renderTextTool(t, body); return; }

    // Calculator / converter
    if (type.startsWith('calc-') || type.startsWith('conv-')) { renderCalc(t, body); return; }

    // Generators
    if (type.startsWith('gen-')) { renderGenerator(t, body); return; }

    // Dev tools
    if (type.startsWith('dev-')) { renderDev(t, body); return; }

    // Image tools
    if (type.startsWith('img-') || type.startsWith('pdf-') || type.startsWith('file-')) { renderImageTool(t, body); return; }

    // Fun
    if (type.startsWith('fun-')) { renderFun(t, body); return; }

    // Util
    if (type.startsWith('util-')) { renderUtil(t, body); return; }

    // Security
    if (type.startsWith('sec-')) { renderSecurity(t, body); return; }

    // Android
    if (type.startsWith('and-')) { renderAndroid(t, body); return; }

    // Extra
    if (type.startsWith('x-')) { renderExtra(t, body); return; }

    body.innerHTML = `<div class="out">Tool ini belum punya UI khusus. (${esc(type)})</div>`;
  }

  function renderAiTool(body, cfg, type) {
    if (type === 'ai-chat') { renderAiChat(body); return; }
    if (type === 'ai-askdoc') {
      body.innerHTML = `
        <div class="tool-ui">
          <div class="help">Tempel dokumen/teks panjang, lalu ajukan pertanyaan. Butuh API key AI.</div>
          <label class="field"><span>Dokumen</span><textarea id="aiDoc" placeholder="Tempel dokumen di sini..." style="min-height:160px"></textarea></label>
          <label class="field"><span>Pertanyaan</span><textarea id="aiIn" placeholder="Apa yang ingin kamu tanyakan dari dokumen ini?"></textarea></label>
          <div class="row-actions"><button class="btn secondary" id="aiClear">Bersihkan</button><button class="btn" id="aiRun">Tanya AI</button></div>
          <label class="field"><span>Jawaban</span><div class="out" id="aiOut">Hasil akan muncul di sini.</div></label>
          <div class="row-actions"><button class="btn secondary" id="aiCopy">Salin</button></div>
        </div>`;
      const out=$('#aiOut',body), inp=$('#aiIn',body), doc=$('#aiDoc',body);
      $('#aiClear',body).onclick=()=>{inp.value=''; out.textContent='Hasil akan muncul di sini.';};
      $('#aiCopy',body).onclick=()=>copyText(out.textContent);
      $('#aiRun',body).onclick=async()=>{
        const q=inp.value.trim(), d=doc.value.trim();
        if(!d||!q){out.textContent='Isi dokumen dan pertanyaan dulu.';return;}
        out.textContent='Memproses...';
        try{ out.textContent = await callAI(`Berdasarkan dokumen berikut, jawab pertanyaan user dengan jelas.\n\nDOKUMEN:\n${d.slice(0,12000)}\n\nPERTANYAAN:\n${q}`); }
        catch(err){ out.textContent='Error: '+err.message; }
      };
      return;
    }
    aiToolUI(body, cfg);
  }

  function renderAiChat(body) {
    body.innerHTML = `
      <div class="tool-ui">
        <div class="help">Chat AI langsung dari browser. API key kamu disimpan lokal.</div>
        <div id="chatLog" class="out" style="min-height:220px;max-height:42vh;overflow:auto"></div>
        <label class="field"><span>Pesan</span><textarea id="chatIn" placeholder="Tulis pesan..." style="min-height:90px"></textarea></label>
        <div class="row-actions">
          <button class="btn secondary" id="chatClear">Hapus Chat</button>
          <button class="btn" id="chatSend">Kirim</button>
        </div>
      </div>`;
    const log = $('#chatLog', body);
    const inp = $('#chatIn', body);
    let msgs = store.get('aiChat', []);
    const renderLog = () => {
      log.innerHTML = msgs.length ? msgs.map(m=>`<div style="margin-bottom:10px"><strong>${m.role==='user'?'Kamu':'AI'}:</strong><div style="margin-top:4px;white-space:pre-wrap">${esc(m.content)}</div></div>`).join('') : '<span class="muted">Mulai percakapan...</span>';
      log.scrollTop = log.scrollHeight;
    };
    renderLog();
    $('#chatClear',body).onclick=()=>{ msgs=[]; store.set('aiChat',msgs); renderLog(); };
    $('#chatSend',body).onclick=async()=>{
      const text = inp.value.trim(); if(!text) return;
      inp.value=''; msgs.push({role:'user',content:text}); msgs = msgs.slice(-20); renderLog();
      msgs.push({role:'assistant',content:'...'}); renderLog();
      try {
        const cfg=getAiCfg(); if(!cfg.key) throw new Error('API key belum diisi. Buka pengaturan AI (🤖).');
        let reply;
        if (cfg.provider==='gemini') {
          const base=cfg.endpoint.replace(/\/$/,'');
          const url=`${base}/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.key)}`;
          const contents = msgs.filter(m=>m.content!=='...').map(m=>({role:m.role==='user'?'user':'model', parts:[{text:m.content}]}));
          const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents,generationConfig:{maxOutputTokens:1024,temperature:0.7}})});
          const data=await res.json(); if(!res.ok) throw new Error(data.error?.message||'Request gagal');
          reply=(data.candidates?.[0]?.content?.parts||[]).map(p=>p.text||'').join('').trim()||'(kosong)';
        } else {
          const res=await fetch(cfg.endpoint,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+cfg.key},body:JSON.stringify({model:cfg.model,messages:[{role:'system',content:'Kamu asisten yang ramah dan membantu.'},...msgs.filter(m=>m.content!=='...').slice(-12)],temperature:0.7,max_tokens:1024})});
          const data=await res.json(); if(!res.ok) throw new Error(data.error?.message||data.message||'Request gagal');
          reply=data.choices?.[0]?.message?.content?.trim()||'(kosong)';
        }
        msgs[msgs.length-1]={role:'assistant',content:reply};
      } catch(err) { msgs[msgs.length-1]={role:'assistant',content:'Error: '+err.message}; }
      store.set('aiChat', msgs.slice(-20)); renderLog();
    };
  }

  function renderAiKeys(body, focusModel) {
    const cfg=getAiCfg();
    body.innerHTML = `<div class="tool-ui">
      <div class="help">Simpan API key AI milikmu. Disimpan lokal di browser (localStorage) perangkat ini.</div>
      <label class="field"><span>Provider</span><select id="kProv"><option value="openai">OpenAI-compatible</option><option value="gemini">Google Gemini</option><option value="groq">Groq</option><option value="openrouter">OpenRouter</option><option value="custom">Custom</option></select></label>
      <label class="field"><span>Endpoint</span><input id="kEnd" type="url"></label>
      <label class="field"><span>Model</span><input id="kModel" type="text"></label>
      <label class="field"><span>API Key</span><input id="kKey" type="password" placeholder="Masukkan API key"></label>
      <div class="row-actions"><button class="btn secondary" id="kClear">Hapus Key</button><button class="btn" id="kSave">Simpan</button></div>
      <div id="kStatus" class="status"></div>
    </div>`;
    $('#kProv',body).value=cfg.provider; $('#kEnd',body).value=cfg.endpoint; $('#kModel',body).value=cfg.model; $('#kKey',body).value=cfg.key;
    $('#kProv',body).onchange=e=>{ const d=aiDefaults[e.target.value]||aiDefaults.custom; if(d.endpoint)$('#kEnd',body).value=d.endpoint; if(d.model)$('#kModel',body).value=d.model; };
    $('#kSave',body).onclick=()=>{ setAiCfg({provider:$('#kProv',body).value,endpoint:$('#kEnd',body).value.trim(),model:$('#kModel',body).value.trim(),key:$('#kKey',body).value.trim()}); $('#kStatus',body).textContent='Tersimpan.'; $('#kStatus',body).className='status ok'; };
    $('#kClear',body).onclick=()=>{ const c=getAiCfg(); c.key=''; setAiCfg(c); $('#kKey',body).value=''; $('#kStatus',body).textContent='API key dihapus.'; $('#kStatus',body).className='status ok'; };
  }
  function renderAiHistory(body){
    const msgs=store.get('aiChat',[]);
    body.innerHTML=`<div class="tool-ui"><div class="row-actions"><button class="btn secondary" id="hCopy">Salin</button><button class="btn secondary" id="hClear">Hapus Riwayat</button></div><div class="out" id="hOut" style="min-height:180px"></div></div>`;
    const out=$('#hOut',body);
    const render=()=>{ const m=store.get('aiChat',[]); out.textContent = m.length? m.map(x=>`${x.role==='user'?'Kamu':'AI'}: ${x.content}`).join('\n\n') : 'Belum ada riwayat chat.'; };
    render();
    $('#hCopy',body).onclick=()=>copyText(out.textContent);
    $('#hClear',body).onclick=()=>{ store.set('aiChat',[]); render(); };
  }
  function renderAiSystemPrompt(body){
    const cfg=getAiCfg();
    body.innerHTML=`<div class="tool-ui"><label class="field"><span>System Prompt</span><textarea id="sp" placeholder="Contoh: Kamu asisten yang jawab singkat dan ramah.">${esc(store.get('aiSystemPrompt',''))}</textarea></label><div class="row-actions"><button class="btn" id="spSave">Simpan</button></div><div id="spS" class="status"></div></div>`;
    $('#spSave',body).onclick=()=>{ store.set('aiSystemPrompt',$('#sp',body).value); $('#spS',body).textContent='Tersimpan.'; $('#spS',body).className='status ok'; };
  }
  function renderTokenEstimator(body){
    body.innerHTML=`<div class="tool-ui"><label class="field"><span>Teks</span><textarea id="tkIn" placeholder="Tempel teks..."></textarea></label><div class="result-box"><div class="result-big" id="tkN">0</div><p class="result-label">Perkiraan token</p></div><div class="kv" id="tkKv"></div><p class="help">Perkiraan kasar (~4 karakter/token untuk Inggris, ~2-3 untuk bahasa Indonesia). Untuk angka pasti, gunakan tokenizer resmi model.</p></div>`;
    const inp=$('#tkIn',body), n=$('#tkN',body), kv=$('#tkKv',body);
    const calc=()=>{ const t=inp.value; const chars=t.length; const words=(t.trim().match(/\S+/g)||[]).length; const est=Math.max(0, Math.ceil(chars/4)); n.textContent=est.toLocaleString('id-ID'); kv.innerHTML=`<div class="kv-row"><span class="kv-k">Karakter</span><span class="kv-v">${chars}</span></div><div class="kv-row"><span class="kv-k">Kata</span><span class="kv-v">${words}</span></div><div class="kv-row"><span class="kv-k">Perkiraan token (ID)</span><span class="kv-v">${Math.ceil(chars/3)}</span></div>`; };
    inp.addEventListener('input',calc); calc();
  }
  function renderAiJsonHelper(body){
    body.innerHTML=`<div class="tool-ui"><div class="help">Bantu membuat prompt agar AI mengeluarkan JSON valid.</div><label class="field"><span>Deskripsi output yang kamu mau</span><textarea id="jhIn" placeholder="Contoh: daftar 5 produk dengan field name, price, category"></textarea></label><div class="row-actions"><button class="btn" id="jhMake">Buat Prompt</button></div><label class="field"><span>Prompt</span><textarea id="jhOut" style="min-height:180px"></textarea></label><div class="row-actions"><button class="btn secondary" id="jhCopy">Salin</button></div></div>`;
    $('#jhMake',body).onclick=()=>{ const v=$('#jhIn',body).value.trim(); $('#jhOut',body).value = `Kembalikan HANYA JSON valid tanpa markdown, tanpa penjelasan.\n\nTugas:\n${v}\n\nAturan:\n- Output harus JSON yang bisa di-parse.\n- Gunakan key dalam bahasa Inggris snake_case.\n- Jika data tidak ada, gunakan null.\n- Jangan tambahkan teks di luar JSON.`; };
    $('#jhCopy',body).onclick=()=>copyText($('#jhOut',body).value);
  }

  // ---------- TEXT TOOLS ----------
  function renderTextTool(t, body) {
    const type = t.type;
    // simple one-input/one-output tools
    const simple = {
      'text-upper': s=>s.toUpperCase(),
      'text-lower': s=>s.toLowerCase(),
      'text-title': s=>s.toLowerCase().replace(/(^|[\s\-\(\[\"])(\S)/g, (m,a,b)=>a+b.toUpperCase()),
      'text-sentence': s=>s.toLowerCase().replace(/(^\s*\S|[.!?]\s+\S)/g, m=>m.toUpperCase()),
      'text-reverse': s=>[...s].reverse().join(''),
      'text-reversewords': s=>s.split(/\s+/).reverse().join(' '),
      'text-trimspaces': s=>s.replace(/[ \t]+/g,' ').replace(/ *\n */g,'\n').trim(),
      'text-nobreaks': s=>s.replace(/\n+/g,' ').replace(/\s+/g,' ').trim(),
      'text-linenum': s=>s.split('\n').map((l,i)=>`${i+1}. ${l}`).join('\n'),
      'text-dedupe': s=>[...new Set(s.split('\n'))].join('\n'),
      'text-sortaz': s=>s.split('\n').sort((a,b)=>a.localeCompare(b,'id')).join('\n'),
      'text-sortza': s=>s.split('\n').sort((a,b)=>b.localeCompare(a,'id')).join('\n'),
      'text-slug': s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,''),
      'text-unslug': s=>s.replace(/[-_]+/g,' ').replace(/\b\w/g,c=>c.toUpperCase()),
      'text-binary': s=>[...s].map(c=>c.charCodeAt(0).toString(2).padStart(8,'0')).join(' '),
      'text-frombinary': s=>s.trim().split(/\s+/).map(b=>String.fromCharCode(parseInt(b,2))).join(''),
      'text-hex': s=>[...s].map(c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join(' '),
      'text-fromhex': s=>s.trim().split(/\s+/).map(h=>String.fromCharCode(parseInt(h,16))).join(''),
      'text-rot13': s=>s.replace(/[a-zA-Z]/g,c=>String.fromCharCode((c<='Z'?90:122)>=(c=c.charCodeAt(0)+13)?c:c-26)),
      'text-b64e': s=>{ try{return btoa(unescape(encodeURIComponent(s)));}catch(e){return 'Error: '+e.message;} },
      'text-b64d': s=>{ try{return decodeURIComponent(escape(atob(s.trim())));}catch(e){return 'Error: Base64 tidak valid';} },
      'text-urle': s=>encodeURIComponent(s),
      'text-urld': s=>{ try{return decodeURIComponent(s);}catch(e){return 'Error: URL tidak valid';} },
      'text-htmle': s=>s.replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])),
      'text-htmld': s=>{ const t=document.createElement('textarea'); t.innerHTML=s; return t.value; },
      'text-jsonpretty': s=>{ try{return JSON.stringify(JSON.parse(s),null,2);}catch(e){return 'JSON tidak valid: '+e.message;} },
      'text-jsonmin': s=>{ try{return JSON.stringify(JSON.parse(s));}catch(e){return 'JSON tidak valid: '+e.message;} },
      'text-striphtml': s=>{ const d=document.createElement('div'); d.innerHTML=s; return d.textContent||d.innerText||''; },
      'text-nopunct': s=>s.replace(/[^\p{L}\p{N}\s]/gu,''),
      'text-onlynums': s=>(s.match(/[0-9]/g)||[]).join(''),
      'text-onlyletters': s=>(s.match(/[\p{L}\s]/gu)||[]).join(''),
      'text-nonums': s=>s.replace(/[0-9]/g,''),
      'text-noemoji': s=>s.replace(/(\p{Extended_Pictographic}|\p{Emoji_Presentation}|\uFE0F|\u200D)/gu,''),
      'text-camel2snake': s=>s.replace(/([a-z0-9])([A-Z])/g,'$1_$2').replace(/[\s\-]+/g,'_').toLowerCase(),
      'text-snake2camel': s=>s.toLowerCase().replace(/[_\-\s]+(.)/g,(_,c)=>c.toUpperCase()),
      'text-kebab2camel': s=>s.toLowerCase().replace(/[-_\s]+(.)/g,(_,c)=>c.toUpperCase()),
      'text-novowel': s=>s.replace(/[aiueoAIUEO]/g,''),
      'text-randcase': s=>[...s].map(c=>Math.random()>.5?c.toUpperCase():c.toLowerCase()).join(''),
      'text-noempty': s=>s.split('\n').filter(l=>l.trim()!=='').join('\n'),
      'text-shufflelines': s=>{ const a=s.split('\n'); for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]];} return a.join('\n'); },
      'text-uniquewords': s=>[...new Set((s.toLowerCase().match(/[\p{L}\p{N}']+/gu)||[]))].join('\n'),
      'text-noaccent': s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,''),
      'text-tab2space': s=>s.replace(/\t/g,'  '),
      'text-space2tab': s=>s.replace(/ {2}/g,'\t'),
      'text-comma2line': s=>s.split(',').map(x=>x.trim()).join('\n'),
      'text-line2comma': s=>s.split('\n').map(x=>x.trim()).filter(Boolean).join(', '),
      'text-sentsplit': s=>s.replace(/([.!?])\s+/g,'$1\n'),
      'text-nohtmlcomments': s=>s.replace(/<!--[\s\S]*?-->/g,''),
      'text-quotelines': s=>s.split('\n').map(l=>`"${l.replace(/"/g,'\\"')}"`).join('\n'),
      'text-unquotelines': s=>s.split('\n').map(l=>l.replace(/^["']|["']$/g,'')).join('\n'),
      'text-dedupewords': s=>s.replace(/\b(\S+)(\s+\1\b)+/gi,'$1'),
      'text-trim': s=>s.trim(),
    };

    if (type === 'text-count') {
      body.innerHTML = `<div class="tool-ui"><label class="field"><span>Teks</span><textarea id="in" placeholder="Ketik atau tempel teks..."></textarea></label><div class="kv" id="kv"></div></div>`;
      const inp=$('#in',body), kv=$('#kv',body);
      const calc=()=>{ const t=inp.value; const words=(t.trim().match(/\S+/g)||[]).length; const chars=t.length; const nospace=t.replace(/\s/g,'').length; const lines=t?t.split('\n').length:0; const sents=(t.match(/[.!?]+(\s|$)/g)||[]).length || (t.trim()?1:0); const paras=(t.trim().split(/\n\s*\n/).filter(Boolean)).length || (t.trim()?1:0); kv.innerHTML = [['Kata',words],['Karakter',chars],['Karakter (tanpa spasi)',nospace],['Kalimat',sents],['Baris',lines],['Paragraf',paras],['Waktu baca',Math.ceil(words/200)+' menit']].map(([k,v])=>`<div class="kv-row"><span class="kv-k">${k}</span><span class="kv-v">${v}</span></div>`).join(''); };
      inp.addEventListener('input',calc); calc(); return;
    }
    if (type === 'text-replace') {
      body.innerHTML = `<div class="tool-ui"><label class="field"><span>Teks</span><textarea id="in"></textarea></label><div class="row"><label class="field"><span>Cari</span><input id="find"></label><label class="field"><span>Ganti dengan</span><input id="rep"></label></div><label class="field" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="cs" style="width:auto"> <span>Case sensitive</span></label><div class="row-actions"><button class="btn" id="run">Ganti</button></div><label class="field"><span>Hasil</span><textarea id="out" readonly></textarea></label><div class="row-actions"><button class="btn secondary" id="copy">Salin</button></div></div>`;
      $('#run',body).onclick=()=>{ const t=$('#in',body).value, f=$('#find',body).value, r=$('#rep',body).value; if(!f){$('#out',body).value=t;return;} const flags=$('#cs',body).checked?'g':'gi'; $('#out',body).value=t.replace(new RegExp(f.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),flags),r); };
      $('#copy',body).onclick=()=>copyText($('#out',body).value); return;
    }
    if (type === 'text-diff') { renderDiff(body); return; }
    if (type === 'text-case-convert' || type === 'text-lorem' || type==='gen-lorem') { renderLorem(body); return; }
    if (type === 'gen-quote') { renderQuote(body); return; }
    if (type === 'text-palindrome') { renderPalindrome(body); return; }
    if (type === 'text-anagram') { renderAnagram(body); return; }
    if (type === 'text-repeat') { renderRepeat(body); return; }
    if (type === 'text-extract' || type==='text-emails'||type==='text-urls'||type==='text-numbers'||type==='text-mentions'||type==='text-gethashtags'||type==='text-phones') { renderExtract(t, body); return; }
    if (type === 'text-wordfreq' || type==='text-charfreq') { renderFreq(t,body); return; }
    if (type === 'text-morse' || type==='text-frommorse') { renderMorse(t,body); return; }
    if (type === 'text-caesar') { renderCaesar(body); return; }
    if (type === 'text-affix') { renderAffix(body); return; }
    if (type === 'text-join' || type==='text-split') { renderJoinSplit(t,body); return; }
    if (type === 'text-censor') { renderCensor(body); return; }
    if (type === 'text-trunc' || type==='text-wrap') { renderTruncWrap(t,body); return; }
    if (type === 'text-jsontocsv' || type==='text-csvtojson' || type==='text-csv2md') { renderDataConvert(t,body); return; }
    if (type === 'text-sumnums') { renderSumNums(body); return; }
    if (type === 'text-longest') { renderLongest(body); return; }
    if (type === 'text-readtime' || type==='text-speaktime') { renderReadSpeak(t,body); return; }
    if (type === 'text-hashtag') { renderHashtagMake(body); return; }
    if (type === 'text-nato' || type==='text-fromnato') { renderNato(t,body); return; }
    if (type === 'text-leet') { simpleRun(body,'Ubah ke l33t', s=>s.replace(/a/gi,'4').replace(/e/gi,'3').replace(/i/gi,'1').replace(/o/gi,'0').replace(/s/gi,'5').replace(/t/gi,'7')); return; }
    if (type === 'text-upside') { simpleRun(body,'Balik Teks', upsideDown); return; }
    if (type === 'text-zalgo') { simpleRun(body,'Zalgo-kan', zalgo); return; }
    if (type === 'text-tiny') { simpleRun(body,'Kecilkan', toTiny); return; }
    if (type === 'text-strike') { simpleRun(body,'Coret', s=>[...s].map(c=>c+'\u0336').join('')); return; }
    if (type === 'text-vapor') { simpleRun(body,'Vaporwave', s=>[...s].map(c=>{const code=c.charCodeAt(0); return code>=33&&code<=126?String.fromCharCode(code+65248):c;}).join('')); return; }
    if (type === 'text-spoiler') { simpleRun(body,'Buat Spoiler', s=>[...s].map(c=>c.trim()?`||${c}||`:c).join('')); return; }
    if (type === 'text-bolduni') { simpleRun(body,'Tebalkan', s=>toUnicodeStyle(s,'bold')); return; }
    if (type === 'text-italicuni') { simpleRun(body,'Miringkan', s=>toUnicodeStyle(s,'italic')); return; }
    if (type === 'text-monouni') { simpleRun(body,'Monospace', s=>toUnicodeStyle(s,'mono')); return; }
    if (type === 'text-altcase') { simpleRun(body,'Alternating', s=>{let up=false; return [...s].map(c=>/[a-zA-Z]/.test(c)?((up=!up)?c.toUpperCase():c.toLowerCase()):c).join('');}); return; }
    if (type === 'text-invisible') { renderInvisible(body); return; }
    if (type === 'text-scramble') { simpleRun(body,'Acak Huruf', s=>s.split(/(\s+)/).map(w=>{ if(w.length<4||/\s/.test(w)) return w; const mid=[...w.slice(1,-1)].sort(()=>Math.random()-.5).join(''); return w[0]+mid+w[w.length-1]; }).join('')); return; }
    if (type === 'text-slugcount') { simpleRun(body,'Hitung', s=>`Karakter: ${s.length}\nSlug: ${s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')}\nPanjang slug: ${s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').length}`); return; }
    if (type === 'text-dupewords') { simpleRun(body,'Cari Duplikat', s=>{ const words=(s.toLowerCase().match(/[\p{L}\p{N}']+/gu)||[]); const map={}; words.forEach(w=>map[w]=(map[w]||0)+1); const dup=Object.entries(map).filter(([,v])=>v>1).sort((a,b)=>b[1]-a[1]); return dup.length?dup.map(([w,c])=>`${w}: ${c}`).join('\n'):'Tidak ada kata duplikat.'; }); return; }
    if (type === 'text-hashtagcount') { simpleRun(body,'Hitung Hashtag', s=>{ const tags=s.match(/#[\p{L}\p{N}_]+/gu)||[]; return `Jumlah: ${tags.length}\n\n${tags.join('\n')}`; }); return; }

    if (simple[type]) { simpleRun(body, t.name, simple[type]); return; }

    // generic fallback for text-like tools
    simpleRun(body, t.name, s=>s);
  }

  function simpleRun(body, label, fn) {
    body.innerHTML = `<div class="tool-ui">
      <label class="field"><span>Input</span><textarea id="in" placeholder="Ketik atau tempel teks..."></textarea></label>
      <div class="row-actions"><button class="btn secondary" id="clear">Bersihkan</button><button class="btn" id="run">${esc(label)}</button></div>
      <label class="field"><span>Hasil</span><textarea id="out" readonly placeholder="Hasil muncul di sini..."></textarea></label>
      <div class="row-actions"><button class="btn secondary" id="copy">Salin</button><button class="btn secondary" id="swap">Pakai sebagai input</button></div>
    </div>`;
    const inp=$('#in',body), out=$('#out',body);
    const run=()=>{ try{ out.value = fn(inp.value); }catch(e){ out.value='Error: '+e.message; } };
    $('#run',body).onclick=run;
    $('#clear',body).onclick=()=>{ inp.value=''; out.value=''; inp.focus(); };
    $('#copy',body).onclick=()=>copyText(out.value);
    $('#swap',body).onclick=()=>{ inp.value=out.value; out.value=''; inp.focus(); };
    inp.addEventListener('input', debounce(run, 200));
  }
  function upsideDown(s){
    const map = {'a':'ɐ','b':'q','c':'ɔ','d':'p','e':'ǝ','f':'ɟ','g':'ƃ','h':'ɥ','i':'ᴉ','j':'ɾ','k':'ʞ','l':'l','m':'ɯ','n':'u','o':'o','p':'d','q':'b','r':'ɹ','s':'s','t':'ʇ','u':'n','v':'ʌ','w':'ʍ','x':'x','y':'ʎ','z':'z','A':'∀','B':'B','C':'Ɔ','D':'D','E':'Ǝ','F':'Ⅎ','G':'פ','H':'H','I':'I','J':'ſ','K':'K','L':'˥','M':'W','N':'N','O':'O','P':'Ԁ','Q':'Q','R':'R','S':'S','T':'┴','U':'∩','V':'Λ','W':'M','X':'X','Y':'⅄','Z':'Z','0':'0','1':'Ɩ','2':'ᄅ','3':'Ɛ','4':'ㄣ','5':'ϛ','6':'9','7':'ㄥ','8':'8','9':'6','.':'˙',',':'\'','?':'¿','!':'¡','"':',,','\'':',','(' :')',')':'(','[':']',']':'[','{':'}','}':'{','<':'>','>':'<','&':'⅋','_':'‾'};
    return [...s].reverse().map(c=>map[c]||map[c.toLowerCase()]||c).join('');
  }
  function zalgo(s){
    const marks = ['\u0300','\u0301','\u0302','\u0303','\u0304','\u0305','\u0306','\u0307','\u0308','\u0309','\u030A','\u030B','\u030C','\u030D','\u030E','\u030F','\u0310','\u0311','\u0312','\u0313','\u0314','\u0315','\u031A','\u031B','\u033D','\u033E','\u033F','\u0340','\u0341','\u0342','\u0343','\u0344'];
    return [...s].map(c=>{ if(c===' ') return c; let r=c; const n=1+Math.floor(Math.random()*4); for(let i=0;i<n;i++) r+=marks[Math.floor(Math.random()*marks.length)]; return r; }).join('');
  }
  function toTiny(s){
    const map={'a':'ᴀ','b':'ʙ','c':'ᴄ','d':'ᴅ','e':'ᴇ','f':'ꜰ','g':'ɢ','h':'ʜ','i':'ɪ','j':'ᴊ','k':'ᴋ','l':'ʟ','m':'ᴍ','n':'ɴ','o':'ᴏ','p':'ᴘ','q':'ǫ','r':'ʀ','s':'ꜱ','t':'ᴛ','u':'ᴜ','v':'ᴠ','w':'ᴡ','x':'x','y':'ʏ','z':'ᴢ'};
    return [...s].map(c=>map[c.toLowerCase()]||c).join('');
  }
  function toUnicodeStyle(s, style){
    const A='ABCDEFGHIJKLMNOPQRSTUVWXYZ', a='abcdefghijklmnopqrstuvwxyz', d='0123456789';
    const sets={
      bold:{A:Array.from('𝐀𝐁𝐂𝐃𝐄𝐅𝐆𝐇𝐈𝐉𝐊𝐋𝐌𝐍𝐎𝐏𝐐𝐑𝐒𝐓𝐔𝐕𝐖𝐗𝐘𝐙'),a:Array.from('𝐚𝐛𝐜𝐝𝐞𝐟𝐠𝐡𝐢𝐣𝐤𝐥𝐦𝐧𝐨𝐩𝐪𝐫𝐬𝐭𝐮𝐯𝐰𝐱𝐲𝐳'),d:Array.from('𝟎𝟏𝟐𝟑𝟒𝟓𝟔𝟕𝟖𝟗')},
      italic:{A:Array.from('𝐴𝐵𝐶𝐷𝐸𝐹𝐺𝐻𝐼𝐽𝐾𝐿𝑀𝑁𝑂𝑃𝑄𝑅𝑆𝑇𝑈𝑉𝑊𝑋𝑌𝑍'),a:Array.from('𝑎𝑏𝑐𝑑𝑒𝑓𝑔ℎ𝑖𝑗𝑘𝑙𝑚𝑛𝑜𝑝𝑞𝑟𝑠𝑡𝑢𝑣𝑤𝑥𝑦𝑧'),d:Array.from(d)},
      mono:{A:Array.from('𝙰𝙱𝙲𝙳𝙴𝙵𝙶𝙷𝙸𝙹𝙺𝙻𝙼𝙽𝙾𝙿𝚀𝚁𝚂𝚃𝚄𝚅𝚆𝚇𝚈𝚉'),a:Array.from('𝚊𝚋𝚌𝚍𝚎𝚏𝚐𝚑𝚒𝚓𝚔𝚕𝚖𝚗𝚘𝚙𝚚𝚛𝚜𝚝𝚞𝚟𝚠𝚡𝚢𝚣'),d:Array.from('𝟶𝟷𝟸𝟹𝟺𝟻𝟼𝟽𝟾𝟿')}
    };
    const m=sets[style]; if(!m) return s;
    return [...s].map(c=>{ const ia=A.indexOf(c); if(ia>-1) return m.A[ia]; const ib=a.indexOf(c); if(ib>-1) return m.a[ib]; const ic=d.indexOf(c); if(ic>-1) return m.d[ic]; return c; }).join('');
  }

  function renderDiff(body){
    body.innerHTML=`<div class="tool-ui"><div class="row"><label class="field"><span>Teks A</span><textarea id="a" style="min-height:140px"></textarea></label><label class="field"><span>Teks B</span><textarea id="b" style="min-height:140px"></textarea></label></div><div class="row-actions"><button class="btn" id="run">Bandingkan</button></div><div class="out mono" id="out" style="min-height:120px"></div></div>`;
    $('#run',body).onclick=()=>{
      const a=$('#a',body).value.split('\n'), b=$('#b',body).value.split('\n');
      const max=Math.max(a.length,b.length); let out=[]; let same=0;
      for(let i=0;i<max;i++){ if(a[i]===b[i]){same++;} else { if(a[i]!==undefined) out.push('- '+a[i]); if(b[i]!==undefined) out.push('+ '+b[i]); } }
      $('#out',body).textContent = out.length? out.join('\n') : 'Kedua teks sama.';
      $('#out',body).insertAdjacentHTML('beforebegin',''); 
    };
  }
  function renderLorem(body){
    body.innerHTML=`<div class="tool-ui"><div class="row"><label class="field"><span>Jumlah</span><input id="n" type="number" value="3" min="1" max="50"></label><label class="field"><span>Tipe</span><select id="kind"><option value="para">Paragraf</option><option value="sent">Kalimat</option><option value="word">Kata</option></select></label></div><div class="row-actions"><button class="btn" id="run">Buat</button></div><label class="field"><span>Hasil</span><textarea id="out" style="min-height:180px"></textarea></label><div class="row-actions"><button class="btn secondary" id="copy">Salin</button></div></div>`;
    const words='lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur'.split(' ');
    $('#run',body).onclick=()=>{
      const n=Math.max(1,Math.min(50,parseInt($('#n',body).value)||3)); const kind=$('#kind',body).value;
      const randWord=()=>words[Math.floor(Math.random()*words.length)];
      const makeSent=()=>{ const len=6+Math.floor(Math.random()*10); let s=Array.from({length:len},randWord).join(' '); return s.charAt(0).toUpperCase()+s.slice(1)+'.'; };
      const makePara=()=>Array.from({length:3+Math.floor(Math.random()*4)},makeSent).join(' ');
      let out='';
      if(kind==='word') out=Array.from({length:n},randWord).join(' ');
      else if(kind==='sent') out=Array.from({length:n},makeSent).join(' ');
      else out=Array.from({length:n},makePara).join('\n\n');
      $('#out',body).value=out;
    };
    $('#run',body).click(); $('#copy',body).onclick=()=>copyText($('#out',body).value);
  }
  function renderQuote(body){
    const quotes = [
      ["Mulai dari yang kecil, tapi jangan berhenti.","Anonim"],["Konsisten mengalahkan sempurna.","Anonim"],["Fokus pada progres, bukan perfeksi.","Anonim"],
      ["Hari ini sulit, tapi kamu lebih kuat.","Anonim"],["Satu langkah kecil tetap langkah maju.","Anonim"],["Belajar pelan-pelan juga tetap belajar.","Anonim"],
      ["Jangan bandingkan bab 1 kamu dengan bab 20 orang lain.","Anonim"],["Disiplin adalah bentuk sayang pada diri sendiri.","Anonim"],
      ["Kalau lelah, istirahat. Jangan menyerah.","Anonim"],["Yang penting selesai, baru disempurnakan.","Anonim"],
      ["Kerja keras diam-diam, hasilnya bising sendiri.","Anonim"],["Gagal itu data, bukan akhir.","Anonim"]
    ];
    body.innerHTML=`<div class="tool-ui"><div class="result-box" style="text-align:center;padding:28px 18px"><p id="q" style="font-size:1.2rem;font-weight:700;margin:0 0 8px;line-height:1.5"></p><p id="a" class="muted" style="margin:0"></p></div><div class="row-actions"><button class="btn" id="new">Kutipan Lain</button><button class="btn secondary" id="copy">Salin</button></div></div>`;
    const pick=()=>{ const [q,a]=quotes[Math.floor(Math.random()*quotes.length)]; $('#q',body).textContent='“'+q+'”'; $('#a',body).textContent='— '+a; };
    pick(); $('#new',body).onclick=pick; $('#copy',body).onclick=()=>copyText($('#q',body).textContent+' '+$('#a',body).textContent);
  }
  function renderPalindrome(body){
    body.innerHTML=`<div class="tool-ui"><label class="field"><span>Teks</span><input id="in" placeholder="contoh: katak"></label><div class="row-actions"><button class="btn" id="run">Cek</button></div><div class="result-box" id="out"></div></div>`;
    $('#run',body).onclick=()=>{ const raw=$('#in',body).value; const clean=raw.toLowerCase().replace(/[^a-z0-9\p{L}\p{N}]/gu,''); const rev=[...clean].reverse().join(''); const ok=clean.length>0 && clean===rev; $('#out',body).innerHTML=`<div class="result-big">${ok?'✅ Palindrom':'❌ Bukan palindrom'}</div><p class="result-label">Bersih: ${esc(clean)} | Balik: ${esc(rev)}</p>`; };
  }
  function renderAnagram(body){
    body.innerHTML=`<div class="tool-ui"><div class="row"><label class="field"><span>Kata 1</span><input id="a"></label><label class="field"><span>Kata 2</span><input id="b"></label></div><div class="row-actions"><button class="btn" id="run">Cek</button></div><div class="result-box" id="out"></div></div>`;
    $('#run',body).onclick=()=>{ const norm=s=>[...s.toLowerCase().replace(/[^a-z0-9\p{L}\p{N}]/gu,'')].sort().join(''); const a=$('#a',body).value,b=$('#b',body).value; const ok=a.trim()&&b.trim()&&norm(a)===norm(b); $('#out',body).innerHTML=`<div class="result-big">${ok?'✅ Anagram':'❌ Bukan anagram'}</div>`; };
  }
  function renderRepeat(body){
    body.innerHTML=`<div class="tool-ui"><label class="field"><span>Teks</span><textarea id="in"></textarea></label><div class="row"><label class="field"><span>Jumlah</span><input id="n" type="number" value="3" min="1" max="1000"></label><label class="field"><span>Pemisah</span><select id="sep"><option value="\\n">Baris baru</option><option value=" ">Spasi</option><option value=", ">Koma</option><option value="">Tanpa pemisah</option></select></label></div><div class="row-actions"><button class="btn" id="run">Ulangi</button></div><label class="field"><span>Hasil</span><textarea id="out"></textarea></label><div class="row-actions"><button class="btn secondary" id="copy">Salin</button></div></div>`;
    $('#run',body).onclick=()=>{ const n=Math.max(1,Math.min(1000,parseInt($('#n',body).value)||1)); const sep=$('#sep',body).value.replace(/\\n/g,'\n'); $('#out',body).value=Array(n).fill($('#in',body).value).join(sep); };
    $('#copy',body).onclick=()=>copyText($('#out',body).value);
  }
  function renderExtract(t,body){
    body.innerHTML=`<div class="tool-ui"><label class="field"><span>Teks</span><textarea id="in" style="min-height:160px" placeholder="Tempel teks di sini..."></textarea></label><div class="row-actions"><button class="btn" id="run">Ambil</button></div><label class="field"><span>Hasil</span><textarea id="out" readonly></textarea></label><div class="row-actions"><button class="btn secondary" id="copy">Salin</button></div></div>`;
    $('#run',body).onclick=()=>{
      const s=$('#in',body).value; let res=[];
      if(t.type==='text-emails') res=s.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g)||[];
      else if(t.type==='text-urls') res=s.match(/https?:\/\/[^\s)>"']+/g)||[];
      else if(t.type==='text-numbers') res=s.match(/-?\d+(?:[.,]\d+)?/g)||[];
      else if(t.type==='text-mentions') res=s.match(/@[\p{L}\p{N}_\.]+/gu)||[];
      else if(t.type==='text-gethashtags') res=s.match(/#[\p{L}\p{N}_]+/gu)||[];
      else if(t.type==='text-phones') res=s.match(/(?:\+?\d[\d\s\-().]{7,}\d)/g)||[];
      $('#out',body).value = res.length ? [...new Set(res)].join('\n') : 'Tidak ditemukan.';
    };
    $('#copy',body).onclick=()=>copyText($('#out',body).value);
  }
  function renderFreq(t,body){
    body.innerHTML=`<div class="tool-ui"><label class="field"><span>Teks</span><textarea id="in"></textarea></label><div class="row-actions"><button class="btn" id="run">Hitung</button></div><div class="out mono" id="out"></div></div>`;
    $('#run',body).onclick=()=>{
      const s=$('#in',body).value; const map={};
      if(t.type==='text-charfreq'){ [...s].forEach(c=>{ if(c==='\n') c='\\n'; if(c===' ') c='spasi'; map[c]=(map[c]||0)+1; }); }
      else { (s.toLowerCase().match(/[\p{L}\p{N}']+/gu)||[]).forEach(w=>map[w]=(map[w]||0)+1); }
      const arr=Object.entries(map).sort((a,b)=>b[1]-a[1]).slice(0,200);
      $('#out',body).textContent = arr.length? arr.map(([k,v])=>`${k}: ${v}`).join('\n') : 'Tidak ada data.';
    };
  }
  function renderMorse(t,body){
    const m={A:'.-',B:'-...',C:'-.-.',D:'-..',E:'.',F:'..-.',G:'--.',H:'....',I:'..',J:'.---',K:'-.-',L:'.-..',M:'--',N:'-.',O:'---',P:'.--.',Q:'--.-',R:'.-.',S:'...',T:'-',U:'..-',V:'...-',W:'.--',X:'-..-',Y:'-.--',Z:'--..','0':'-----','1':'.----','2':'..---','3':'...--','4':'....-','5':'.....','6':'-....','7':'--...','8':'---..','9':'----.',' ':'/','.':'.-.-.-',',':'--..--','?':'..--..','!':'-.-.--'};
    const rev=Object.fromEntries(Object.entries(m).map(([k,v])=>[v,k]));
    simpleRun(body, t.type==='text-morse'?'Ke Morse':'Dari Morse', s=>{
      if(t.type==='text-morse') return [...s.toUpperCase()].map(c=>m[c]||c).join(' ');
      return s.trim().split(/\s+/).map(c=>rev[c]|| (c==='/'?' ':'?')).join('');
    });
  }
  function renderCaesar(body){
    body.innerHTML=`<div class="tool-ui"><label class="field"><span>Teks</span><textarea id="in"></textarea></label><label class="field"><span>Geser (1-25)</span><input id="shift" type="number" value="3" min="1" max="25"></label><div class="row-actions"><button class="btn" id="enc">Enkripsi</button><button class="btn secondary" id="dec">Dekripsi</button></div><label class="field"><span>Hasil</span><textarea id="out"></textarea></label></div>`;
    const run=(dir)=>{ const s=$('#in',body).value; const n=((parseInt($('#shift',body).value)||3)*dir%26+26)%26; $('#out',body).value=s.replace(/[a-zA-Z]/g,c=>{ const base=c<='Z'?65:97; return String.fromCharCode((c.charCodeAt(0)-base+n)%26+base); }); };
    $('#enc',body).onclick=()=>run(1); $('#dec',body).onclick=()=>run(-1);
  }
  function renderAffix(body){
    body.innerHTML=`<div class="tool-ui"><label class="field"><span>Teks (per baris)</span><textarea id="in"></textarea></label><div class="row"><label class="field"><span>Awalan (prefix)</span><input id="pre"></label><label class="field"><span>Akhiran (suffix)</span><input id="suf"></label></div><div class="row-actions"><button class="btn" id="run">Terapkan</button></div><label class="field"><span>Hasil</span><textarea id="out"></textarea></label></div>`;
    $('#run',body).onclick=()=>{ const pre=$('#pre',body).value, suf=$('#suf',body).value; $('#out',body).value=$('#in',body).value.split('\n').map(l=>pre+l+suf).join('\n'); };
  }
  function renderJoinSplit(t,body){
    if(t.type==='text-join'){
      body.innerHTML=`<div class="tool-ui"><label class="field"><span>Teks (per baris)</span><textarea id="in"></textarea></label><label class="field"><span>Pemisah</span><input id="sep" value=", "></label><div class="row-actions"><button class="btn" id="run">Gabung</button></div><label class="field"><span>Hasil</span><textarea id="out"></textarea></label></div>`;
      $('#run',body).onclick=()=>{ $('#out',body).value=$('#in',body).value.split('\n').join($('#sep',body).value.replace(/\\n/g,'\n')); };
    } else {
      body.innerHTML=`<div class="tool-ui"><label class="field"><span>Teks</span><textarea id="in"></textarea></label><label class="field"><span>Pemisah</span><input id="sep" value=","></label><div class="row-actions"><button class="btn" id="run">Pecah</button></div><label class="field"><span>Hasil</span><textarea id="out"></textarea></label></div>`;
      $('#run',body).onclick=()=>{ $('#out',body).value=$('#in',body).value.split($('#sep',body).value).map(s=>s.trim()).join('\n'); };
    }
  }
  function renderCensor(body){
    body.innerHTML=`<div class="tool-ui"><label class="field"><span>Teks</span><textarea id="in"></textarea></label><label class="field"><span>Kata yang disensor (pisah koma)</span><input id="words" placeholder="kata1, kata2"></label><div class="row-actions"><button class="btn" id="run">Sensor</button></div><label class="field"><span>Hasil</span><textarea id="out"></textarea></label></div>`;
    $('#run',body).onclick=()=>{ let s=$('#in',body).value; const words=$('#words',body).value.split(',').map(x=>x.trim()).filter(Boolean); words.forEach(w=>{ s=s.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi'), m=>'*'.repeat(m.length)); }); $('#out',body).value=s; };
  }
  function renderTruncWrap(t,body){
    if(t.type==='text-trunc'){
      body.innerHTML=`<div class="tool-ui"><label class="field"><span>Teks</span><textarea id="in"></textarea></label><label class="field"><span>Panjang maks</span><input id="n" type="number" value="100"></label><div class="row-actions"><button class="btn" id="run">Potong</button></div><label class="field"><span>Hasil</span><textarea id="out"></textarea></label></div>`;
      $('#run',body).onclick=()=>{ const n=parseInt($('#n',body).value)||100; const s=$('#in',body).value; $('#out',body).value=s.length>n?s.slice(0,n)+'...':s; };
    } else {
      body.innerHTML=`<div class="tool-ui"><label class="field"><span>Teks</span><textarea id="in"></textarea></label><label class="field"><span>Panjang baris</span><input id="n" type="number" value="40"></label><div class="row-actions"><button class="btn" id="run">Wrap</button></div><label class="field"><span>Hasil</span><textarea id="out"></textarea></label></div>`;
      $('#run',body).onclick=()=>{ const n=parseInt($('#n',body).value)||40; const words=$('#in',body).value.split(/\s+/); let lines=[],line=''; words.forEach(w=>{ if((line+w).length>n){lines.push(line.trim()); line=w+' ';} else line+=w+' '; }); if(line.trim()) lines.push(line.trim()); $('#out',body).value=lines.join('\n'); };
    }
  }
  function renderDataConvert(t,body){
    body.innerHTML=`<div class="tool-ui"><label class="field"><span>Input</span><textarea id="in" style="min-height:160px"></textarea></label><div class="row-actions"><button class="btn" id="run">Konversi</button></div><label class="field"><span>Hasil</span><textarea id="out" style="min-height:160px"></textarea></label><div class="row-actions"><button class="btn secondary" id="copy">Salin</button></div></div>`;
    $('#run',body).onclick=()=>{
      try{
        const s=$('#in',body).value;
        if(t.type==='text-jsontocsv'){
          const arr=JSON.parse(s); if(!Array.isArray(arr)) throw new Error('JSON harus array'); const keys=[...new Set(arr.flatMap(o=>Object.keys(o||{})))];
          const escv=v=>{ v=v==null?'':String(v); return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v; };
          $('#out',body).value=[keys.join(','), ...arr.map(o=>keys.map(k=>escv(o[k])).join(','))].join('\n');
        } else if(t.type==='text-csvtojson'){
          const lines=s.trim().split(/\r?\n/); const parseLine=line=>{ const out=[]; let cur=''; let q=false; for(let i=0;i<line.length;i++){ const c=line[i]; if(q){ if(c=='"'&&line[i+1]=='"'){cur+='"';i++;} else if(c=='"') q=false; else cur+=c; } else { if(c=='"') q=true; else if(c==','){out.push(cur);cur='';} else cur+=c; } } out.push(cur); return out; };
          const heads=parseLine(lines[0]); const arr=lines.slice(1).filter(Boolean).map(l=>{ const vals=parseLine(l); const o={}; heads.forEach((h,i)=>o[h]=vals[i]??''); return o; });
          $('#out',body).value=JSON.stringify(arr,null,2);
        } else {
          // csv to markdown
          const lines=s.trim().split(/\r?\n/); const rows=lines.map(l=>l.split(','));
          if(!rows.length) return; const head=rows[0]; const sep=head.map(()=> '---');
          const fmt=r=>'| '+r.join(' | ')+' |';
          $('#out',body).value=[fmt(head), fmt(sep), ...rows.slice(1).map(fmt)].join('\n');
        }
      }catch(e){ $('#out',body).value='Error: '+e.message; }
    };
    $('#copy',body).onclick=()=>copyText($('#out',body).value);
  }
  function renderSumNums(body){ simpleRun(body,'Jumlahkan', s=>{ const nums=(s.match(/-?\d+(?:[.,]\d+)?/g)||[]).map(n=>parseFloat(n.replace(',','.'))); const sum=nums.reduce((a,b)=>a+b,0); return nums.length?`Angka: ${nums.join(', ')}\nJumlah: ${sum}\nBanyak: ${nums.length}`:'Tidak ada angka.'; }); }
  function renderLongest(body){ simpleRun(body,'Cari', s=>{ const words=(s.match(/[\p{L}\p{N}']+/gu)||[]); if(!words.length) return 'Tidak ada kata.'; const longest=words.reduce((a,b)=>b.length>a.length?b:a); const shortest=words.reduce((a,b)=>b.length<a.length?b:a); return `Terlama: ${longest} (${longest.length})\nTerpendek: ${shortest} (${shortest.length})\nTotal kata: ${words.length}`; }); }
  function renderReadSpeak(t,body){ simpleRun(body,'Hitung', s=>{ const words=(s.trim().match(/\S+/g)||[]).length; const wpm=t.type==='text-readtime'?200:130; const min=words/wpm; const m=Math.floor(min); const sec=Math.round((min-m)*60); return `Kata: ${words}\nEstimasi: ${m} menit ${sec} detik\n(Asumsi ${wpm} kata/menit)`; }); }
  function renderHashtagMake(body){ simpleRun(body,'Buat Hashtag', s=> (s.match(/[\p{L}\p{N}']+/gu)||[]).map(w=>'#'+w.toLowerCase()).join(' ')); }
  function renderNato(t,body){
    const map={a:'Alfa',b:'Bravo',c:'Charlie',d:'Delta',e:'Echo',f:'Foxtrot',g:'Golf',h:'Hotel',i:'India',j:'Juliett',k:'Kilo',l:'Lima',m:'Mike',n:'November',o:'Oscar',p:'Papa',q:'Quebec',r:'Romeo',s:'Sierra',t:'Tango',u:'Uniform',v:'Victor',w:'Whiskey',x:'X-ray',y:'Yankee',z:'Zulu','0':'Zero','1':'One','2':'Two','3':'Three','4':'Four','5':'Five','6':'Six','7':'Seven','8':'Eight','9':'Nine'};
    const rev=Object.fromEntries(Object.entries(map).map(([k,v])=>[v.toLowerCase(),k]));
    simpleRun(body, t.type==='text-nato'?'Ke NATO':'Dari NATO', s=>{
      if(t.type==='text-nato') return [...s.toLowerCase()].map(c=>c===' ' ? '(spasi)' : (map[c]||c)).join(' ');
      return s.split(/\s+/).map(w=>{ const lw=w.toLowerCase(); if(lw==='(spasi)') return ' '; return rev[lw]||w; }).join('');
    });
  }
  function renderInvisible(body){
    body.innerHTML=`<div class="tool-ui"><p class="help">Membuat teks "kosong" menggunakan karakter Unicode zero-width. Bisa dipakai untuk nama kosong di beberapa aplikasi (tergantung aplikasi).</p><div class="row-actions"><button class="btn" id="make">Buat Teks Kosong</button><button class="btn secondary" id="copy">Salin</button></div><label class="field"><span>Hasil (terlihat kosong)</span><input id="out" readonly></label><div class="status" id="st"></div></div>`;
    $('#make',body).onclick=()=>{ $('#out',body).value='\u200B\u200C\u200D\u2060'; $('#st',body).textContent='Teks kosong dibuat (4 karakter zero-width).'; $('#st',body).className='status ok'; };
    $('#copy',body).onclick=()=>copyText($('#out',body).value);
  }
  // ---------- CALCULATORS / CONVERTERS ----------
  function renderCalc(t, body) {
    const type = t.type;
    // generic numeric calculators
    const configs = {
      'calc-basic': {fields:[{id:'a',l:'Angka A',v:'0'},{id:'op',l:'Operasi',type:'select',opts:[['+','Tambah (+)'],['-','Kurang (-)'],['*','Kali (×)'],['/','Bagi (÷)'],['%','Modulus (%)'],['^','Pangkat (^)']]},{id:'b',l:'Angka B',v:'0'}], calc:v=>{const a=+v.a,b=+v.b; const r={'+' :a+b,'-':a-b,'*':a*b,'/':b? a/b:'Tak terhingga','%':b?a%b:'NaN','^':Math.pow(a,b)}[v.op]; return {big:r, label:'Hasil'}; }},
      'calc-percent': {fields:[{id:'mode',l:'Mode',type:'select',opts:[['of','Berapa X% dari Y?'],['is','X adalah berapa % dari Y?'],['chg','Persen perubahan dari X ke Y']]},{id:'x',l:'X',v:'10'},{id:'y',l:'Y',v:'200'}], calc:v=>{const x=+v.x,y=+v.y; if(v.mode==='of') return {big:(x/100*y).toLocaleString('id-ID'), label:`${x}% dari ${y}`}; if(v.mode==='is') return {big:(y? (x/y*100):0).toFixed(4)+'%', label:`${x} dari ${y}`}; return {big:(x? ((y-x)/x*100):0).toFixed(4)+'%', label:`Perubahan dari ${x} ke ${y}`}; }},
      'calc-discount': {fields:[{id:'price',l:'Harga asli',v:'100000'},{id:'disc',l:'Diskon (%)',v:'20'},{id:'extra',l:'Diskon tambahan (%)',v:'0'}], calc:v=>{let p=+v.price; const d1=+v.disc, d2=+v.extra; const after1=p*(1-d1/100); const after2=after1*(1-d2/100); const save=p-after2; return {big:fmtRp(after2), label:`Hemat ${fmtRp(save)} (${((save/p)*100||0).toFixed(2)}%)`, extra:[['Harga asli',fmtRp(p)],['Setelah diskon 1',fmtRp(after1)],['Harga akhir',fmtRp(after2)]]}; }},
      'calc-tax': {fields:[{id:'price',l:'Harga',v:'100000'},{id:'tax',l:'Pajak (%)',v:'11'}], calc:v=>{const p=+v.price,t=+v.tax; const tax=p*t/100; return {big:fmtRp(p+tax), label:'Total termasuk pajak', extra:[['Harga',fmtRp(p)],['Pajak',fmtRp(tax)],['Total',fmtRp(p+tax)]]}; }},
      'calc-tip': {fields:[{id:'bill',l:'Total tagihan',v:'150000'},{id:'tip',l:'Tip (%)',v:'10'},{id:'people',l:'Jumlah orang',v:'2'}], calc:v=>{const b=+v.bill,t=+v.tip,p=Math.max(1,+v.people); const tip=b*t/100; const total=b+tip; return {big:fmtRp(total/p), label:'Per orang', extra:[['Tip',fmtRp(tip)],['Total',fmtRp(total)],['Per orang',fmtRp(total/p)]]}; }},
      'calc-split': {fields:[{id:'bill',l:'Total',v:'200000'},{id:'people',l:'Jumlah orang',v:'4'}], calc:v=>{const p=Math.max(1,+v.people); return {big:fmtRp((+v.bill)/p), label:`Per orang (${p} orang)`}; }},
      'calc-margin': {fields:[{id:'cost',l:'Modal (cost)',v:'50000'},{id:'sell',l:'Harga jual',v:'80000'}], calc:v=>{const c=+v.cost,s=+v.sell; const profit=s-c; const margin=s?profit/s*100:0; const markup=c?profit/c*100:0; return {big:margin.toFixed(2)+'%', label:'Margin', extra:[['Profit',fmtRp(profit)],['Margin',margin.toFixed(2)+'%'],['Markup',markup.toFixed(2)+'%']]}; }},
      'calc-profit': {fields:[{id:'buy',l:'Harga beli',v:'100000'},{id:'sell',l:'Harga jual',v:'125000'},{id:'qty',l:'Jumlah',v:'1'}], calc:v=>{const q=+v.qty; const profit=(+v.sell-+v.buy)*q; const pct=+v.buy?((+v.sell-+v.buy)/+v.buy*100):0; return {big:fmtRp(profit), label:(profit>=0?'Untung ':'Rugi ')+Math.abs(pct).toFixed(2)+'%', extra:[['Total beli',fmtRp(+v.buy*q)],['Total jual',fmtRp(+v.sell*q)],['Profit',fmtRp(profit)]]}; }},
      'calc-simple-interest': {fields:[{id:'p',l:'Modal',v:'10000000'},{id:'r',l:'Bunga (%/tahun)',v:'5'},{id:'t',l:'Waktu (tahun)',v:'2'}], calc:v=>{const P=+v.p,R=+v.r,T=+v.t; const I=P*R/100*T; return {big:fmtRp(P+I), label:'Total akhir', extra:[['Bunga',fmtRp(I)],['Modal',fmtRp(P)],['Total',fmtRp(P+I)]]}; }},
      'calc-compound': {fields:[{id:'p',l:'Modal awal',v:'10000000'},{id:'r',l:'Bunga (%/tahun)',v:'6'},{id:'t',l:'Waktu (tahun)',v:'5'},{id:'n',l:'Frekuensi per tahun',v:'12'}], calc:v=>{const P=+v.p,r=+v.r/100,t=+v.t,n=Math.max(1,+v.n); const A=P*Math.pow(1+r/n,n*t); return {big:fmtRp(A), label:'Total akhir', extra:[['Bunga didapat',fmtRp(A-P)],['Modal',fmtRp(P)],['Total',fmtRp(A)]]}; }},
      'calc-emi': {fields:[{id:'p',l:'Pinjaman',v:'100000000'},{id:'r',l:'Bunga (%/tahun)',v:'10'},{id:'n',l:'Tenor (bulan)',v:'12'}], calc:v=>{const P=+v.p, r=+v.r/100/12, n=Math.max(1,+v.n); const emi = r===0? P/n : P*r*Math.pow(1+r,n)/(Math.pow(1+r,n)-1); const total=emi*n; return {big:fmtRp(emi), label:'Cicilan per bulan', extra:[['Total bayar',fmtRp(total)],['Total bunga',fmtRp(total-P)],['Tenor',n+' bulan']]}; }},
      'calc-roi': {fields:[{id:'gain',l:'Keuntungan/hasil',v:'15000000'},{id:'cost',l:'Biaya investasi',v:'10000000'}], calc:v=>{const g=+v.gain,c=+v.cost; const roi=c?((g-c)/c*100):0; return {big:roi.toFixed(2)+'%', label:'ROI', extra:[['Profit bersih',fmtRp(g-c)],['ROI',roi.toFixed(2)+'%']]}; }},
      'calc-breakeven': {fields:[{id:'fixed',l:'Biaya tetap',v:'5000000'},{id:'price',l:'Harga jual per unit',v:'50000'},{id:'var',l:'Biaya variabel per unit',v:'30000'}], calc:v=>{const f=+v.fixed,p=+v.price,vc=+v.var; const contrib=p-vc; const units=contrib>0?Math.ceil(f/contrib):Infinity; return {big:isFinite(units)?units.toLocaleString('id-ID')+' unit':'Tidak mungkin', label:'Titik impas', extra:[['Kontribusi per unit',fmtRp(contrib)],['Omzet impas',isFinite(units)?fmtRp(units*p):'-']]}; }},
      'calc-inflation': {fields:[{id:'amount',l:'Jumlah uang',v:'1000000'},{id:'rate',l:'Inflasi (%/tahun)',v:'5'},{id:'years',l:'Tahun',v:'5'}], calc:v=>{const a=+v.amount,r=+v.rate/100,y=+v.years; const future=a*Math.pow(1+r,y); const real=a/Math.pow(1+r,y); return {big:fmtRp(real), label:`Nilai riil setelah ${y} tahun`, extra:[['Nilai nominal setara nanti',fmtRp(future)],['Daya beli turun',fmtRp(a-real)]]}; }},
      'calc-currency': {fields:[{id:'amount',l:'Jumlah',v:'100'},{id:'rate',l:'Kurs (1 dari = ? ke)',v:'16000'},{id:'dir',l:'Arah',type:'select',opts:[['mul','Dari → Ke (kali)'],['div','Ke → Dari (bagi)']]}], calc:v=>{const a=+v.amount,r=+v.rate; const res=v.dir==='mul'?a*r:a/(r||1); return {big:res.toLocaleString('id-ID',{maximumFractionDigits:4}), label:'Hasil konversi'}; }},
      'calc-ppn': {fields:[{id:'price',l:'Harga (sebelum PPN)',v:'100000'},{id:'rate',l:'PPN (%)',v:'11'}], calc:v=>{const p=+v.price,r=+v.rate; const ppn=p*r/100; return {big:fmtRp(p+ppn), label:'Harga + PPN', extra:[['DPP',fmtRp(p)],['PPN',fmtRp(ppn)],['Total',fmtRp(p+ppn)]]}; }},
      'calc-salary': {fields:[{id:'bruto',l:'Gaji bruto/bulan',v:'8000000'},{id:'ded',l:'Potongan lain (%)',v:'5'}], calc:v=>{const b=+v.bruto,d=+v.ded; const pot=b*d/100; return {big:fmtRp(b-pot), label:'Estimasi bersih', extra:[['Bruto',fmtRp(b)],['Potongan',fmtRp(pot)],['Bersih',fmtRp(b-pot)]]}; }},
      'calc-hourly': {fields:[{id:'hourly',l:'Upah per jam',v:'50000'},{id:'hours',l:'Jam per hari',v:'8'},{id:'days',l:'Hari per bulan',v:'22'}], calc:v=>{const h=+v.hourly, hd=+v.hours, d=+v.days; const monthly=h*hd*d; return {big:fmtRp(monthly), label:'Per bulan', extra:[['Per hari',fmtRp(h*hd)],['Per minggu',fmtRp(h*hd*5)],['Per bulan',fmtRp(monthly)]]}; }},
      'calc-bmi': {fields:[{id:'weight',l:'Berat (kg)',v:'65'},{id:'height',l:'Tinggi (cm)',v:'170'}], calc:v=>{const w=+v.weight,h=+v.height/100; const bmi=h?w/(h*h):0; let cat='-'; if(bmi<18.5) cat='Kurus'; else if(bmi<25) cat='Normal'; else if(bmi<30) cat='Gemuk'; else cat='Obesitas'; return {big:bmi.toFixed(1), label:cat, extra:[['BMI',bmi.toFixed(2)],['Kategori',cat]]}; }},
      'calc-age': {fields:[{id:'dob',l:'Tanggal lahir',type:'date',v:'2000-01-01'}], calc:v=>{const dob=new Date(v.dob); if(isNaN(dob)) return {big:'-',label:'Tanggal tidak valid'}; const now=new Date(); let y=now.getFullYear()-dob.getFullYear(), m=now.getMonth()-dob.getMonth(), d=now.getDate()-dob.getDate(); if(d<0){m--; d+=new Date(now.getFullYear(),now.getMonth(),0).getDate();} if(m<0){y--; m+=12;} const days=Math.floor((now-dob)/86400000); return {big:`${y} tahun`, label:`${y} tahun ${m} bulan ${d} hari`, extra:[['Total hari',days.toLocaleString('id-ID')],['Total bulan', (y*12+m).toLocaleString('id-ID')]]}; }},
      'calc-datediff': {fields:[{id:'a',l:'Tanggal 1',type:'date',v:'2026-01-01'},{id:'b',l:'Tanggal 2',type:'date',v:'2026-12-31'}], calc:v=>{const a=new Date(v.a), b=new Date(v.b); if(isNaN(a)||isNaN(b)) return {big:'-',label:'Tanggal tidak valid'}; const days=Math.round(Math.abs(b-a)/86400000); return {big:days.toLocaleString('id-ID')+' hari', label:'Selisih', extra:[['Minggu',(days/7).toFixed(2)],['Jam',(days*24).toLocaleString('id-ID')]]}; }},
      'calc-dateadd': {fields:[{id:'start',l:'Tanggal mulai',type:'date',v:new Date().toISOString().slice(0,10)},{id:'days',l:'Tambah hari (+/-)',v:'30'}], calc:v=>{const d=new Date(v.start); if(isNaN(d)) return {big:'-',label:'Tanggal tidak valid'}; d.setDate(d.getDate()+parseInt(v.days||0)); return {big:d.toLocaleDateString('id-ID',{weekday:'long',year:'numeric',month:'long',day:'numeric'}), label:d.toISOString().slice(0,10)}; }},
      'calc-bmi': {fields:[{id:'weight',l:'Berat (kg)',v:'65'},{id:'height',l:'Tinggi (cm)',v:'170'}], calc:v=>{const w=+v.weight,h=+v.height/100; const bmi=h?w/(h*h):0; let cat=bmi<18.5?'Kurus':bmi<25?'Normal':bmi<30?'Gemuk':'Obesitas'; return {big:bmi.toFixed(1), label:cat}; }},
      'calc-tdee': {fields:[{id:'gender',l:'Jenis kelamin',type:'select',opts:[['m','Laki-laki'],['f','Perempuan']]},{id:'weight',l:'Berat (kg)',v:'65'},{id:'height',l:'Tinggi (cm)',v:'170'},{id:'age',l:'Usia',v:'25'},{id:'act',l:'Aktivitas',type:'select',opts:[['1.2','Jarang olahraga'],['1.375','Ringan (1-3x/minggu)'],['1.55','Sedang (3-5x/minggu)'],['1.725','Berat (6-7x/minggu)'],['1.9','Sangat berat']]}], calc:v=>{const w=+v.weight,h=+v.height,a=+v.age; let bmr = 10*w + 6.25*h - 5*a + (v.gender==='m'?5:-161); const tdee=bmr*+v.act; return {big:Math.round(tdee).toLocaleString('id-ID')+' kkal', label:'Kebutuhan kalori/hari', extra:[['BMR',Math.round(bmr)+' kkal'],['TDEE',Math.round(tdee)+' kkal'],['Turun BB (-500)',Math.round(tdee-500)+' kkal'],['Naik BB (+500)',Math.round(tdee+500)+' kkal']]}; }},
    };

    if (configs[type]) { renderCalcConfig(body, configs[type]); return; }

    // generic converters
    if (type.startsWith('conv-')) { renderConverter(t, body); return; }

    // fallback: try to build from known patterns
    renderGenericCalc(t, body);
  }

  function fmtRp(n){ const v=Math.round((+n||0)*100)/100; return 'Rp ' + v.toLocaleString('id-ID'); }
  function renderCalcConfig(body, cfg) {
    const fields = cfg.fields || [];
    body.innerHTML = `<div class="tool-ui">
      ${fields.map(f=>{
        if(f.type==='select') return `<label class="field"><span>${esc(f.l)}</span><select id="f_${f.id}">${f.opts.map(o=>`<option value="${esc(o[0])}" ${o[0]==f.v?'selected':''}>${esc(o[1])}</option>`).join('')}</select></label>`;
        return `<label class="field"><span>${esc(f.l)}</span><input id="f_${f.id}" type="${f.type||'number'}" value="${esc(f.v??'')}" ${f.type==='number'?'step="any"':''}></label>`;
      }).join('')}
      <div class="row-actions"><button class="btn" id="run">Hitung</button></div>
      <div class="result-box" id="res"><div class="result-big">-</div><p class="result-label">Hasil</p></div>
      <div class="kv" id="extra"></div>
    </div>`;
    const run = () => {
      const v={}; fields.forEach(f=>{ const el=$(`#f_${f.id}`,body); v[f.id]=el?el.value:''; });
      try {
        const r = cfg.calc(v);
        $('#res',body).innerHTML = `<div class="result-big">${esc(String(r.big??'-'))}</div><p class="result-label">${esc(r.label||'Hasil')}</p>`;
        $('#extra',body).innerHTML = (r.extra||[]).map(([k,val])=>`<div class="kv-row"><span class="kv-k">${esc(k)}</span><span class="kv-v">${esc(String(val))}</span></div>`).join('');
      } catch(e) { $('#res',body).innerHTML = `<div class="result-big">Error</div><p class="result-label">${esc(e.message)}</p>`; }
    };
    $('#run',body).onclick=run;
    body.querySelectorAll('input,select').forEach(el=>el.addEventListener('input',debounce(run,150)));
    run();
  }

  function renderGenericCalc(t, body) {
    // Try to provide useful generic calculators based on type name
    const type=t.type;
    const map = {
      'calc-pythagoras': {fields:[{id:'a',l:'Sisi a',v:'3'},{id:'b',l:'Sisi b',v:'4'}],calc:v=>{const a=+v.a,b=+v.b; const c=Math.sqrt(a*a+b*b); return {big:c.toFixed(6).replace(/\.?0+$/,''), label:'Sisi miring (c)', extra:[['a²+b²',(a*a+b*b).toFixed(4)],['c',c.toFixed(6)]]};}},
      'calc-circle': {fields:[{id:'r',l:'Jari-jari (r)',v:'7'}],calc:v=>{const r=+v.r; return {big:(Math.PI*r*r).toFixed(6).replace(/\.?0+$/,''), label:'Luas lingkaran', extra:[['Keliling',(2*Math.PI*r).toFixed(6)],['Diameter',(2*r).toFixed(6)]]};}},
      'calc-rect': {fields:[{id:'p',l:'Panjang',v:'10'},{id:'l',l:'Lebar',v:'5'}],calc:v=>{const p=+v.p,l=+v.l; return {big:(p*l).toFixed(6).replace(/\.?0+$/,''), label:'Luas', extra:[['Keliling',(2*(p+l)).toFixed(6)]]};}},
      'calc-square': {fields:[{id:'s',l:'Sisi',v:'5'}],calc:v=>{const s=+v.s; return {big:(s*s).toFixed(6), label:'Luas', extra:[['Keliling',(4*s).toFixed(6)]]};}},
      'calc-triangle': {fields:[{id:'a',l:'Alas',v:'10'},{id:'t',l:'Tinggi',v:'6'}],calc:v=>{const a=+v.a,h=+v.t; return {big:(0.5*a*h).toFixed(6), label:'Luas segitiga'};}},
      'calc-trapezoid': {fields:[{id:'a',l:'Sisi atas (a)',v:'6'},{id:'b',l:'Sisi bawah (b)',v:'10'},{id:'t',l:'Tinggi',v:'4'}],calc:v=>({big:(((+v.a)+(+v.b))/2*+v.t).toFixed(6), label:'Luas trapesium'})},
      'calc-parallelogram': {fields:[{id:'a',l:'Alas',v:'8'},{id:'t',l:'Tinggi',v:'5'}],calc:v=>({big:((+v.a)*+v.t).toFixed(6), label:'Luas jajar genjang'})},
      'calc-cube': {fields:[{id:'s',l:'Sisi',v:'5'}],calc:v=>{const s=+v.s; return {big:(s*s*s).toFixed(6), label:'Volume kubus', extra:[['Luas permukaan',(6*s*s).toFixed(6)]]};}},
      'calc-cuboid': {fields:[{id:'p',l:'Panjang',v:'5'},{id:'l',l:'Lebar',v:'4'},{id:'t',l:'Tinggi',v:'3'}],calc:v=>{const p=+v.p,l=+v.l,h=+v.t; return {big:(p*l*h).toFixed(6), label:'Volume balok', extra:[['Luas permukaan',(2*(p*l+p*h+l*h)).toFixed(6)]]};}},
      'calc-cylinder': {fields:[{id:'r',l:'Jari-jari',v:'7'},{id:'t',l:'Tinggi',v:'10'}],calc:v=>{const r=+v.r,h=+v.t; return {big:(Math.PI*r*r*h).toFixed(6), label:'Volume tabung', extra:[['Luas permukaan',(2*Math.PI*r*(r+h)).toFixed(6)]]};}},
      'calc-sphere': {fields:[{id:'r',l:'Jari-jari',v:'7'}],calc:v=>{const r=+v.r; return {big:((4/3)*Math.PI*r*r*r).toFixed(6), label:'Volume bola', extra:[['Luas permukaan',(4*Math.PI*r*r).toFixed(6)]]};}},
      'calc-cone': {fields:[{id:'r',l:'Jari-jari',v:'7'},{id:'t',l:'Tinggi',v:'10'}],calc:v=>{const r=+v.r,h=+v.t; return {big:((1/3)*Math.PI*r*r*h).toFixed(6), label:'Volume kerucut'};}},
      'calc-circumference': {fields:[{id:'r',l:'Jari-jari',v:'7'}],calc:v=>{const r=+v.r; return {big:(2*Math.PI*r).toFixed(6), label:'Keliling', extra:[['Diameter',(2*r).toFixed(6)],['Luas',(Math.PI*r*r).toFixed(6)]]};}},
      'calc-distance': {fields:[{id:'x1',l:'x1',v:'0'},{id:'y1',l:'y1',v:'0'},{id:'x2',l:'x2',v:'3'},{id:'y2',l:'y2',v:'4'}],calc:v=>{const dx=+v.x2-+v.x1, dy=+v.y2-+v.y1; return {big:Math.sqrt(dx*dx+dy*dy).toFixed(6), label:'Jarak'};}},
      'calc-quadratic': {fields:[{id:'a',l:'a',v:'1'},{id:'b',l:'b',v:'-3'},{id:'c',l:'c',v:'2'}],calc:v=>{const a=+v.a,b=+v.b,c=+v.c; const D=b*b-4*a*c; if(a===0) return {big:(-c/b).toFixed(6), label:'Linear x'}; if(D<0) return {big:'Tidak ada akar real', label:`D = ${D.toFixed(4)}`}; const x1=(-b+Math.sqrt(D))/(2*a), x2=(-b-Math.sqrt(D))/(2*a); return {big:`x1=${x1.toFixed(6)}, x2=${x2.toFixed(6)}`, label:`Diskriminan D=${D.toFixed(4)}`};}},
      'calc-factorial': {fields:[{id:'n',l:'n (0-170)',v:'5'}],calc:v=>{let n=Math.max(0,Math.min(170,Math.floor(+v.n))); let r=1; for(let i=2;i<=n;i++) r*=i; return {big:n>20?r.toExponential(6):String(r), label:`${n}!`, extra:[['n',n],['Digit',String(r).replace('.','').length]]};}},
      'calc-fib': {fields:[{id:'n',l:'Jumlah angka',v:'10'}],calc:v=>{const n=Math.max(1,Math.min(100,Math.floor(+v.n))); const arr=[0,1]; while(arr.length<n) arr.push(arr[arr.length-1]+arr[arr.length-2]); return {big:arr.slice(0,n).slice(-1)[0].toLocaleString('id-ID'), label:`Fibonacci ke-${n}`, extra:[['Deret',arr.slice(0,n).join(', ')]]};}},
      'calc-prime': {fields:[{id:'n',l:'Bilangan',v:'17'}],calc:v=>{const n=Math.floor(+v.n); const isPrime=n>1 && Array.from({length:Math.floor(Math.sqrt(n))},(_,i)=>i+2).every(d=>n%d!==0); return {big:isPrime?'✅ Prima':'❌ Bukan prima', label:`n = ${n}`};}},
      'calc-factors': {fields:[{id:'n',l:'Bilangan',v:'36'}],calc:v=>{const n=Math.abs(Math.floor(+v.n)); const f=[]; for(let i=1;i*i<=n;i++){ if(n%i===0){f.push(i); if(i*i!==n) f.push(n/i);} } f.sort((a,b)=>a-b); return {big:f.length+' faktor', label:`Faktor dari ${n}`, extra:[['Faktor',f.join(', ')]]};}},
      'calc-gcdlcm': {fields:[{id:'a',l:'Angka A',v:'12'},{id:'b',l:'Angka B',v:'18'}],calc:v=>{let a=Math.abs(Math.floor(+v.a)),b=Math.abs(Math.floor(+v.b)); const gcd=(x,y)=>y?gcd(y,x%y):x; const g=gcd(a,b); const l=a&&b?Math.abs(a*b)/g:0; return {big:`FPB=${g}, KPK=${l}`, label:'Hasil', extra:[['FPB (GCD)',g],['KPK (LCM)',l]]};}},
      'calc-random': {fields:[{id:'min',l:'Min',v:'1'},{id:'max',l:'Max',v:'100'},{id:'count',l:'Jumlah',v:'1'}],calc:v=>{const min=+v.min,max=+v.max,count=Math.max(1,Math.min(100,Math.floor(+v.count))); const arr=Array.from({length:count},()=>Math.floor(Math.random()*(max-min+1))+min); return {big:arr.join(', '), label:`${count} angka acak (${min}-${max})`};}},
      'calc-average': {fields:[{id:'nums',l:'Angka (pisah koma/spasi)',type:'text',v:'10, 20, 30, 40'}],calc:v=>{const nums=(v.nums.match(/-?\d+(?:[.,]\d+)?/g)||[]).map(n=>parseFloat(n.replace(',','.'))); if(!nums.length) return {big:'-',label:'Masukkan angka'}; const sum=nums.reduce((a,b)=>a+b,0); const mean=sum/nums.length; const sorted=[...nums].sort((a,b)=>a-b); const mid=Math.floor(sorted.length/2); const median=sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2; return {big:mean.toFixed(4).replace(/\.?0+$/,''), label:'Rata-rata (mean)', extra:[['Jumlah',sum],['Banyak',nums.length],['Min',sorted[0]],['Max',sorted[sorted.length-1]],['Median',median],['Mean',mean.toFixed(6)]]};}},
      'calc-pow': {fields:[{id:'a',l:'Angka',v:'2'},{id:'b',l:'Pangkat',v:'8'}],calc:v=>{const a=+v.a,b=+v.b; return {big:String(Math.pow(a,b)), label:`${a} ^ ${b}`, extra:[['Akar kuadrat',String(Math.sqrt(a))],['Akar kubik',String(Math.cbrt(a))]]};}},
      'calc-log': {fields:[{id:'n',l:'Angka',v:'100'},{id:'base',l:'Basis (kosong=10)',type:'text',v:'10'}],calc:v=>{const n=+v.n, base=parseFloat(v.base); const log10=Math.log10(n); const ln=Math.log(n); const custom=base?Math.log(n)/Math.log(base):log10; return {big:custom.toFixed(8).replace(/\.?0+$/,''), label:`log basis ${base||10} dari ${n}`, extra:[['log10',log10],['ln',ln],['log2',Math.log2(n)]]};}},
      'calc-trig': {fields:[{id:'deg',l:'Sudut (derajat)',v:'45'}],calc:v=>{const deg=+v.deg, rad=deg*Math.PI/180; return {big:`sin=${Math.sin(rad).toFixed(6)}`, label:`${deg}° = ${rad.toFixed(6)} rad`, extra:[['sin',Math.sin(rad)],['cos',Math.cos(rad)],['tan',Math.tan(rad)],['radian',rad]]};}},
      'calc-mod': {fields:[{id:'a',l:'Angka',v:'10'},{id:'b',l:'Pembagi',v:'3'}],calc:v=>{const a=+v.a,b=+v.b; return {big:String(b?a%b:'NaN'), label:`${a} mod ${b}`, extra:[['Hasil bagi',String(b?Math.floor(a/b):'NaN')],['Sisa',String(b?a%b:'NaN')]]};}},
      'calc-rule3': {fields:[{id:'a',l:'A',v:'2'},{id:'b',l:'B',v:'6'},{id:'c',l:'C',v:'5'}],calc:v=>{const a=+v.a,b=+v.b,c=+v.c; return {big:String(a? (b*c/a):0), label:`Jika ${a} → ${b}, maka ${c} → ?`};}},
      'calc-fuel': {fields:[{id:'dist',l:'Jarak (km)',v:'100'},{id:'use',l:'BBM dipakai (liter)',v:'8'}],calc:v=>{const d=+v.dist,u=+v.use; return {big:(u? d/u:0).toFixed(2)+' km/liter', label:'Konsumsi BBM', extra:[['Liter per 100km',(d? u/d*100:0).toFixed(2)]]};}},
      'calc-fuelcost': {fields:[{id:'dist',l:'Jarak (km)',v:'100'},{id:'eff',l:'Efisiensi (km/liter)',v:'12'},{id:'price',l:'Harga per liter',v:'10000'}],calc:v=>{const d=+v.dist,e=+v.eff,p=+v.price; const liters=e?d/e:0; return {big:fmtRp(liters*p), label:'Biaya BBM', extra:[['BBM dibutuhkan',liters.toFixed(2)+' liter']]};}},
      'calc-speed': {fields:[{id:'dist',l:'Jarak (km)',v:'100'},{id:'time',l:'Waktu (jam)',v:'2'}],calc:v=>{const d=+v.dist,t=+v.time; return {big:(t?d/t:0).toFixed(2)+' km/jam', label:'Kecepatan', extra:[['m/detik',(t?d*1000/(t*3600):0).toFixed(2)]]};}},
      'calc-traveltime': {fields:[{id:'dist',l:'Jarak (km)',v:'150'},{id:'speed',l:'Kecepatan (km/jam)',v:'60'}],calc:v=>{const d=+v.dist,s=+v.speed; const h=s?d/s:0; const hh=Math.floor(h); const mm=Math.round((h-hh)*60); return {big:`${hh} jam ${mm} menit`, label:'Waktu tempuh'};}},
      'calc-electricity': {fields:[{id:'watt',l:'Daya (watt)',v:'100'},{id:'hours',l:'Jam per hari',v:'8'},{id:'days',l:'Hari per bulan',v:'30'},{id:'tariff',l:'Tarif per kWh',v:'1500'}],calc:v=>{const kwh=+v.watt/1000*+v.hours*+v.days; const cost=kwh*+v.tariff; return {big:fmtRp(cost), label:'Biaya per bulan', extra:[['kWh/bulan',kwh.toFixed(2)],['Biaya/tahun',fmtRp(cost*12)]]};}},
      'calc-water': {fields:[{id:'weight',l:'Berat badan (kg)',v:'60'}],calc:v=>{const ml=+v.weight*35; return {big:(ml/1000).toFixed(2)+' liter', label:'Kebutuhan air/hari', extra:[['ml/hari',Math.round(ml)],['Gelas (~250ml)',Math.ceil(ml/250)]]};}},
      'calc-idealweight': {fields:[{id:'height',l:'Tinggi (cm)',v:'170'},{id:'gender',l:'Jenis kelamin',type:'select',opts:[['m','Laki-laki'],['f','Perempuan']]}],calc:v=>{const h=+v.height; const broca = v.gender==='m' ? (h-100)*0.9 : (h-100)*0.9; const bmi22=22*Math.pow(h/100,2); return {big:bmi22.toFixed(1)+' kg', label:'Berat ideal (BMI 22)', extra:[['Rumus Broca',broca.toFixed(1)+' kg'],['BMI 18.5',(18.5*Math.pow(h/100,2)).toFixed(1)+' kg'],['BMI 25',(25*Math.pow(h/100,2)).toFixed(1)+' kg']]};}},
      'calc-bodyfat': {fields:[{id:'gender',l:'Jenis kelamin',type:'select',opts:[['m','Laki-laki'],['f','Perempuan']]},{id:'height',l:'Tinggi (cm)',v:'170'},{id:'waist',l:'Lingkar pinggang (cm)',v:'80'},{id:'neck',l:'Lingkar leher (cm)',v:'38'},{id:'hip',l:'Lingkar pinggul (cm, wanita)',v:'95'}],calc:v=>{const h=+v.height,wa=+v.waist,n=+v.neck,hi=+v.hip; let bf; if(v.gender==='m'){ bf=495/(1.0324-0.19077*Math.log10(wa-n)+0.15456*Math.log10(h))-450; } else { bf=495/(1.29579-0.35004*Math.log10(wa+hi-n)+0.22100*Math.log10(h))-450; } return {big:bf.toFixed(1)+'%', label:'Estimasi lemak tubuh'};}},
      'calc-pctchange': {fields:[{id:'old',l:'Nilai lama',v:'100'},{id:'now',l:'Nilai baru',v:'125'}],calc:v=>{const o=+v.old,n=+v.now; const pct=o?((n-o)/o*100):0; return {big:(pct>=0?'+':'')+pct.toFixed(4)+'%', label:'Perubahan', extra:[['Selisih',String(n-o)]]};}},
      'calc-pctof': {fields:[{id:'pct',l:'Persen (%)',v:'15'},{id:'num',l:'Dari angka',v:'200000'}],calc:v=>({big:String((+v.pct/100)*+v.num), label:`${v.pct}% dari ${v.num}`})},
      'calc-round': {fields:[{id:'n',l:'Angka',v:'3.14159265'},{id:'d',l:'Desimal',v:'2'}],calc:v=>{const d=Math.max(0,Math.floor(+v.d)); const n=+v.n; const f=Math.pow(10,d); return {big:(Math.round(n*f)/f).toFixed(d), label:'Hasil pembulatan', extra:[['Ceil',(Math.ceil(n*f)/f).toFixed(d)],['Floor',(Math.floor(n*f)/f).toFixed(d)]]};}},
      'calc-combperm': {fields:[{id:'n',l:'n',v:'5'},{id:'r',l:'r',v:'2'}],calc:v=>{const n=Math.floor(+v.n), r=Math.floor(+v.r); const fact=k=>{let x=1; for(let i=2;i<=k;i++) x*=i; return x;}; const perm=(n>=r&&r>=0)?fact(n)/fact(n-r):0; const comb=(n>=r&&r>=0)?fact(n)/(fact(r)*fact(n-r)):0; return {big:`nCr=${comb}`, label:`nPr=${perm}`, extra:[['Kombinasi (nCr)',comb],['Permutasi (nPr)',perm]]};}},
      'calc-primes': {fields:[{id:'n',l:'Sampai angka',v:'100'}],calc:v=>{const n=Math.min(10000,Math.floor(+v.n)); const sieve=Array(n+1).fill(true); sieve[0]=sieve[1]=false; for(let i=2;i*i<=n;i++) if(sieve[i]) for(let j=i*i;j<=n;j+=i) sieve[j]=false; const primes=[]; for(let i=2;i<=n;i++) if(sieve[i]) primes.push(i); return {big:primes.length+' bilangan prima', label:`Sampai ${n}`, extra:[['Daftar',primes.join(', ')]]};}},
      'calc-multable': {fields:[{id:'n',l:'Angka',v:'7'},{id:'to',l:'Sampai',v:'12'}],calc:v=>{const n=+v.n,to=Math.min(50,Math.floor(+v.to)); const rows=Array.from({length:to},(_,i)=>`${n} × ${i+1} = ${n*(i+1)}`); return {big:`Tabel ${n}`, label:`1 sampai ${to}`, extra:rows.map((r,i)=>[`x${i+1}`, `${n*(i+1)}`])};}},
      'calc-gpa': {fields:[{id:'grades',l:'Nilai & SKS (contoh: A:3, B:4, A:2)',type:'text',v:'A:3, B:3, A:2, C:3'}],calc:v=>{const map={A:4,'A-':3.7,'B+':3.3,B:3,'B-':2.7,'C+':2.3,C:2,'C-':1.7,D:1,E:0,F:0}; const parts=v.grades.split(',').map(s=>s.trim()).filter(Boolean); let pts=0, sks=0; parts.forEach(p=>{ const [g,s]=p.split(':').map(x=>x.trim()); const gp=map[g?.toUpperCase()]; const cr=parseFloat(s); if(gp!==undefined&&cr>0){pts+=gp*cr; sks+=cr;} }); return {big:sks?(pts/sks).toFixed(2):'0.00', label:'IPK', extra:[['Total SKS',sks],['Total poin',pts.toFixed(2)]]};}},
      'calc-gradeavg': {fields:[{id:'nums',l:'Nilai (pisah koma)',type:'text',v:'80, 90, 75, 85'}],calc:v=>{const nums=(v.nums.match(/-?\d+(?:[.,]\d+)?/g)||[]).map(n=>parseFloat(n.replace(',','.'))); if(!nums.length) return {big:'-',label:'Masukkan nilai'}; const avg=nums.reduce((a,b)=>a+b,0)/nums.length; return {big:avg.toFixed(2), label:'Rata-rata', extra:[['Tertinggi',Math.max(...nums)],['Terendah',Math.min(...nums)],['Jumlah data',nums.length]]};}},
      'calc-weighted': {fields:[{id:'vals',l:'Nilai:bobot (contoh: 80:30, 90:70)',type:'text',v:'80:30, 90:40, 75:30'}],calc:v=>{const parts=v.vals.split(',').map(s=>s.trim()).filter(Boolean); let sum=0,w=0; parts.forEach(p=>{const [n,wt]=p.split(':').map(x=>parseFloat(x)); if(!isNaN(n)&&!isNaN(wt)){sum+=n*wt; w+=wt;}}); return {big:w?(sum/w).toFixed(2):'0', label:'Nilai akhir berbobot', extra:[['Total bobot',w]]};}},
      'calc-rule72': {fields:[{id:'rate',l:'Bunga (%/tahun)',v:'8'}],calc:v=>{const r=+v.rate; return {big:r?(72/r).toFixed(2)+' tahun':'-', label:'Estimasi waktu lipat ganda'};}},
      'calc-zakat': {fields:[{id:'assets',l:'Total harta (Rp)',v:'100000000'},{id:'debt',l:'Hutang (Rp)',v:'0'},{id:'nisab',l:'Nisab (Rp, default ~85gr emas)',v:'85000000'}],calc:v=>{const net=+v.assets-+v.debt; const wajib=net>=+v.nisab; const zakat=net*0.025; return {big:wajib?fmtRp(zakat):'Belum wajib', label:wajib?'Zakat mal (2.5%)':'Harta di bawah nisab', extra:[['Harta bersih',fmtRp(net)],['Nisab',fmtRp(+v.nisab)],['Zakat',fmtRp(wajib?zakat:0)]]};}},
      'calc-zakatincome': {fields:[{id:'income',l:'Penghasilan/bulan (Rp)',v:'10000000'},{id:'other',l:'Penghasilan lain (Rp)',v:'0'}],calc:v=>{const total=+v.income+ +v.other; const zakat=total*0.025; return {big:fmtRp(zakat), label:'Zakat penghasilan/bulan (2.5%)', extra:[['Per tahun',fmtRp(zakat*12)],['Total penghasilan',fmtRp(total)]]};}},
    };
    if (map[type]) { renderCalcConfig(body, map[type]); return; }

    // generic fallback for unknown calc types
    body.innerHTML = `<div class="tool-ui">
      <label class="field"><span>Ekspresi / angka</span><input id="expr" type="text" placeholder="Contoh: (125000 * 3) + 50000"></label>
      <div class="row-actions"><button class="btn" id="run">Hitung</button></div>
      <div class="result-box"><div class="result-big" id="big">-</div><p class="result-label" id="lbl">Hasil</p></div>
      <p class="help">Kalkulator cepat. Mendukung + - * / % ( ) dan desimal.</p>
    </div>`;
    $('#run',body).onclick=()=>{
      const s=$('#expr',body).value.replace(/,/g,'.').replace(/[^0-9+\-*/%.() ]/g,'');
      try { // eslint-disable-next-line no-new-func
        const r = Function('"use strict";return ('+s+')')(); $('#big',body).textContent = Number.isFinite(r)? String(+parseFloat(r.toFixed(10))) : 'Error'; $('#lbl',body).textContent='Hasil';
      } catch { $('#big',body).textContent='Error'; $('#lbl',body).textContent='Ekspresi tidak valid'; }
    };
  }
  // ---------- CONVERTERS ----------
  function renderConverter(t, body) {
    const type = t.type;
    const units = {
      'conv-temp': {base:'C', units:{C:{n:'Celsius (°C)', to:v=>v, from:v=>v}, F:{n:'Fahrenheit (°F)', to:v=>(v-32)*5/9, from:v=>v*9/5+32}, K:{n:'Kelvin (K)', to:v=>v-273.15, from:v=>v+273.15}, R:{n:'Rankine (°R)', to:v=>(v-491.67)*5/9, from:v=>v*9/5+491.67}}},
      'conv-length': {base:'m', units:{m:{n:'Meter (m)',f:1},km:{n:'Kilometer (km)',f:1000},cm:{n:'Centimeter (cm)',f:0.01},mm:{n:'Millimeter (mm)',f:0.001},mi:{n:'Mile (mi)',f:1609.344},yd:{n:'Yard (yd)',f:0.9144},ft:{n:'Feet (ft)',f:0.3048},in:{n:'Inch (in)',f:0.0254},nmi:{n:'Nautical mile (nmi)',f:1852}}},
      'conv-weight': {base:'kg', units:{kg:{n:'Kilogram (kg)',f:1},g:{n:'Gram (g)',f:0.001},mg:{n:'Miligram (mg)',f:0.000001},ton:{n:'Ton (t)',f:1000},lb:{n:'Pound (lb)',f:0.45359237},oz:{n:'Ounce (oz)',f:0.028349523125},ct:{n:'Carat (ct)',f:0.0002}}},
      'conv-area': {base:'m2', units:{m2:{n:'Meter persegi (m²)',f:1},km2:{n:'Kilometer persegi (km²)',f:1e6},cm2:{n:'cm²',f:0.0001},ha:{n:'Hektar (ha)',f:10000},acre:{n:'Acre',f:4046.8564224},ft2:{n:'Feet persegi (ft²)',f:0.09290304}}},
      'conv-volume': {base:'l', units:{l:{n:'Liter (L)',f:1},ml:{n:'Mililiter (mL)',f:0.001},m3:{n:'Meter kubik (m³)',f:1000},gal:{n:'Gallon US (gal)',f:3.785411784},qt:{n:'Quart US (qt)',f:0.946352946},pt:{n:'Pint US (pt)',f:0.473176473},cup:{n:'Cup US',f:0.2365882365},tbsp:{n:'Sendok makan (tbsp)',f:0.01478676478},tsp:{n:'Sendok teh (tsp)',f:0.004928921594}}},
      'conv-speed': {base:'mps', units:{mps:{n:'m/s',f:1},kmh:{n:'km/h',f:1/3.6},mph:{n:'mph',f:0.44704},knot:{n:'knot',f:0.514444},fps:{n:'ft/s',f:0.3048}}},
      'conv-time': {base:'s', units:{ms:{n:'Milidetik',f:0.001},s:{n:'Detik',f:1},min:{n:'Menit',f:60},h:{n:'Jam',f:3600},day:{n:'Hari',f:86400},week:{n:'Minggu',f:604800},month:{n:'Bulan (30 hari)',f:2592000},year:{n:'Tahun (365 hari)',f:31536000}}},
      'conv-data': {base:'b', units:{b:{n:'Byte (B)',f:1},kb:{n:'Kilobyte (KB)',f:1024},mb:{n:'Megabyte (MB)',f:1048576},gb:{n:'Gigabyte (GB)',f:1073741824},tb:{n:'Terabyte (TB)',f:1099511627776},bit:{n:'Bit',f:0.125}}},
      'conv-pressure': {base:'pa', units:{pa:{n:'Pascal (Pa)',f:1},kpa:{n:'kPa',f:1000},bar:{n:'Bar',f:100000},psi:{n:'PSI',f:6894.757293},atm:{n:'Atmosfer (atm)',f:101325},mmhg:{n:'mmHg',f:133.3223684}}},
      'conv-energy': {base:'j', units:{j:{n:'Joule (J)',f:1},kj:{n:'Kilojoule (kJ)',f:1000},cal:{n:'Kalori (cal)',f:4.184},kcal:{n:'Kilokalori (kcal)',f:4184},wh:{n:'Watt-hour (Wh)',f:3600},kwh:{n:'kWh',f:3600000}}},
      'conv-angle': {base:'deg', units:{deg:{n:'Derajat (°)',f:1},rad:{n:'Radian (rad)',f:180/Math.PI},grad:{n:'Gradian (grad)',f:0.9},turn:{n:'Putaran (turn)',f:360}}},
      'conv-freq': {base:'hz', units:{hz:{n:'Hertz (Hz)',f:1},khz:{n:'kHz',f:1000},mhz:{n:'MHz',f:1e6},ghz:{n:'GHz',f:1e9},rpm:{n:'RPM',f:1/60}}},
    };

    if (units[type]) { renderUnitConverter(body, units[type]); return; }

    // Special converters
    const specials = {
      'conv-hexrgb': () => { body.innerHTML=`<div class="tool-ui"><label class="field"><span>HEX</span><input id="hex" value="#0f766e"></label><div class="row-actions"><button class="btn" id="run">Konversi</button></div><div class="color-swatch" id="sw"></div><div class="out mono" id="out"></div></div>`; const run=()=>{ let h=$('#hex',body).value.trim().replace('#',''); if(h.length===3) h=[...h].map(c=>c+c).join(''); if(!/^[0-9a-fA-F]{6}$/.test(h)){ $('#out',body).textContent='HEX tidak valid'; return;} const r=parseInt(h.slice(0,2),16),g=parseInt(h.slice(2,4),16),b=parseInt(h.slice(4,6),16); $('#sw',body).style.background=`#${h}`; $('#out',body).textContent=`RGB: rgb(${r}, ${g}, ${b})\nR: ${r}\nG: ${g}\nB: ${b}`; }; $('#run',body).onclick=run; $('#hex',body).addEventListener('input',run); run(); },
      'conv-rgbhex': () => { body.innerHTML=`<div class="tool-ui"><div class="row"><label class="field"><span>R</span><input id="r" type="number" min="0" max="255" value="15"></label><label class="field"><span>G</span><input id="g" type="number" min="0" max="255" value="118"></label><label class="field"><span>B</span><input id="b" type="number" min="0" max="255" value="110"></label></div><div class="color-swatch" id="sw"></div><div class="out mono" id="out"></div></div>`; const run=()=>{ const r=Math.max(0,Math.min(255,+$('#r',body).value)),g=Math.max(0,Math.min(255,+$('#g',body).value)),b=Math.max(0,Math.min(255,+$('#b',body).value)); const hex='#'+[r,g,b].map(x=>x.toString(16).padStart(2,'0')).join(''); $('#sw',body).style.background=hex; $('#out',body).textContent=`HEX: ${hex}\nRGB: rgb(${r}, ${g}, ${b})`; }; body.querySelectorAll('input').forEach(i=>i.addEventListener('input',run)); run(); },
      'conv-rgbhsl': () => { body.innerHTML=`<div class="tool-ui"><div class="row"><label class="field"><span>R</span><input id="r" type="number" value="15"></label><label class="field"><span>G</span><input id="g" type="number" value="118"></label><label class="field"><span>B</span><input id="b" type="number" value="110"></label></div><div class="color-swatch" id="sw"></div><div class="out mono" id="out"></div></div>`; const run=()=>{ const r=+$('#r',body).value/255,g=+$('#g',body).value/255,b=+$('#b',body).value/255; const max=Math.max(r,g,b),min=Math.min(r,g,b); let h,s,l=(max+min)/2; if(max===min){h=s=0;} else { const d=max-min; s=l>0.5?d/(2-max-min):d/(max+min); switch(max){case r:h=(g-b)/d+(g<b?6:0);break;case g:h=(b-r)/d+2;break;default:h=(r-g)/d+4;} h/=6; } $('#sw',body).style.background=`rgb(${+$('#r',body).value},${+$('#g',body).value},${+$('#b',body).value})`; $('#out',body).textContent=`HSL: hsl(${Math.round(h*360)}, ${Math.round(s*100)}%, ${Math.round(l*100)}%)\nH: ${Math.round(h*360)}\nS: ${Math.round(s*100)}%\nL: ${Math.round(l*100)}%`; }; body.querySelectorAll('input').forEach(i=>i.addEventListener('input',run)); run(); },
      'conv-hslrgb': () => { body.innerHTML=`<div class="tool-ui"><div class="row"><label class="field"><span>H (0-360)</span><input id="h" type="number" value="175"></label><label class="field"><span>S (%)</span><input id="s" type="number" value="77"></label><label class="field"><span>L (%)</span><input id="l" type="number" value="26"></label></div><div class="color-swatch" id="sw"></div><div class="out mono" id="out"></div></div>`; const run=()=>{ const h=+$('#h',body).value/360,s=+$('#s',body).value/100,l=+$('#l',body).value/100; let r,g,b; if(s===0){r=g=b=l;} else { const hue2rgb=(p,q,t)=>{ if(t<0)t+=1; if(t>1)t-=1; if(t<1/6)return p+(q-p)*6*t; if(t<1/2)return q; if(t<2/3)return p+(q-p)*(2/3-t)*6; return p; }; const q=l<0.5?l*(1+s):l+s-l*s; const p=2*l-q; r=hue2rgb(p,q,h+1/3); g=hue2rgb(p,q,h); b=hue2rgb(p,q,h-1/3);} const R=Math.round(r*255),G=Math.round(g*255),B=Math.round(b*255); $('#sw',body).style.background=`rgb(${R},${G},${B})`; $('#out',body).textContent=`RGB: rgb(${R}, ${G}, ${B})\nHEX: #${[R,G,B].map(x=>x.toString(16).padStart(2,'0')).join('')}`; }; body.querySelectorAll('input').forEach(i=>i.addEventListener('input',run)); run(); },
      'conv-contrast': () => { body.innerHTML=`<div class="tool-ui"><div class="row"><label class="field"><span>Warna depan</span><input id="fg" type="color" value="#ffffff"></label><label class="field"><span>Warna belakang</span><input id="bg" type="color" value="#0f766e"></label></div><div class="out" id="preview" style="padding:20px;text-align:center;font-weight:700;font-size:1.1rem">Contoh Teks</div><div class="result-box" id="res"></div></div>`; const lum=hex=>{ const h=hex.replace('#',''); const rgb=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)); return 0.2126*rgb[0]+0.7152*rgb[1]+0.0722*rgb[2]; }; const run=()=>{ const fg=$('#fg',body).value,bg=$('#bg',body).value; const L1=lum(fg),L2=lum(bg); const ratio=(Math.max(L1,L2)+0.05)/(Math.min(L1,L2)+0.05); $('#preview',body).style.color=fg; $('#preview',body).style.background=bg; $('#res',body).innerHTML=`<div class="result-big">${ratio.toFixed(2)}:1</div><p class="result-label">Rasio kontras</p><div class="kv"><div class="kv-row"><span class="kv-k">AA normal</span><span class="kv-v">${ratio>=4.5?'Lulus ✅':'Gagal ❌'}</span></div><div class="kv-row"><span class="kv-k">AA besar</span><span class="kv-v">${ratio>=3?'Lulus ✅':'Gagal ❌'}</span></div><div class="kv-row"><span class="kv-k">AAA normal</span><span class="kv-v">${ratio>=7?'Lulus ✅':'Gagal ❌'}</span></div></div>`; }; body.querySelectorAll('input').forEach(i=>i.addEventListener('input',run)); run(); },
      'conv-colormix': () => { body.innerHTML=`<div class="tool-ui"><div class="row"><label class="field"><span>Warna 1</span><input id="c1" type="color" value="#0f766e"></label><label class="field"><span>Warna 2</span><input id="c2" type="color" value="#f59e0b"></label></div><label class="field"><span>Persen warna 2</span><input id="p" type="range" min="0" max="100" value="50"></label><div class="color-swatch" id="sw"></div><div class="out mono" id="out"></div></div>`; const run=()=>{ const a=$('#c1',body).value,b=$('#c2',body).value,p=+$('#p',body).value/100; const parse=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)); const [r1,g1,b1]=parse(a),[r2,g2,b2]=parse(b); const r=Math.round(r1+(r2-r1)*p),g=Math.round(g1+(g2-g1)*p),bl=Math.round(b1+(b2-b1)*p); const hex='#'+[r,g,bl].map(x=>x.toString(16).padStart(2,'0')).join(''); $('#sw',body).style.background=hex; $('#out',body).textContent=`HEX: ${hex}\nRGB: rgb(${r}, ${g}, ${bl})`; }; body.querySelectorAll('input').forEach(i=>i.addEventListener('input',run)); run(); },
      'conv-shades': () => { body.innerHTML=`<div class="tool-ui"><label class="field"><span>Warna dasar</span><input id="c" type="color" value="#0f766e"></label><div id="out"></div></div>`; const run=()=>{ const hex=$('#c',body).value; const parse=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)); const [r,g,b]=parse(hex); const toHex=(r,g,b)=>'#'+[r,g,b].map(x=>Math.max(0,Math.min(255,Math.round(x))).toString(16).padStart(2,'0')).join(''); let html='<div style="display:grid;gap:6px">'; for(let i=0;i<=10;i++){ const t=i/10; const rr=r+(255-r)*t, gg=g+(255-g)*t, bb=b+(255-b)*t; const h=toHex(rr,gg,bb); html+=`<div style="display:flex;align-items:center;gap:10px"><div style="width:48px;height:32px;border-radius:8px;background:${h};border:1px solid var(--border)"></div><code>${h}</code><span class="muted">tint ${Math.round(t*100)}%</span></div>`; } for(let i=1;i<=10;i++){ const t=i/10; const rr=r*(1-t), gg=g*(1-t), bb=b*(1-t); const h=toHex(rr,gg,bb); html+=`<div style="display:flex;align-items:center;gap:10px"><div style="width:48px;height:32px;border-radius:8px;background:${h};border:1px solid var(--border)"></div><code>${h}</code><span class="muted">shade ${Math.round(t*100)}%</span></div>`; } html+='</div>'; $('#out',body).innerHTML=html; }; $('#c',body).addEventListener('input',run); run(); },
      'conv-bin': () => simpleRun(body,'Konversi', s=>{ const n=parseInt(s,10); if(isNaN(n)) return 'Masukkan angka desimal valid'; return `Desimal: ${n}\nBiner: ${n.toString(2)}\nOktal: ${n.toString(8)}\nHex: ${n.toString(16).toUpperCase()}`; }),
      'conv-bindec': () => simpleRun(body,'Konversi', s=>{ const n=parseInt(s.trim(),2); if(isNaN(n)) return 'Biner tidak valid'; return String(n); }),
      'conv-oct': () => simpleRun(body,'Konversi', s=>{ const n=parseInt(s,10); if(isNaN(n)) return 'Masukkan angka desimal valid'; return n.toString(8); }),
      'conv-hex': () => simpleRun(body,'Konversi', s=>{ const n=parseInt(s,10); if(isNaN(n)) return 'Masukkan angka desimal valid'; return n.toString(16).toUpperCase(); }),
      'conv-hexdec': () => simpleRun(body,'Konversi', s=>{ const n=parseInt(s.trim(),16); if(isNaN(n)) return 'Hex tidak valid'; return String(n); }),
      'conv-roman': () => simpleRun(body,'Konversi', s=>{ let n=parseInt(s,10); if(isNaN(n)||n<=0||n>3999) return 'Masukkan angka 1-3999'; const map=[[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']]; let out=''; for(const [v,sym] of map){ while(n>=v){out+=sym;n-=v;} } return out; }),
      'conv-roman2': () => simpleRun(body,'Konversi', s=>{ const map={I:1,V:5,X:10,L:50,C:100,D:500,M:1000}; const str=s.trim().toUpperCase(); let total=0; for(let i=0;i<str.length;i++){ const cur=map[str[i]], next=map[str[i+1]]; if(!cur) return 'Romawi tidak valid'; if(next>cur) total-=cur; else total+=cur; } return String(total); }),
      'conv-base': () => { body.innerHTML=`<div class="tool-ui"><label class="field"><span>Nilai</span><input id="v" value="255"></label><div class="row"><label class="field"><span>Dari basis</span><input id="from" type="number" value="10" min="2" max="36"></label><label class="field"><span>Ke basis</span><input id="to" type="number" value="16" min="2" max="36"></label></div><div class="row-actions"><button class="btn" id="run">Konversi</button></div><div class="out mono" id="out"></div></div>`; $('#run',body).onclick=()=>{ try{ const n=parseInt($('#v',body).value, parseInt($('#from',body).value)); if(isNaN(n)) throw 0; $('#out',body).textContent=n.toString(parseInt($('#to',body).value)).toUpperCase(); }catch{ $('#out',body).textContent='Input tidak valid'; } }; },
      'conv-scientific': () => simpleRun(body,'Konversi', s=>{ const n=parseFloat(s); if(isNaN(n)) return 'Angka tidak valid'; return `${n.toExponential()}\n\nNormal: ${n.toLocaleString('id-ID')}`; }),
      'conv-unixtodate': () => simpleRun(body,'Konversi', s=>{ const n=Number(s.trim()); if(!n) return 'Masukkan unix timestamp'; const ms = n>1e12 ? n : n*1000; const d=new Date(ms); return `ISO: ${d.toISOString()}\nLokal: ${d.toLocaleString('id-ID')}\nUTC: ${d.toUTCString()}`; }),
      'conv-datetounix': () => simpleRun(body,'Konversi', s=>{ const d=new Date(s); if(isNaN(d)) return 'Tanggal tidak valid'; return `Unix (detik): ${Math.floor(d.getTime()/1000)}\nUnix (ms): ${d.getTime()}\nISO: ${d.toISOString()}`; }),
    };
    if (specials[type]) { specials[type](); return; }

    // fallback generic converter
    body.innerHTML=`<div class="tool-ui"><label class="field"><span>Nilai</span><input id="v" type="text" value="1"></label><div class="row-actions"><button class="btn" id="run">Proses</button></div><div class="out" id="out">Masukkan nilai lalu tekan proses.</div></div>`;
    $('#run',body).onclick=()=>{ $('#out',body).textContent = `Input: ${$('#v',body).value}\n\nGunakan kalkulator/konverter spesifik lain dari daftar untuk hasil presisi.`; };
  }

  function renderUnitConverter(body, cfg) {
    const keys = Object.keys(cfg.units);
    const isTemp = !!cfg.units.C?.to;
    body.innerHTML = `<div class="tool-ui">
      <label class="field"><span>Nilai</span><input id="val" type="number" step="any" value="1"></label>
      <div class="row">
        <label class="field"><span>Dari</span><select id="from">${keys.map(k=>`<option value="${k}">${esc(cfg.units[k].n)}</option>`).join('')}</select></label>
        <label class="field"><span>Ke</span><select id="to">${keys.map((k,i)=>`<option value="${k}" ${i===1?'selected':''}>${esc(cfg.units[k].n)}</option>`).join('')}</select></label>
      </div>
      <div class="result-box"><div class="result-big" id="big">-</div><p class="result-label" id="lbl"></p></div>
      <div class="kv" id="all"></div>
    </div>`;
    const run = () => {
      const val=parseFloat($('#val',body).value); const from=$('#from',body).value; const to=$('#to',body).value;
      if(isNaN(val)){ $('#big',body).textContent='-'; return; }
      let result;
      if (isTemp) { result = cfg.units[to].from(cfg.units[from].to(val)); }
      else { const base = val * cfg.units[from].f; result = base / cfg.units[to].f; }
      const fmt=n=>Number.isFinite(n)? parseFloat(n.toPrecision(12)).toLocaleString('id-ID',{maximumFractionDigits:10}) : 'NaN';
      $('#big',body).textContent = fmt(result);
      $('#lbl',body).textContent = `${cfg.units[from].n} → ${cfg.units[to].n}`;
      const baseVal = isTemp ? cfg.units[from].to(val) : val*cfg.units[from].f;
      $('#all',body).innerHTML = keys.map(k=>{ const v = isTemp ? cfg.units[k].from(baseVal) : baseVal/cfg.units[k].f; return `<div class="kv-row"><span class="kv-k">${esc(cfg.units[k].n)}</span><span class="kv-v">${fmt(v)}</span></div>`; }).join('');
    };
    body.querySelectorAll('input,select').forEach(el=>el.addEventListener('input',run));
    run();
  }
  // ---------- GENERATORS ----------
  function renderGenerator(t, body) {
    const type = t.type;
    const pick = a => a[Math.floor(Math.random()*a.length)];
    const randInt = (min,max) => Math.floor(Math.random()*(max-min+1))+min;
    const chars = {lower:'abcdefghijklmnopqrstuvwxyz', upper:'ABCDEFGHIJKLMNOPQRSTUVWXYZ', num:'0123456789', sym:'!@#$%^&*()-_=+[]{};:,.<>?/'};

    if (type==='gen-uuid') return simpleOut(body,'Buat UUID v4', ()=> ([1e7]+-1e3+-4e3+-8e3+-1e11).replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16)));
    if (type==='gen-ulid') return simpleOut(body,'Buat ULID', ()=> { const t=Date.now().toString(36).toUpperCase().padStart(10,'0'); let r=''; const a='0123456789ABCDEFGHJKMNPQRSTVWXYZ'; for(let i=0;i<16;i++) r+=a[Math.floor(Math.random()*32)]; return t+r; });
    if (type==='gen-password') {
      body.innerHTML=`<div class="tool-ui"><div class="row"><label class="field"><span>Panjang</span><input id="len" type="number" value="16" min="4" max="128"></label><label class="field"><span>Jumlah</span><input id="count" type="number" value="5" min="1" max="50"></label></div><div class="chip-row" id="opts"><label class="chip"><input type="checkbox" id="lower" checked> huruf kecil</label><label class="chip"><input type="checkbox" id="upper" checked> HURUF BESAR</label><label class="chip"><input type="checkbox" id="num" checked> angka</label><label class="chip"><input type="checkbox" id="sym" checked> simbol</label></div><div class="row-actions"><button class="btn" id="run">Buat Password</button></div><div class="out mono" id="out"></div><div class="row-actions"><button class="btn secondary" id="copy">Salin</button></div></div>`;
      $('#run',body).onclick=()=>{ let pool=''; if($('#lower',body).checked) pool+=chars.lower; if($('#upper',body).checked) pool+=chars.upper; if($('#num',body).checked) pool+=chars.num; if($('#sym',body).checked) pool+=chars.sym; if(!pool) pool=chars.lower; const len=Math.max(4,Math.min(128,+$('#len',body).value)); const count=Math.max(1,Math.min(50,+$('#count',body).value)); const out=Array.from({length:count},()=>Array.from(crypto.getRandomValues(new Uint32Array(len))).map(n=>pool[n%pool.length]).join('')).join('\n'); $('#out',body).textContent=out; };
      $('#copy',body).onclick=()=>copyText($('#out',body).textContent); $('#run',body).click(); return;
    }
    if (type==='gen-pin') return simpleOut(body,'Buat PIN', ()=>{ const len=Math.max(3,Math.min(12,parseInt(promptLen||'6'))); return Array.from(crypto.getRandomValues(new Uint8Array(6))).map(n=>n%10).join(''); }, true);
    if (type==='gen-lorem') { renderLorem(body); return; }
    if (type==='gen-quote') { renderQuote(body); return; }
    if (type==='gen-color') return simpleOut(body,'Warna Acak', ()=>{ const hex='#'+Math.floor(Math.random()*0xffffff).toString(16).padStart(6,'0'); const r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16); return `${hex}\nrgb(${r}, ${g}, ${b})`; });
    if (type==='gen-dice') return simpleOut(body,'Lempar Dadu', ()=>`🎲 ${randInt(1,6)}`);
    if (type==='gen-coin') return simpleOut(body,'Lempar Koin', ()=>Math.random()<0.5?'🪙 Kepala (Head)':'🪙 Ekor (Tail)');
    if (type==='gen-yesno') return simpleOut(body,'Jawab', ()=>pick(['Ya ✅','Tidak ❌','Mungkin 🤔','Coba lagi 🔁']));
    if (type==='gen-8ball') return simpleOut(body,'Tanya Bola Ajaib', ()=>pick(['Pasti.','Ya.','Sepertinya ya.','Tanda menunjuk ya.','Coba tanya lagi.','Belum bisa dipastikan.','Lebih baik jangan sekarang.','Jangan berharap.','Tidak.','Sangat diragukan.']));
    if (type==='gen-picker') { body.innerHTML=`<div class="tool-ui"><label class="field"><span>Daftar pilihan (satu per baris)</span><textarea id="in" placeholder="Nasi goreng\nMie ayam\nSate"></textarea></label><div class="row-actions"><button class="btn" id="run">Pilih Acak</button></div><div class="result-box"><div class="result-big" id="out">-</div><p class="result-label">Pilihan</p></div></div>`; $('#run',body).onclick=()=>{ const items=$('#in',body).value.split('\n').map(s=>s.trim()).filter(Boolean); $('#out',body).textContent=items.length?pick(items):'Masukkan pilihan dulu'; }; return; }
    if (type==='gen-teams') { body.innerHTML=`<div class="tool-ui"><label class="field"><span>Nama peserta (satu per baris)</span><textarea id="in" placeholder="Andi\nBudi\nCici\nDedi"></textarea></label><label class="field"><span>Jumlah tim</span><input id="n" type="number" value="2" min="2" max="20"></label><div class="row-actions"><button class="btn" id="run">Bagi Tim</button></div><div class="out" id="out"></div></div>`; $('#run',body).onclick=()=>{ const items=$('#in',body).value.split('\n').map(s=>s.trim()).filter(Boolean).sort(()=>Math.random()-.5); const n=Math.max(2,Math.min(20,+$('#n',body).value||2)); const teams=Array.from({length:n},()=>[]); items.forEach((it,i)=>teams[i%n].push(it)); $('#out',body).textContent=teams.map((t,i)=>`Tim ${i+1}:\n- ${t.join('\n- ')||'(kosong)'}`).join('\n\n'); }; return; }
    if (type==='gen-wheel') { renderWheel(body); return; }
    if (type==='gen-qr') { renderQr(body); return; }
    if (type==='gen-timestamp') return simpleOut(body,'Ambil Timestamp', ()=>{ const d=new Date(); return `Unix (detik): ${Math.floor(d.getTime()/1000)}\nUnix (ms): ${d.getTime()}\nISO: ${d.toISOString()}\nLokal: ${d.toLocaleString('id-ID')}`; });
    if (type==='gen-unixtodate' || type==='conv-unixtodate') { renderConverter({...t,type:'conv-unixtodate'},body); return; }
    if (type==='gen-cron') { body.innerHTML=`<div class="tool-ui"><label class="field"><span>Ekspresi cron (5 bagian)</span><input id="in" value="*/5 * * * *" placeholder="*/5 * * * *"></label><div class="row-actions"><button class="btn" id="run">Jelaskan</button></div><div class="out" id="out"></div></div>`; $('#run',body).onclick=()=>{ const p=$('#in',body).value.trim().split(/\s+/); if(p.length<5){$('#out',body).textContent='Format cron umumnya 5 bagian: menit jam hari-bulan bulan hari-minggu'; return;} const [min,hr,dom,mon,dow]=p; $('#out',body).textContent=`Menit: ${min}\nJam: ${hr}\nTanggal (hari bulan): ${dom}\nBulan: ${mon}\nHari minggu: ${dow}\n\nContoh umum:\n*/5 * * * * = tiap 5 menit\n0 9 * * 1-5 = jam 09:00 Senin-Jumat\n0 0 1 * * = tanggal 1 tiap bulan`; }; $('#run',body).click(); return; }
    if (type==='gen-regex') { renderRegexTester(body); return; }
    if (type==='gen-hash') { renderHash(body); return; }
    if (type==='gen-jwtdec') { renderJwtDecode(body); return; }
    if (type==='gen-luhn') { renderLuhn(body); return; }
    if (type==='gen-sequence') { body.innerHTML=`<div class="tool-ui"><div class="row"><label class="field"><span>Mulai</span><input id="start" type="number" value="1"></label><label class="field"><span>Selesai</span><input id="end" type="number" value="10"></label><label class="field"><span>Step</span><input id="step" type="number" value="1"></label></div><div class="row-actions"><button class="btn" id="run">Buat</button></div><div class="out mono" id="out"></div></div>`; $('#run',body).onclick=()=>{ const a=+$('#start',body).value,b=+$('#end',body).value,s=+$('#step',body).value||1; const arr=[]; if(s===0){$('#out',body).textContent='Step tidak boleh 0';return;} if(a<=b){for(let i=a;i<=b;i+=Math.abs(s)) arr.push(i);} else {for(let i=a;i>=b;i-=Math.abs(s)) arr.push(i);} $('#out',body).textContent=arr.join(', '); }; $('#run',body).click(); return; }
    if (type==='gen-progressbar') { body.innerHTML=`<div class="tool-ui"><label class="field"><span>Progress (%)</span><input id="p" type="range" min="0" max="100" value="60"></label><div class="out mono" id="out"></div><div class="row-actions"><button class="btn secondary" id="copy">Salin</button></div></div>`; const run=()=>{ const p=+$('#p',body).value; const total=20; const filled=Math.round(p/100*total); $('#out',body).textContent=`[${'#'.repeat(filled)}${'-'.repeat(total-filled)}] ${p}%`; }; $('#p',body).oninput=run; run(); $('#copy',body).onclick=()=>copyText($('#out',body).textContent); return; }

    // name/idea generators
    const nameSets = {
      'gen-name': ['Ayu','Bima','Citra','Dewi','Eka','Fajar','Galih','Hana','Indra','Joko','Kirana','Lestari','Maya','Nanda','Putra','Rani','Sari','Tama','Utami','Wulan','Yudha','Zahra'],
      'gen-username': ['kopi','santai','pixel','ninja','galaxy','cepat','keren','suka','jago','lucu','senja','mangga','banyu','awan','gajah','singa'],
      'gen-animal': ['Kucing','Anjing','Harimau','Panda','Koala','Elang','Lumba-lumba','Kelinci','Rubah','Serigala','Burung hantu','Kuda'],
      'gen-country': ['Indonesia','Jepang','Korea Selatan','Brasil','Prancis','Mesir','Kanada','Australia','Italia','Jerman','Thailand','Turki'],
      'gen-city': ['Jakarta','Bandung','Surabaya','Yogyakarta','Denpasar','Medan','Makassar','Semarang','Tokyo','Seoul','London','Paris'],
      'gen-food': ['Nasi goreng','Sate ayam','Bakso','Rendang','Mie ayam','Soto','Gado-gado','Ayam geprek','Pempek','Martabak'],
      'gen-activity': ['Jalan kaki 10 menit','Bereskan meja','Minum air putih','Baca 5 halaman','Stretching','Rapikan galeri foto','Tulis 3 hal yang disyukuri'],
      'gen-joke': ['Kenapa komputer suka dingin? Karena banyak kipasnya.','Kenapa programmer suka gelap? Karena light mode menyerang mata.','Saya mau diet, tapi nasi goreng memanggil.','WiFi saya kuat, tapi niat saya lemah.'],
      'gen-fact': ['Madu bisa awet sangat lama jika disimpan benar.','Gurita punya tiga jantung.','Pisang termasuk buah beri secara botani.','Otak manusia memakai sekitar 20% energi tubuh.'],
      'gen-riddle': ['Apa yang punya kunci tapi tidak bisa membuka pintu? (Piano)','Apa yang naik tapi tidak pernah turun? (Usia)','Semakin diambil semakin besar. Apa itu? (Lubang)'],
      'gen-excuse': ['Maaf, alarm saya ikut libur.','Saya sudah di jalan, tapi jalannya jauh.','Kucing saya duduk di atas charger.','Saya ketiduran habis niat tidur 5 menit.'],
      'gen-motivation': ['Pelan tidak apa-apa, asal tidak berhenti.','Kamu tidak harus hebat untuk mulai.','Satu tugas selesai lebih baik dari sepuluh direncanakan.'],
      'gen-compliment': ['Kamu punya cara berpikir yang keren.','Kerjamu rapi banget.','Kamu bikin suasana jadi lebih enak.'],
    };
    if (nameSets[type]) return simpleOut(body,'Generate', ()=>pick(nameSets[type]) + (type==='gen-username' ? randInt(10,999) : ''));

    // fallback generator
    simpleOut(body,'Generate', ()=> {
      if (type.includes('name')) return pick(['Alpha','Nova','Luna','Milo','Kiko','Raya','Zeno','Ari','Niko','Sora']) + ' ' + pick(['Prime','Spark','Wave','Lab','Core','Studio','Works']);
      if (type.includes('color')) return '#'+Math.floor(Math.random()*0xffffff).toString(16).padStart(6,'0');
      if (type.includes('number')||type.includes('dice')||type.includes('otp')) return String(randInt(1000,999999));
      return `${t.name}: ${Math.random().toString(36).slice(2,10).toUpperCase()}`;
    });
  }

  let promptLen = 6;
  function simpleOut(body, label, fn, askLen) {
    body.innerHTML = `<div class="tool-ui">${askLen?`<label class="field"><span>Panjang</span><input id="len" type="number" value="6" min="1" max="64"></label>`:''}<div class="row-actions"><button class="btn" id="run">${esc(label)}</button></div><div class="out mono" id="out" style="min-height:72px"></div><div class="row-actions"><button class="btn secondary" id="copy">Salin</button></div></div>`;
    const run=()=>{ if(askLen) promptLen=$('#len',body).value; $('#out',body).textContent = typeof fn==='function'?fn():String(fn); };
    $('#run',body).onclick=run; $('#copy',body).onclick=()=>copyText($('#out',body).textContent); run();
  }
  function renderWheel(body){
    body.innerHTML=`<div class="tool-ui"><label class="field"><span>Daftar pilihan (satu per baris)</span><textarea id="in" style="min-height:140px">Makan\nBelajar\nMain\nTidur</textarea></label><div class="row-actions"><button class="btn" id="run">Putar</button></div><div class="result-box" style="text-align:center"><div class="result-big" id="out">-</div><p class="result-label">Hasil</p></div></div>`;
    $('#run',body).onclick=()=>{ const items=$('#in',body).value.split('\n').map(s=>s.trim()).filter(Boolean); if(!items.length){$('#out',body).textContent='Isi pilihan dulu';return;} let i=0; const t=setInterval(()=>{ $('#out',body).textContent=items[i++%items.length]; },70); setTimeout(()=>{ clearInterval(t); $('#out',body).textContent=pick(items); },1200); };
    const pick=a=>a[Math.floor(Math.random()*a.length)];
  }

  function renderQr(body){
    body.innerHTML=`<div class="tool-ui"><label class="field"><span>Teks / URL</span><textarea id="in" placeholder="https://contoh.com">https://example.com</textarea></label><div class="row-actions"><button class="btn" id="run">Buat QR</button></div><div class="canvas-wrap"><canvas id="cv" width="256" height="256" style="max-width:256px;width:100%"></canvas></div><p class="help">QR dibuat lokal di browser (tanpa kirim data). Untuk data panjang, gunakan teks lebih pendek.</p><div class="row-actions"><button class="btn secondary" id="dl">Download PNG</button></div></div>`;
    const cv=$('#cv',body), ctx=cv.getContext('2d');
    const run=()=>{ const text=$('#in',body).value||' '; drawQR(text, cv, ctx); };
    $('#run',body).onclick=run; $('#dl',body).onclick=()=>{ const a=document.createElement('a'); a.download='qr.png'; a.href=cv.toDataURL('image/png'); a.click(); };
    run();
  }

  // Minimal QR generator (byte mode, version auto 1-10, ECC M) - compact implementation
  function drawQR(text, canvas, ctx) {
    try {
      const qr = makeQR(text);
      const size = qr.length;
      const scale = Math.floor(canvas.width / (size + 8));
      const margin = Math.floor((canvas.width - size*scale)/2);
      ctx.fillStyle='#fff'; ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.fillStyle='#000';
      for(let y=0;y<size;y++) for(let x=0;x<size;x++) if(qr[y][x]) ctx.fillRect(margin+x*scale, margin+y*scale, scale, scale);
    } catch(e) {
      ctx.fillStyle='#fff'; ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.fillStyle='#000'; ctx.font='14px sans-serif'; ctx.fillText('QR gagal: teks terlalu panjang', 10, 40);
    }
  }
  // tiny QR engine based on common public-domain compact approach
  function makeQR(text) {
    // Use a simple QR implementation via a minimal encoder
    // For robustness in this offline file, we implement a small byte-mode QR for versions 1-10, ECC L.
    return QRMini(text).modules;
  }
  // Compact QR (version 1-10, byte mode, ECC L)
  function QRMini(text){
    const utf8 = unescape(encodeURIComponent(text));
    const data = [...utf8].map(c=>c.charCodeAt(0));
    const caps = [0,17,32,53,78,106,134,154,192,230,271]; // L byte cap v1-10
    let version=0; for(let v=1;v<=10;v++){ if(data.length<=caps[v]){version=v; break;} }
    if(!version) throw new Error('Teks terlalu panjang untuk QR offline ini');
    const size = version*4+17;
    const modules = Array.from({length:size},()=>Array(size).fill(null));
    const reserved = Array.from({length:size},()=>Array(size).fill(false));
    const set=(r,c,v,darkOnly)=>{ if(r<0||c<0||r>=size||c>=size) return; if(modules[r][c]!==null && !darkOnly) return; modules[r][c]=!!v; reserved[r][c]=true; };
    const setData=(r,c,v)=>{ if(r<0||c<0||r>=size||c>=size) return false; if(reserved[r][c]) return false; modules[r][c]=!!v; return true; };
    function placeFinder(r,c){
      for(let dr=-1;dr<=7;dr++) for(let dc=-1;dc<=7;dc++){
        const rr=r+dr, cc=c+dc; if(rr<0||cc<0||rr>=size||cc>=size) continue;
        const inOuter = dr>=0&&dr<=6&&(dc===0||dc===6) || dc>=0&&dc<=6&&(dr===0||dr===6);
        const inInner = dr>=2&&dr<=4&&dc>=2&&dc<=4;
        set(rr,cc,inOuter||inInner);
      }
    }
    placeFinder(0,0); placeFinder(0,size-7); placeFinder(size-7,0);
    // separators/timing
    for(let i=8;i<size-8;i++){ set(6,i,i%2===0); set(i,6,i%2===0); }
    // alignment
    const alignPos = {1:[],2:[6,18],3:[6,22],4:[6,26],5:[6,30],6:[6,34],7:[6,22,38],8:[6,24,42],9:[6,26,46],10:[6,28,50]}[version];
    for(let i=0;i<alignPos.length;i++) for(let j=0;j<alignPos.length;j++){
      const r=alignPos[i], c=alignPos[j];
      if(reserved[r] && reserved[r][c] && (r<9&&c<9 || r<9&&c>size-9 || r>size-9&&c<9)) continue;
      let ok=true; for(let dr=-2;dr<=2;dr++) for(let dc=-2;dc<=2;dc++){ const rr=r+dr,cc=c+dc; if(rr<0||cc<0||rr>=size||cc>=size) continue; if((rr<9&&cc<9)||(rr<9&&cc>size-9)||(rr>size-9&&cc<9)) {ok=false;} }
      if(!ok) continue;
      for(let dr=-2;dr<=2;dr++) for(let dc=-2;dc<=2;dc++){ const rr=r+dr,cc=c+dc; const v=Math.max(Math.abs(dr),Math.abs(dc))!==1; set(rr,cc,v); }
    }
    // dark module
    set(size-8,8,true);
    // reserve format
    for(let i=0;i<9;i++){ if(i!==6){ set(8,i,false); set(i,8,false);} }
    for(let i=0;i<8;i++){ if(i!==6) set(size-1-i,8,false); set(8,size-1-i,false); }
    // version info for 7-10 not needed
    // data codewords
    const eccTable = {1:7,2:10,3:15,4:20,5:26,6:18,7:20,8:24,9:30,10:18}; // L
    const totalCodewords = {1:26,2:44,3:70,4:100,5:134,6:172,7:196,8:242,9:292,10:346}[version];
    const eccLen = eccTable[version];
    const dataLen = totalCodewords - eccLen;
    const bits=[];
    const pushBits=(val,len)=>{ for(let i=len-1;i>=0;i--) bits.push(((val>>i)&1)?1:0); };
    pushBits(4,4); // byte mode
    const countLen = version<10?8:16;
    pushBits(data.length, countLen);
    data.forEach(b=>pushBits(b,8));
    pushBits(0, Math.min(4, dataLen*8-bits.length));
    while(bits.length%8!==0) bits.push(0);
    const pad=[0xec,0x11]; let pi=0;
    const codewords=[];
    for(let i=0;i<bits.length;i+=8) codewords.push(parseInt(bits.slice(i,i+8).join(''),2));
    while(codewords.length<dataLen){ codewords.push(pad[pi++%2]); }
    const ecc = reedSolomon(codewords, eccLen);
    const all = codewords.concat(ecc);
    // place data
    let bitIndex=0;
    let dir=-1;
    for(let col=size-1; col>0; col-=2){
      if(col===6) col--;
      for(let i=0;i<size;i++){
        const row = dir===-1 ? size-1-i : i;
        for(let dx=0;dx<2;dx++){
          const c=col-dx;
          if(reserved[row][c]) continue;
          let bit=false;
          if(bitIndex < all.length*8){ bit = ((all[Math.floor(bitIndex/8)] >> (7-(bitIndex%8))) & 1) === 1; bitIndex++; }
          modules[row][c]=bit;
        }
      }
      dir*=-1;
    }
    // mask 0: (r+c)%2==0
    for(let r=0;r<size;r++) for(let c=0;c<size;c++) if(!reserved[r][c]) modules[r][c] = modules[r][c] ^ ((r+c)%2===0);
    // format bits for ECC L (01) mask 0 => 111011111000100
    const format = 0x77C4; // precomputed for L, mask 0
    const fmtBits = format.toString(2).padStart(15,'0');
    const fmtPosA = [[0,8],[1,8],[2,8],[3,8],[4,8],[5,8],[7,8],[8,8],[8,7],[8,5],[8,4],[8,3],[8,2],[8,1],[8,0]];
    const fmtPosB = [[8,size-1],[8,size-2],[8,size-3],[8,size-4],[8,size-5],[8,size-6],[8,size-7],[size-7,8],[size-6,8],[size-5,8],[size-4,8],[size-3,8],[size-2,8],[size-1,8]];
    for(let i=0;i<15;i++){ const v=fmtBits[i]==='1'; const [r1,c1]=fmtPosA[i]; modules[r1][c1]=v; reserved[r1][c1]=true; const [r2,c2]=fmtPosB[i]; modules[r2][c2]=v; reserved[r2][c2]=true; }
    // fill nulls
    for(let r=0;r<size;r++) for(let c=0;c<size;c++) if(modules[r][c]===null) modules[r][c]=false;
    return {modules};
  }
  function reedSolomon(data, eccLen){
    const gfExp=new Array(512).fill(0), gfLog=new Array(256).fill(0);
    let x=1; for(let i=0;i<255;i++){ gfExp[i]=x; gfLog[x]=i; x<<=1; if(x&256) x^=0x11d; } for(let i=255;i<512;i++) gfExp[i]=gfExp[i-255];
    const mul=(a,b)=>a&&b?gfExp[gfLog[a]+gfLog[b]]:0;
    let gen=[1]; for(let i=0;i<eccLen;i++){ const next=Array(gen.length+1).fill(0); for(let j=0;j<gen.length;j++){ next[j]^=gen[j]; next[j+1]^=mul(gen[j], gfExp[i]); } gen=next; }
    const out=Array(eccLen).fill(0);
    for(const d of data){ const factor=d^out[0]; out.shift(); out.push(0); if(factor) for(let i=0;i<eccLen;i++) out[i]^=mul(gen[i+1]||0,factor); }
    return out;
  }
  function renderRegexTester(body){
    body.innerHTML=`<div class="tool-ui"><label class="field"><span>Regex</span><input id="pat" placeholder="contoh: \\b\\w+@\\w+\\.\\w+\\b"></label><div class="chip-row"><label class="chip"><input type="checkbox" id="g" checked> g</label><label class="chip"><input type="checkbox" id="i"> i</label><label class="chip"><input type="checkbox" id="m"> m</label></div><label class="field"><span>Teks uji</span><textarea id="txt" style="min-height:140px" placeholder="Tempel teks di sini..."></textarea></label><div class="row-actions"><button class="btn" id="run">Tes</button></div><div class="out mono" id="out"></div></div>`;
    $('#run',body).onclick=()=>{
      try{
        const flags=($('#g',body).checked?'g':'')+($('#i',body).checked?'i':'')+($('#m',body).checked?'m':'');
        const re=new RegExp($('#pat',body).value, flags);
        const s=$('#txt',body).value;
        const matches=[]; let m;
        if(flags.includes('g')){ while((m=re.exec(s))!==null){ matches.push({match:m[0], index:m.index, groups:m.slice(1)}); if(!m[0]) re.lastIndex++; } }
        else { m=re.exec(s); if(m) matches.push({match:m[0], index:m.index, groups:m.slice(1)}); }
        $('#out',body).textContent = matches.length ? JSON.stringify(matches,null,2) : 'Tidak ada match.';
      }catch(e){ $('#out',body).textContent='Regex error: '+e.message; }
    };
  }

  async function sha(text, algo='SHA-256'){
    const buf = await crypto.subtle.digest(algo, new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('');
  }
  function renderHash(body){
    body.innerHTML=`<div class="tool-ui"><label class="field"><span>Teks</span><textarea id="in" placeholder="Teks untuk di-hash"></textarea></label><div class="row-actions"><button class="btn" id="run">Hash</button></div><div class="out mono" id="out"></div></div>`;
    $('#run',body).onclick=async()=>{
      const s=$('#in',body).value;
      try{
        const [s1,s256,s512] = await Promise.all([sha(s,'SHA-1'), sha(s,'SHA-256'), sha(s,'SHA-512')]);
        $('#out',body).textContent = `SHA-256:\n${s256}\n\nSHA-1:\n${s1}\n\nSHA-512:\n${s512}`;
      }catch(e){ $('#out',body).textContent='Error: '+e.message; }
    };
  }
  function renderJwtDecode(body){
    body.innerHTML=`<div class="tool-ui"><label class="field"><span>JWT</span><textarea id="in" placeholder="eyJ..."></textarea></label><div class="row-actions"><button class="btn" id="run">Decode</button></div><div class="out mono" id="out"></div><p class="help">Hanya decode, tidak memverifikasi tanda tangan.</p></div>`;
    $('#run',body).onclick=()=>{
      try{
        const parts=$('#in',body).value.trim().split('.');
        if(parts.length<2) throw new Error('Format JWT tidak valid');
        const dec = s=>{ s=s.replace(/-/g,'+').replace(/_/g,'/'); while(s.length%4) s+='='; return decodeURIComponent(escape(atob(s))); };
        const header=JSON.parse(dec(parts[0]));
        const payload=JSON.parse(dec(parts[1]));
        $('#out',body).textContent = `HEADER:\n${JSON.stringify(header,null,2)}\n\nPAYLOAD:\n${JSON.stringify(payload,null,2)}`;
      }catch(e){ $('#out',body).textContent='Error: '+e.message; }
    };
  }
  function renderLuhn(body){
    body.innerHTML=`<div class="tool-ui"><label class="field"><span>Nomor kartu / angka</span><input id="in" placeholder="4111111111111111"></label><div class="row-actions"><button class="btn" id="run">Cek</button></div><div class="result-box" id="out"></div><p class="help">Cek digit (algoritma Luhn). Ini bukan verifikasi kartu asli.</p></div>`;
    $('#run',body).onclick=()=>{
      const s=$('#in',body).value.replace(/\D/g,''); if(!s){$('#out',body).innerHTML='<div class="result-big">-</div>';return;}
      let sum=0, dbl=false; for(let i=s.length-1;i>=0;i--){ let d=+s[i]; if(dbl){d*=2; if(d>9)d-=9;} sum+=d; dbl=!dbl; }
      const ok=sum%10===0;
      $('#out',body).innerHTML=`<div class="result-big">${ok?'✅ Valid (Luhn)':'❌ Tidak valid'}</div><p class="result-label">Panjang: ${s.length} digit</p>`;
    };
  }
  // ---------- DEV TOOLS ----------
  function renderDev(t, body) {
    const type=t.type;
    if(type==='dev-jsonpath'){ body.innerHTML=`<div class="tool-ui"><label class="field"><span>JSON</span><textarea id="json" style="min-height:140px" placeholder='{"a":{"b":[1,2]}}'></textarea></label><label class="field"><span>Path (contoh: a.b[1])</span><input id="path" placeholder="a.b[0]"></label><div class="row-actions"><button class="btn" id="run">Ambil</button></div><div class="out mono" id="out"></div></div>`; $('#run',body).onclick=()=>{ try{ const obj=JSON.parse($('#json',body).value); const path=$('#path',body).value.trim(); const parts=path.replace(/\[(\d+)\]/g,'.$1').split('.').filter(Boolean); let cur=obj; for(const p of parts) cur=cur?.[p]; $('#out',body).textContent=typeof cur==='string'?cur:JSON.stringify(cur,null,2);}catch(e){$('#out',body).textContent='Error: '+e.message;} }; return; }
    if(type==='dev-regexsheet'){ body.innerHTML=`<div class="tool-ui"><div class="out mono" style="min-height:220px">.       karakter apa saja
\\d      digit (0-9)
\\w      huruf/angka/underscore
\\s      spasi/whitespace
^       awal string
$       akhir string
+       1 atau lebih
*       0 atau lebih
?       0 atau 1
{n,m}   jumlah n sampai m
[abc]   salah satu dari a,b,c
[^abc]  selain a,b,c
(abc)   grup
a|b     a atau b
\\b      batas kata

Contoh:
Email sederhana: [\\w.+-]+@[\\w.-]+\\.[a-zA-Z]{2,}
Nomor HP ID: (\\+62|0)8[0-9]{7,11}
URL: https?:\\/\\/[^\\s]+</div></div>`; return; }
    if(type==='dev-colorpick'){ body.innerHTML=`<div class="tool-ui"><label class="field"><span>Pilih warna</span><input id="c" type="color" value="#0f766e" style="height:56px"></label><div class="color-swatch" id="sw"></div><div class="out mono" id="out"></div><div class="row-actions"><button class="btn secondary" id="copy">Salin HEX</button></div></div>`; const run=()=>{ const hex=$('#c',body).value; const r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16); $('#sw',body).style.background=hex; $('#out',body).textContent=`HEX: ${hex}\nRGB: rgb(${r}, ${g}, ${b})`; }; $('#c',body).oninput=run; $('#copy',body).onclick=()=>copyText($('#c',body).value); run(); return; }
    if(type==='dev-boxshadow'){ body.innerHTML=`<div class="tool-ui"><div class="row"><label class="field"><span>X</span><input id="x" type="range" min="-50" max="50" value="0"></label><label class="field"><span>Y</span><input id="y" type="range" min="-50" max="50" value="8"></label></div><div class="row"><label class="field"><span>Blur</span><input id="b" type="range" min="0" max="100" value="24"></label><label class="field"><span>Spread</span><input id="s" type="range" min="-50" max="50" value="0"></label></div><label class="field"><span>Warna</span><input id="c" type="color" value="#000000"></label><div class="preview-box" style="padding:30px"><div id="box" style="height:100px;border-radius:16px;background:var(--card);"></div></div><div class="out mono" id="out"></div><div class="row-actions"><button class="btn secondary" id="copy">Salin CSS</button></div></div>`; const run=()=>{ const css=`box-shadow: ${$('#x',body).value}px ${$('#y',body).value}px ${$('#b',body).value}px ${$('#s',body).value}px ${$('#c',body).value}40;`; $('#box',body).style.boxShadow=`${$('#x',body).value}px ${$('#y',body).value}px ${$('#b',body).value}px ${$('#s',body).value}px ${$('#c',body).value}40`; $('#out',body).textContent=css; }; body.querySelectorAll('input').forEach(i=>i.oninput=run); $('#copy',body).onclick=()=>copyText($('#out',body).textContent); run(); return; }
    if(type==='dev-gradient' || type==='gen-gradient'){ body.innerHTML=`<div class="tool-ui"><div class="row"><label class="field"><span>Warna 1</span><input id="c1" type="color" value="#0f766e"></label><label class="field"><span>Warna 2</span><input id="c2" type="color" value="#14b8a6"></label></div><label class="field"><span>Sudut</span><input id="a" type="range" min="0" max="360" value="135"></label><div id="preview" style="height:140px;border-radius:16px;border:1px solid var(--border)"></div><div class="out mono" id="out"></div><div class="row-actions"><button class="btn secondary" id="copy">Salin CSS</button></div></div>`; const run=()=>{ const css=`background: linear-gradient(${$('#a',body).value}deg, ${$('#c1',body).value}, ${$('#c2',body).value});`; $('#preview',body).style.background=`linear-gradient(${$('#a',body).value}deg, ${$('#c1',body).value}, ${$('#c2',body).value})`; $('#out',body).textContent=css; }; body.querySelectorAll('input').forEach(i=>i.oninput=run); $('#copy',body).onclick=()=>copyText($('#out',body).textContent); run(); return; }
    if(type==='dev-meta' || type==='dev-metatags'){ body.innerHTML=`<div class="tool-ui"><label class="field"><span>Judul</span><input id="title" placeholder="Judul halaman"></label><label class="field"><span>Deskripsi</span><textarea id="desc" style="min-height:80px"></textarea></label><label class="field"><span>URL</span><input id="url" placeholder="https://..."></label><label class="field"><span>Kata kunci</span><input id="kw" placeholder="kata, kunci"></label><div class="row-actions"><button class="btn" id="run">Buat Meta Tags</button></div><div class="out mono" id="out"></div><div class="row-actions"><button class="btn secondary" id="copy">Salin</button></div></div>`; $('#run',body).onclick=()=>{ const t=$('#title',body).value,d=$('#desc',body).value,u=$('#url',body).value,k=$('#kw',body).value; $('#out',body).textContent=`<title>${t}</title>\n<meta name="description" content="${d}">\n<meta name="keywords" content="${k}">\n<meta property="og:title" content="${t}">\n<meta property="og:description" content="${d}">\n<meta property="og:url" content="${u}">\n<meta name="twitter:card" content="summary_large_image">`; }; $('#copy',body).onclick=()=>copyText($('#out',body).textContent); return; }
    if(type==='dev-ua'){ body.innerHTML=`<div class="tool-ui"><div class="out mono" id="out"></div><div class="row-actions"><button class="btn secondary" id="copy">Salin</button></div></div>`; const ua=navigator.userAgent; $('#out',body).textContent=`User Agent:\n${ua}\n\nPlatform: ${navigator.platform||'-'}\nBahasa: ${navigator.language}\nOnline: ${navigator.onLine}\nCookie enabled: ${navigator.cookieEnabled}\nLayar: ${screen.width} x ${screen.height}\nViewport: ${innerWidth} x ${innerHeight}\nDPR: ${devicePixelRatio}`; $('#copy',body).onclick=()=>copyText($('#out',body).textContent); return; }
    if(type==='dev-screensize' || type==='dev-browserinfo' || type==='dev-network' || type==='dev-battery' || type==='dev-localstorage' || type==='dev-cookies'){
      body.innerHTML=`<div class="tool-ui"><div class="out mono" id="out">Memuat...</div><div class="row-actions"><button class="btn secondary" id="refresh">Refresh</button></div></div>`;
      const run=async()=>{
        let extra='';
        if(type==='dev-network'){ const c=navigator.connection||navigator.mozConnection||navigator.webkitConnection; extra = c?`\nTipe: ${c.effectiveType||'-'}\nDownlink: ${c.downlink||'-'} Mbps\nRTT: ${c.rtt||'-'} ms\nSave-Data: ${c.saveData||false}`:'\nNetwork Information API tidak tersedia.'; }
        if(type==='dev-battery'){ try{ const b=await navigator.getBattery?.(); extra=b?`\nLevel: ${Math.round(b.level*100)}%\nCharging: ${b.charging}`:'\nBattery API tidak tersedia.'; }catch{ extra='\nBattery API tidak tersedia.'; } }
        if(type==='dev-localstorage'){ const keys=Object.keys(localStorage); extra=`\nJumlah key: ${keys.length}\n\n`+keys.slice(0,50).map(k=>`- ${k}: ${(localStorage.getItem(k)||'').length} chars`).join('\n'); }
        if(type==='dev-cookies'){ extra=`\nCookie:\n${document.cookie||'(kosong)'}`; }
        $('#out',body).textContent=`User Agent: ${navigator.userAgent}\nPlatform: ${navigator.platform||'-'}\nBahasa: ${navigator.language}\nOnline: ${navigator.onLine}\nLayar: ${screen.width}x${screen.height}\nViewport: ${innerWidth}x${innerHeight}\nDPR: ${devicePixelRatio}\nWarna: ${screen.colorDepth}-bit\nTouch points: ${navigator.maxTouchPoints||0}${extra}`;
      };
      $('#refresh',body).onclick=run; run(); return;
    }
    if(type==='dev-vibrate'){ body.innerHTML=`<div class="tool-ui"><p class="help">Bekerja di HP yang mendukung Vibration API (biasanya Android Chrome).</p><div class="row-actions"><button class="btn" id="v1">Getar Pendek</button><button class="btn secondary" id="v2">Getar Pola</button></div><div class="status" id="st"></div></div>`; $('#v1',body).onclick=()=>{ const ok=navigator.vibrate?.(200); $('#st',body).textContent=ok?'Getaran dikirim.':'Vibration API tidak didukung di browser ini.'; }; $('#v2',body).onclick=()=>{ const ok=navigator.vibrate?.([100,50,100,50,300]); $('#st',body).textContent=ok?'Pola getaran dikirim.':'Vibration API tidak didukung.'; }; return; }
    if(type==='dev-share'){ body.innerHTML=`<div class="tool-ui"><label class="field"><span>Teks</span><textarea id="txt">Halo dari Tools1000+!</textarea></label><label class="field"><span>URL</span><input id="url" placeholder="https://..."></label><div class="row-actions"><button class="btn" id="run">Bagikan</button></div><div class="status" id="st"></div></div>`; $('#run',body).onclick=async()=>{ try{ if(!navigator.share) throw new Error('Web Share API tidak didukung.'); await navigator.share({title:'Tools1000+', text:$('#txt',body).value, url:$('#url',body).value||undefined}); $('#st',body).textContent='Berhasil dibagikan.'; $('#st',body).className='status ok'; }catch(e){ $('#st',body).textContent=e.message; $('#st',body).className='status err'; } }; return; }
    if(type==='dev-clipboard'){ body.innerHTML=`<div class="tool-ui"><label class="field"><span>Teks</span><textarea id="txt">Teks contoh</textarea></label><div class="row-actions"><button class="btn" id="copy">Copy</button><button class="btn secondary" id="paste">Paste</button></div><div class="status" id="st"></div></div>`; $('#copy',body).onclick=()=>copyText($('#txt',body).value); $('#paste',body).onclick=async()=>{ try{ $('#txt',body).value=await navigator.clipboard.readText(); $('#st',body).textContent='Ditempel.'; }catch(e){ $('#st',body).textContent='Gagal paste: '+e.message; $('#st',body).className='status err'; } }; return; }
    if(type==='dev-tts'){ body.innerHTML=`<div class="tool-ui"><label class="field"><span>Teks</span><textarea id="txt">Halo, ini adalah text to speech.</textarea></label><div class="row"><label class="field"><span>Rate</span><input id="rate" type="number" step="0.1" value="1"></label><label class="field"><span>Pitch</span><input id="pitch" type="number" step="0.1" value="1"></label></div><div class="row-actions"><button class="btn" id="speak">Bacakan</button><button class="btn secondary" id="stop">Stop</button></div><div class="status" id="st"></div></div>`; $('#speak',body).onclick=()=>{ if(!('speechSynthesis' in window)){ $('#st',body).textContent='SpeechSynthesis tidak didukung.'; return;} speechSynthesis.cancel(); const u=new SpeechSynthesisUtterance($('#txt',body).value); u.rate=parseFloat($('#rate',body).value)||1; u.pitch=parseFloat($('#pitch',body).value)||1; u.lang='id-ID'; speechSynthesis.speak(u); }; $('#stop',body).onclick=()=>speechSynthesis.cancel(); return; }
    if(type==='dev-speechtotext'){ body.innerHTML=`<div class="tool-ui"><p class="help">Butuh browser yang mendukung Speech Recognition (Chrome Android biasanya mendukung).</p><div class="row-actions"><button class="btn" id="start">Mulai Dengar</button><button class="btn secondary" id="stop">Stop</button></div><label class="field"><span>Hasil</span><textarea id="out" style="min-height:140px"></textarea></label><div class="status" id="st"></div></div>`; const SR=window.SpeechRecognition||window.webkitSpeechRecognition; let rec; $('#start',body).onclick=()=>{ if(!SR){$('#st',body).textContent='Speech Recognition tidak didukung.';return;} rec=new SR(); rec.lang='id-ID'; rec.continuous=true; rec.interimResults=true; rec.onresult=e=>{ let t=''; for(const r of e.results) t+=r[0].transcript; $('#out',body).value=t; }; rec.onerror=e=>$('#st',body).textContent='Error: '+e.error; rec.start(); $('#st',body).textContent='Mendengarkan...'; }; $('#stop',body).onclick=()=>{ try{rec?.stop();}catch{} $('#st',body).textContent='Berhenti.'; }; return; }
    if(type==='dev-wordcount' || type==='dev-httpcodes'){ const codes=`200 OK\n201 Created\n204 No Content\n301 Moved Permanently\n302 Found\n304 Not Modified\n400 Bad Request\n401 Unauthorized\n403 Forbidden\n404 Not Found\n405 Method Not Allowed\n408 Request Timeout\n409 Conflict\n410 Gone\n413 Payload Too Large\n415 Unsupported Media Type\n422 Unprocessable Entity\n429 Too Many Requests\n500 Internal Server Error\n501 Not Implemented\n502 Bad Gateway\n503 Service Unavailable\n504 Gateway Timeout`; body.innerHTML=`<div class="tool-ui"><label class="field"><span>Cari kode</span><input id="q" placeholder="404"></label><div class="out mono" id="out">${esc(codes)}</div></div>`; $('#q',body).oninput=()=>{ const q=$('#q',body).value.toLowerCase(); $('#out',body).textContent=codes.split('\n').filter(l=>l.toLowerCase().includes(q)).join('\n')||'Tidak ditemukan.'; }; return; }
    if(type==='dev-chmod'){ body.innerHTML=`<div class="tool-ui"><p class="help">Centang izin untuk owner/group/others.</p><div class="out" id="out"></div></div>`; const perms=['r','w','x']; const groups=['Owner','Group','Others']; const state={Owner:[1,1,1],Group:[1,0,1],Others:[1,0,1]}; const render=()=>{ let html='<div style="display:grid;gap:10px">'; groups.forEach(g=>{ html+=`<div><strong>${g}</strong><div class="chip-row" style="margin-top:6px">`; perms.forEach((p,i)=>{ html+=`<label class="chip"><input type="checkbox" data-g="${g}" data-i="${i}" ${state[g][i]?'checked':''}> ${p}</label>`; }); html+='</div></div>'; }); const oct=groups.map(g=>parseInt(state[g].map(Number).join(''),2)).join(''); const sym=groups.map(g=>g=g).map(g=>state[g].map((v,i)=>v?perms[i]:'-').join('')).join(''); html+=`</div><div class="result-box" style="margin-top:14px"><div class="result-big">${oct}</div><p class="result-label">${sym}</p></div>`; $('#out',body).innerHTML=html; body.querySelectorAll('[data-g]').forEach(cb=>cb.onchange=()=>{ state[cb.dataset.g][+cb.dataset.i]=cb.checked; render(); }); }; render(); return; }
    if(type==='dev-pxrem' || type==='dev-rempx'){ body.innerHTML=`<div class="tool-ui"><label class="field"><span>Nilai</span><input id="v" type="number" value="16"></label><label class="field"><span>Base font-size (px)</span><input id="base" type="number" value="16"></label><div class="result-box"><div class="result-big" id="big">-</div><p class="result-label" id="lbl"></p></div></div>`; const run=()=>{ const v=parseFloat($('#v',body).value), base=parseFloat($('#base',body).value)||16; if(type==='dev-pxrem'){ $('#big',body).textContent=(v/base).toFixed(4).replace(/\.?0+$/,'')+'rem'; $('#lbl',body).textContent=`${v}px ÷ ${base}`; } else { $('#big',body).textContent=(v*base).toFixed(4).replace(/\.?0+$/,'')+'px'; $('#lbl',body).textContent=`${v}rem × ${base}`; } }; body.querySelectorAll('input').forEach(i=>i.oninput=run); run(); return; }
    if(type==='dev-jsondiff'){ renderDiff(body); return; }
    if(type==='dev-sqlplay'){ renderSqlPlay(body); return; }
    if(type==='dev-mdpreview'){ body.innerHTML=`<div class="tool-ui"><label class="field"><span>Markdown</span><textarea id="in" style="min-height:160px"># Halo\n\nIni **tebal**, *miring*, dan \`kode\`.\n\n- Item 1\n- Item 2</textarea></label><div class="row-actions"><button class="btn" id="run">Preview</button></div><div class="preview-box" id="out"></div></div>`; const run=()=>{ $('#out',body).innerHTML=mdToHtml($('#in',body).value); }; $('#run',body).onclick=run; run(); return; }
    if(type==='dev-htmlpreview'){ body.innerHTML=`<div class="tool-ui"><label class="field"><span>HTML</span><textarea id="in" style="min-height:160px"><h2>Halo</h2><p>Preview HTML aman.</p></textarea></label><div class="row-actions"><button class="btn" id="run">Preview</button></div><iframe id="out" style="width:100%;min-height:220px;border:1px solid var(--border);border-radius:12px;background:#fff"></iframe><p class="help">Preview dibatasi dalam iframe sandbox.</p></div>`; const run=()=>{ const fr=$('#out',body); fr.srcdoc=$('#in',body).value; }; $('#run',body).onclick=run; run(); return; }

    // generic dev text tool
    body.innerHTML=`<div class="tool-ui"><label class="field"><span>Input</span><textarea id="in" placeholder="Tempel input di sini..."></textarea></label><div class="row-actions"><button class="btn" id="run">Proses</button></div><label class="field"><span>Output</span><textarea id="out" readonly></textarea></label><div class="row-actions"><button class="btn secondary" id="copy">Salin</button></div></div>`;
    $('#run',body).onclick=()=>{
      const s=$('#in',body).value;
      const m={
        'dev-cssmin':x=>x.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\s+/g,' ').replace(/\s*([{}:;,>])\s*/g,'$1').trim(),
        'dev-cssbeauty':x=>x.replace(/\s+/g,' ').replace(/\{/g,' {\n  ').replace(/;/g,';\n  ').replace(/\s*\}\s*/g,'\n}\n').replace(/  \n\}/g,'}'),
        'dev-jsmin':x=>x.replace(/\/\*[\s\S]*?\*\//g,'').replace(/(^|[^:])\/\/.*$/gm,'$1').replace(/\s+/g,' ').trim(),
        'dev-jsbeauty':x=>x.replace(/;/g,';\n').replace(/\{/g,'{\n').replace(/\}/g,'\n}\n'),
        'dev-htmlmin':x=>x.replace(/<!--[\s\S]*?-->/g,'').replace(/\s+/g,' ').replace(/>\s+</g,'><').trim(),
        'dev-sqlfmt':x=>x.replace(/\s+/g,' ').replace(/\b(select|from|where|and|or|order by|group by|limit|join|left join|right join|inner join|insert into|values|update|set|delete from)\b/gi,'\n$1').trim(),
        'dev-stripcomments':x=>x.replace(/\/\*[\s\S]*?\*\//g,'').replace(/(^|[^:])\/\/.*$/gm,'$1').replace(/<!--[\s\S]*?-->/g,'').replace(/#.*$/gm,''),
        'dev-jsonescape':x=>JSON.stringify(x),
        'dev-json2yaml':x=>{ try{ return jsonToYaml(JSON.parse(x)); }catch(e){return 'JSON tidak valid: '+e.message;} },
        'dev-yaml2json':x=>{ try{ return JSON.stringify(simpleYamlParse(x),null,2);}catch(e){return 'YAML sederhana tidak valid: '+e.message;} },
        'dev-xml2json':x=>{ try{ const doc=new DOMParser().parseFromString(x,'text/xml'); const err=doc.querySelector('parsererror'); if(err) throw new Error('XML tidak valid'); return JSON.stringify(xmlToObj(doc.documentElement),null,2);}catch(e){return 'Error: '+e.message;} },
        'dev-json2xml':x=>{ try{ return objToXml(JSON.parse(x),'root'); }catch(e){return 'Error: '+e.message;} },
      };
      const fn=m[type];
      $('#out',body).value = fn ? fn(s) : s;
    };
    $('#copy',body).onclick=()=>copyText($('#out',body).value);
  }

  function mdToHtml(md){
    let h=esc(md);
    h=h.replace(/^### (.*)$/gm,'<h3>$1</h3>').replace(/^## (.*)$/gm,'<h2>$1</h2>').replace(/^# (.*)$/gm,'<h1>$1</h1>');
    h=h.replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>').replace(/\*(.*?)\*/g,'<em>$1</em>').replace(/`([^`]+)`/g,'<code>$1</code>');
    h=h.replace(/^\- (.*)$/gm,'<li>$1</li>');
    h=h.replace(/(<li>.*<\/li>)/gs,'<ul>$1</ul>').replace(/<\/ul>\s*<ul>/g,'');
    h=h.split(/\n\n+/).map(b=>/^<h|^<ul|^<li/.test(b)?b:`<p>${b.replace(/\n/g,'<br>')}</p>`).join('\n');
    return h;
  }
  function jsonToYaml(obj, indent=0){
    const sp='  '.repeat(indent);
    if(Array.isArray(obj)) return obj.map(v=>`${sp}- ${typeof v==='object'&&v!==null?'\n'+jsonToYaml(v,indent+1):JSON.stringify(v)}`).join('\n');
    if(obj && typeof obj==='object') return Object.entries(obj).map(([k,v])=>`${sp}${k}: ${typeof v==='object'&&v!==null?'\n'+jsonToYaml(v,indent+1):JSON.stringify(v)}`).join('\n');
    return sp+String(obj);
  }
  function simpleYamlParse(s){
    // very small YAML subset parser (key: value and lists)
    const lines=s.replace(/\t/g,'  ').split(/\r?\n/); let i=0;
    function parseBlock(indent){
      let obj=null, arr=null;
      while(i<lines.length){
        const line=lines[i]; if(!line.trim() || line.trim().startsWith('#')){i++; continue;}
        const m=line.match(/^(\s*)(.*)$/); const ind=m[1].length; const content=m[2];
        if(ind<indent) break;
        if(content.startsWith('- ')){
          if(!arr) arr=[]; i++; const val=content.slice(2); arr.push(parseValue(val));
        } else {
          const km=content.match(/^([^:]+):\s*(.*)$/);
          if(km){ if(!obj) obj={}; i++; const k=km[1].trim(); const v=km[2]; if(v===''){ const next=parseBlock(ind+2); obj[k]=next; } else { obj[k]=parseValue(v); } }
          else { i++; }
        }
      }
      return arr||obj||{};
    }
    function parseValue(v){ v=v.trim(); if(v==='null') return null; if(v==='true') return true; if(v==='false') return false; if(/^".*"$/.test(v)||/^'.*'$/.test(v)) return v.slice(1,-1); if(!isNaN(Number(v))&&v!=='') return Number(v); return v; }
    return parseBlock(0);
  }
  function xmlToObj(node){
    if(node.nodeType===3) return node.nodeValue.trim();
    const obj={};
    if(node.attributes && node.attributes.length){ obj['@attributes']={}; for(const a of node.attributes) obj['@attributes'][a.name]=a.value; }
    const children=[...node.childNodes].filter(n=>n.nodeType===1 || (n.nodeType===3 && n.nodeValue.trim()));
    if(!children.length) return obj['@attributes']?obj:'';
    if(children.length===1 && children[0].nodeType===3) { const t=children[0].nodeValue.trim(); return obj['@attributes']?{...obj,'#text':t}:t; }
    for(const ch of children){ if(ch.nodeType===3) continue; const k=ch.nodeName; const v=xmlToObj(ch); if(obj[k]===undefined) obj[k]=v; else if(Array.isArray(obj[k])) obj[k].push(v); else obj[k]=[obj[k],v]; }
    return obj;
  }
  function objToXml(obj, name='item'){
    if(obj===null||obj===undefined) return `<${name}/>`;
    if(typeof obj!=='object') return `<${name}>${esc(String(obj))}</${name}>`;
    if(Array.isArray(obj)) return obj.map(v=>objToXml(v,name)).join('\n');
    const inner=Object.entries(obj).map(([k,v])=>objToXml(v,k)).join('\n'); return `<${name}>\n${inner}\n</${name}>`;
  }

  function renderSqlPlay(body){
    body.innerHTML=`<div class="tool-ui"><p class="help">SQL playground ringan. Jika SQLite WASM tidak tersedia, gunakan mode demo JS.</p><label class="field"><span>SQL</span><textarea id="sql" style="min-height:120px">CREATE TABLE demo(id INTEGER, nama TEXT);\nINSERT INTO demo VALUES (1,'Andi');\nINSERT INTO demo VALUES (2,'Budi');\nSELECT * FROM demo;</textarea></label><div class="row-actions"><button class="btn" id="run">Jalankan</button></div><div class="out mono" id="out"></div></div>`;
    $('#run',body).onclick=()=>{
      // tiny demo interpreter for basic SELECT on in-memory tables
      try {
        const sqls=$('#sql',body).value.split(';').map(s=>s.trim()).filter(Boolean);
        const db={}; let out='';
        for(const q of sqls){
          const mCreate=q.match(/^create\s+table\s+(\w+)\s*\((.+)\)$/i);
          const mInsert=q.match(/^insert\s+into\s+(\w+)\s+values\s*\((.+)\)$/i);
          const mSelect=q.match(/^select\s+(.+)\s+from\s+(\w+)(?:\s+where\s+(.+))?$/i);
          if(mCreate){ const cols=mCreate[2].split(',').map(x=>x.trim().split(/\s+/)[0]); db[mCreate[1]]={cols, rows:[]}; out+=`Tabel ${mCreate[1]} dibuat.\n`; }
          else if(mInsert){ const t=db[mInsert[1]]; if(!t) throw new Error('Tabel tidak ada: '+mInsert[1]); const vals=parseCsvLine(mInsert[2]); const row={}; t.cols.forEach((c,i)=>row[c]=vals[i]); t.rows.push(row); out+=`1 baris ditambah ke ${mInsert[1]}.\n`; }
          else if(mSelect){ const t=db[mSelect[2]]; if(!t) throw new Error('Tabel tidak ada: '+mSelect[2]); let rows=t.rows; if(mSelect[3]){ const wm=mSelect[3].match(/(\w+)\s*=\s*(.+)/); if(wm){ const k=wm[1]; const v=parseValueSql(wm[2]); rows=rows.filter(r=>String(r[k])==String(v)); } } const cols=mSelect[1].trim()==='*'?t.cols:mSelect[1].split(',').map(s=>s.trim()); out+=JSON.stringify(rows.map(r=>{const o={}; cols.forEach(c=>o[c]=r[c]); return o;}),null,2)+'\n'; }
          else out+=`(di-skip) ${q}\n`;
        }
        $('#out',body).textContent=out||'(tidak ada output)';
      } catch(e){ $('#out',body).textContent='Error: '+e.message; }
    };
  }
  function parseCsvLine(s){ const out=[]; let cur=''; let q=false; for(let i=0;i<s.length;i++){ const c=s[i]; if(q){ if(c=="'" && s[i+1]=="'"){cur+="'";i++;} else if(c=="'") q=false; else cur+=c; } else { if(c=="'") q=true; else if(c===','){ out.push(cur.trim()); cur=''; } else cur+=c; } } out.push(cur.trim()); return out.map(parseValueSql); }
  function parseValueSql(v){ v=String(v).trim(); if(/^'.*'$/.test(v)) return v.slice(1,-1); if(!isNaN(Number(v))) return Number(v); if(v.toLowerCase()==='null') return null; return v; }
  // ---------- IMAGE TOOLS ----------
  function renderImageTool(t, body) {
    const type=t.type;
    if(type==='img-qrscan'){ renderQrScan(body); return; }
    if(type==='img-qrgen'){ renderQr(body); return; }
    if(type==='pdf-text2pdf'){ renderTextToPdf(body); return; }
    if(type==='file-size' || type==='file-hash' || type==='file-b64' || type==='file-fromb64' || type==='file-type'){ renderFileTool(type,body); return; }

    body.innerHTML=`<div class="tool-ui">
      <label class="field"><span>Pilih gambar</span><input id="file" type="file" accept="image/*"></label>
      <div class="canvas-wrap"><canvas id="cv" width="800" height="500"></canvas></div>
      <div class="row" id="controls"></div>
      <div class="row-actions">
        <button class="btn" id="apply">Terapkan</button>
        <button class="btn secondary" id="dl">Download</button>
      </div>
      <div class="status" id="st"></div>
    </div>`;
    const cv=$('#cv',body), ctx=cv.getContext('2d');
    let img=null, original=null;
    const controls=$('#controls',body);
    const addRange=(id,label,min,max,val,step=1)=>{ controls.insertAdjacentHTML('beforeend',`<label class="field"><span>${label}</span><input id="${id}" type="range" min="${min}" max="${max}" value="${val}" step="${step}"></label>`); };
    const addNum=(id,label,val)=>{ controls.insertAdjacentHTML('beforeend',`<label class="field"><span>${label}</span><input id="${id}" type="number" value="${val}"></label>`); };
    const addText=(id,label,val='')=>{ controls.insertAdjacentHTML('beforeend',`<label class="field"><span>${label}</span><input id="${id}" type="text" value="${esc(val)}"></label>`); };
    const addColor=(id,label,val='#ffffff')=>{ controls.insertAdjacentHTML('beforeend',`<label class="field"><span>${label}</span><input id="${id}" type="color" value="${val}"></label>`); };

    const setup = {
      'img-resize': ()=>{ addNum('w','Lebar (px)',800); addNum('h','Tinggi (px)',500); },
      'img-rotate': ()=>{ controls.innerHTML=`<div class="chip-row"><button class="chip" data-deg="90">90°</button><button class="chip" data-deg="180">180°</button><button class="chip" data-deg="270">270°</button></div>`; },
      'img-flip': ()=>{ controls.innerHTML=`<div class="chip-row"><button class="chip" data-flip="h">Flip Horizontal</button><button class="chip" data-flip="v">Flip Vertikal</button></div>`; },
      'img-bright': ()=>addRange('v','Kecerahan',0,200,120),
      'img-contrast': ()=>addRange('v','Kontras',0,200,130),
      'img-blur': ()=>addRange('v','Blur (px)',0,20,2),
      'img-saturate': ()=>addRange('v','Saturasi',0,300,150),
      'img-hue': ()=>addRange('v','Hue (derajat)',0,360,45),
      'img-pixelate': ()=>addRange('v','Ukuran piksel',2,60,10),
      'img-watermark': ()=>{ addText('txt','Teks watermark','@namakamu'); addColor('col','Warna','#ffffff'); addRange('size','Ukuran',12,72,28); },
      'img-meme': ()=>{ addText('top','Teks atas','TEKS ATAS'); addText('bottom','Teks bawah','TEKS BAWAH'); },
      'img-compress': ()=>{ addRange('q','Kualitas',10,100,70); },
      'img-border': ()=>{ addRange('w','Tebal border',1,80,20); addColor('col','Warna','#ffffff'); },
      'img-round': ()=>addRange('r','Radius',0,200,40),
      'img-crop': ()=>{ addNum('x','X',0); addNum('y','Y',0); addNum('w','Lebar',400); addNum('h','Tinggi',400); },
    };
    (setup[type]||(()=>{}))();

    $('#file',body).onchange=async e=>{
      const f=e.target.files?.[0]; if(!f) return;
      img = await loadImage(await readFileAsDataURL(f));
      original = {w:img.width,h:img.height};
      cv.width=img.width; cv.height=img.height; ctx.clearRect(0,0,cv.width,cv.height); ctx.drawImage(img,0,0);
      if(type==='img-resize'){ $('#w',body).value=img.width; $('#h',body).value=img.height; }
      if(type==='img-crop'){ $('#w',body).value=Math.min(img.width,400); $('#h',body).value=Math.min(img.height,400); }
      $('#st',body).textContent=`Dimensi: ${img.width} x ${img.height}`;
      if(['img-gray','img-sepia','img-invert','img-sharpen','img-threshold','img-posterize'].includes(type)) apply();
    };

    function apply(){
      if(!img){ $('#st',body).textContent='Pilih gambar dulu.'; return; }
      let w=img.width,h=img.height;
      const filterMap={ 'img-gray':'grayscale(100%)','img-sepia':'sepia(100%)','img-invert':'invert(100%)','img-bright':`brightness(${($('#v',body)?.value||120)}%)`,'img-contrast':`contrast(${($('#v',body)?.value||130)}%)`,'img-blur':`blur(${($('#v',body)?.value||2)}px)`,'img-saturate':`saturate(${($('#v',body)?.value||150)}%)`,'img-hue':`hue-rotate(${($('#v',body)?.value||45)}deg)`,'img-threshold':'grayscale(100%) contrast(300%)','img-posterize':'contrast(180%) saturate(140%)' };
      if(type==='img-resize'){ w=Math.max(1,parseInt($('#w',body).value)||img.width); h=Math.max(1,parseInt($('#h',body).value)||img.height); }
      if(type==='img-crop'){ const x=+$('#x',body).value||0,y=+$('#y',body).value||0,cw=Math.max(1,+$('#w',body).value||img.width),ch=Math.max(1,+$('#h',body).value||img.height); cv.width=cw; cv.height=ch; ctx.clearRect(0,0,cw,ch); ctx.drawImage(img,x,y,cw,ch,0,0,cw,ch); $('#st',body).textContent=`Crop: ${cw}x${ch}`; return; }
      if(type==='img-rotate'){ const deg=window._rot||90; const rad=deg*Math.PI/180; const swap=deg%180!==0; cv.width=swap?h:w; cv.height=swap?w:h; ctx.save(); ctx.translate(cv.width/2,cv.height/2); ctx.rotate(rad); ctx.drawImage(img,-w/2,-h/2); ctx.restore(); $('#st',body).textContent=`Rotasi ${deg}°`; return; }
      if(type==='img-flip'){ const mode=window._flip||'h'; cv.width=w; cv.height=h; ctx.save(); ctx.translate(mode==='h'?w:0, mode==='v'?h:0); ctx.scale(mode==='h'?-1:1, mode==='v'?-1:1); ctx.drawImage(img,0,0); ctx.restore(); return; }
      cv.width=w; cv.height=h; ctx.save(); ctx.clearRect(0,0,w,h);
      ctx.filter = filterMap[type] || 'none';
      if(type==='img-pixelate'){
        const size=Math.max(2,parseInt($('#v',body).value)||10); const sw=Math.max(1,Math.floor(w/size)), sh=Math.max(1,Math.floor(h/size));
        const tmp=document.createElement('canvas'); tmp.width=sw; tmp.height=sh; const t=tmp.getContext('2d'); t.drawImage(img,0,0,sw,sh);
        ctx.imageSmoothingEnabled=false; ctx.drawImage(tmp,0,0,sw,sh,0,0,w,h); ctx.imageSmoothingEnabled=true;
      } else {
        ctx.drawImage(img,0,0,w,h);
      }
      ctx.restore();
      if(type==='img-watermark'){
        const txt=$('#txt',body).value||''; const size=parseInt($('#size',body).value)||28; ctx.save(); ctx.globalAlpha=0.55; ctx.fillStyle=$('#col',body).value||'#fff'; ctx.font=`bold ${size}px sans-serif`; ctx.textAlign='right'; ctx.fillText(txt, w-16, h-16); ctx.restore();
      }
      if(type==='img-meme'){
        const top=($('#top',body).value||'').toUpperCase(); const bottom=($('#bottom',body).value||'').toUpperCase();
        ctx.save(); ctx.fillStyle='#fff'; ctx.strokeStyle='#000'; ctx.lineWidth=Math.max(2,w/180); ctx.textAlign='center'; ctx.font=`900 ${Math.max(24,w/10)}px Impact, Arial Black, sans-serif`; ctx.textBaseline='top'; ctx.strokeText(top,w/2,10); ctx.fillText(top,w/2,10); ctx.textBaseline='bottom'; ctx.strokeText(bottom,w/2,h-10); ctx.fillText(bottom,w/2,h-10); ctx.restore();
      }
      if(type==='img-border'){
        const bw=parseInt($('#w',body).value)||20; ctx.save(); ctx.strokeStyle=$('#col',body).value||'#fff'; ctx.lineWidth=bw*2; ctx.strokeRect(0,0,w,h); ctx.restore();
      }
      if(type==='img-round'){
        const r=parseInt($('#r',body).value)||40; const tmp=document.createElement('canvas'); tmp.width=w; tmp.height=h; const t=tmp.getContext('2d'); t.drawImage(cv,0,0); ctx.save(); ctx.clearRect(0,0,w,h); roundRect(ctx,0,0,w,h,r); ctx.clip(); ctx.drawImage(tmp,0,0); ctx.restore();
      }
      $('#st',body).textContent=`Selesai. ${cv.width} x ${cv.height}`;
    }

    body.addEventListener('click', e=>{
      const deg=e.target.closest('[data-deg]'); if(deg){ window._rot=parseInt(deg.dataset.deg); apply(); }
      const flip=e.target.closest('[data-flip]'); if(flip){ window._flip=flip.dataset.flip; apply(); }
    });

    $('#apply',body).onclick=apply;
    $('#dl',body).onclick=()=>{
      if(!cv.width) return;
      let mime='image/png', name='hasil.png';
      if(type==='img-jpg'){ mime='image/jpeg'; name='hasil.jpg'; }
      if(type==='img-webp'){ mime='image/webp'; name='hasil.webp'; }
      if(type==='img-compress'){ mime='image/jpeg'; name='compressed.jpg'; const q=(parseInt($('#q',body)?.value)||70)/100; const a=document.createElement('a'); a.download=name; a.href=cv.toDataURL(mime,q); a.click(); return; }
      const a=document.createElement('a'); a.download=name; a.href=cv.toDataURL(mime,0.92); a.click();
    };

    // draw placeholder
    ctx.fillStyle='#f0f5f4'; ctx.fillRect(0,0,cv.width,cv.height); ctx.fillStyle='#8aa'; ctx.font='20px sans-serif'; ctx.textAlign='center'; ctx.fillText('Pilih gambar untuk mulai', cv.width/2, cv.height/2);
  }
  function roundRect(ctx,x,y,w,h,r){ r=Math.min(r,w/2,h/2); ctx.beginPath(); ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); }

  function renderQrScan(body){
    body.innerHTML=`<div class="tool-ui"><p class="help">Scan QR dari gambar. Untuk kamera, browser perlu izin.</p><label class="field"><span>Upload gambar QR</span><input id="file" type="file" accept="image/*"></label><div class="row-actions"><button class="btn secondary" id="cam">Buka Kamera</button></div><video id="vid" playsinline style="width:100%;border-radius:12px;display:none;background:#000"></video><canvas id="cv" style="display:none"></canvas><div class="out" id="out">Hasil scan muncul di sini.</div></div>`;
    $('#file',body).onchange=async e=>{ const f=e.target.files?.[0]; if(!f) return; $('#out',body).textContent='Membaca gambar... (fitur scan lokal sederhana; jika gagal, coba gambar QR yang jelas)'; try{ if('BarcodeDetector' in window){ const det=new BarcodeDetector({formats:['qr_code']}); const bmp=await createImageBitmap(f); const codes=await det.detect(bmp); $('#out',body).textContent=codes.length?codes.map(c=>c.rawValue).join('\n'):'QR tidak terdeteksi.'; } else { $('#out',body).textContent='Browser ini belum mendukung BarcodeDetector. Coba Chrome Android terbaru.'; } }catch(err){ $('#out',body).textContent='Error: '+err.message; } };
    $('#cam',body).onclick=async()=>{ try{ if(!('BarcodeDetector' in window)) { $('#out',body).textContent='BarcodeDetector tidak didukung browser ini.'; return; } const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}}); const vid=$('#vid',body); vid.style.display='block'; vid.srcObject=stream; await vid.play(); const det=new BarcodeDetector({formats:['qr_code']}); const cv=$('#cv',body); const ctx=cv.getContext('2d'); const tick=async()=>{ if(vid.readyState>=2){ cv.width=vid.videoWidth; cv.height=vid.videoHeight; ctx.drawImage(vid,0,0); const codes=await det.detect(cv).catch(()=>[]); if(codes.length){ $('#out',body).textContent=codes.map(c=>c.rawValue).join('\n'); stream.getTracks().forEach(t=>t.stop()); vid.style.display='none'; return; } } requestAnimationFrame(tick); }; tick(); }catch(err){ $('#out',body).textContent='Kamera error: '+err.message; } };
  }

  function renderTextToPdf(body){
    body.innerHTML=`<div class="tool-ui"><label class="field"><span>Judul</span><input id="title" value="Dokumen"></label><label class="field"><span>Isi</span><textarea id="txt" style="min-height:220px" placeholder="Tulis teks..."></textarea></label><div class="row-actions"><button class="btn" id="make">Buat PDF</button></div><p class="help">PDF sederhana dibuat lokal di browser.</p></div>`;
    $('#make',body).onclick=()=>{
      const title=$('#title',body).value||'Dokumen'; const text=$('#txt',body).value||'';
      const lines = wrapText(text, 90);
      const objects=[]; const add=obj=>{objects.push(obj); return objects.length;};
      const content = ['BT','/F1 12 Tf','50 790 Td',`(${pdfEsc(title)}) Tj`,'0 -24 Td','/F1 10 Tf'];
      let y=766;
      for(const line of lines){ content.push(`(${pdfEsc(line)}) Tj`); content.push('0 -14 Td'); y-=14; if(y<50) break; }
      content.push('ET');
      const stream = content.join('\n');
      const fontObj = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
      const contentObj = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
      const pageObj = add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontObj} 0 R >> >> /Contents ${contentObj} 0 R >>`);
      // fix parent ref
      objects[pageObj-1]=`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontObj} 0 R >> >> /Contents ${contentObj} 0 R >>`;
      objects.splice(1,0,'<< /Type /Pages /Kids [4 0 R] /Count 1 >>'); // insert pages as obj2
      // rebuild properly
      const objs=[]; objs[1]='<< /Type /Catalog /Pages 2 0 R >>'; objs[2]='<< /Type /Pages /Kids [3 0 R] /Count 1 >>'; objs[3]=`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>`; objs[4]='<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'; objs[5]=`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
      let pdf='%PDF-1.4\n'; const xref=[0]; for(let i=1;i<=5;i++){ xref[i]=pdf.length; pdf+=`${i} 0 obj\n${objs[i]}\nendobj\n`; }
      const xrefPos=pdf.length; pdf+=`xref\n0 6\n0000000000 65535 f \n`; for(let i=1;i<=5;i++) pdf+=String(xref[i]).padStart(10,'0')+' 00000 n \n';
      pdf+=`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
      downloadBlob(new Blob([pdf],{type:'application/pdf'}), (title||'dokumen')+'.pdf');
    };
  }
  function wrapText(text, max){ const out=[]; text.replace(/\r/g,'').split('\n').forEach(line=>{ if(!line){out.push('');return;} while(line.length>max){ let cut=line.lastIndexOf(' ',max); if(cut<20) cut=max; out.push(line.slice(0,cut)); line=line.slice(cut).trimStart(); } out.push(line); }); return out; }
  function pdfEsc(s){ return String(s).replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)').replace(/[^\x20-\x7E]/g,'?'); }

  function renderFileTool(type, body){
    if(type==='file-size'){
      body.innerHTML=`<div class="tool-ui"><label class="field"><span>Pilih file</span><input id="file" type="file"></label><div class="out" id="out"></div></div>`;
      $('#file',body).onchange=e=>{ const f=e.target.files?.[0]; if(!f) return; const kb=f.size/1024, mb=kb/1024; $('#out',body).textContent=`Nama: ${f.name}\nUkuran: ${f.size.toLocaleString('id-ID')} bytes\nKB: ${kb.toFixed(2)}\nMB: ${mb.toFixed(4)}\nTipe: ${f.type||'-'}\nTerakhir diubah: ${new Date(f.lastModified).toLocaleString('id-ID')}`; };
      return;
    }
    if(type==='file-hash'){
      body.innerHTML=`<div class="tool-ui"><label class="field"><span>Pilih file</span><input id="file" type="file"></label><div class="row-actions"><button class="btn" id="run">Hitung SHA-256</button></div><div class="out mono" id="out"></div></div>`;
      $('#run',body).onclick=async()=>{ const f=$('#file',body).files?.[0]; if(!f){$('#out',body).textContent='Pilih file dulu.';return;} const buf=await readFileAsArrayBuffer(f); const hash=await crypto.subtle.digest('SHA-256',buf); $('#out',body).textContent=[...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,'0')).join(''); };
      return;
    }
    if(type==='file-b64'){
      body.innerHTML=`<div class="tool-ui"><label class="field"><span>Pilih file</span><input id="file" type="file"></label><div class="row-actions"><button class="btn" id="run">Konversi</button></div><label class="field"><span>Base64 / Data URL</span><textarea id="out" style="min-height:160px"></textarea></label><div class="row-actions"><button class="btn secondary" id="copy">Salin</button></div></div>`;
      $('#run',body).onclick=async()=>{ const f=$('#file',body).files?.[0]; if(!f) return; $('#out',body).value=await readFileAsDataURL(f); };
      $('#copy',body).onclick=()=>copyText($('#out',body).value); return;
    }
    if(type==='file-fromb64'){
      body.innerHTML=`<div class="tool-ui"><label class="field"><span>Data URL / Base64</span><textarea id="in" style="min-height:140px" placeholder="data:image/png;base64,..."></textarea></label><label class="field"><span>Nama file</span><input id="name" value="download.bin"></label><div class="row-actions"><button class="btn" id="run">Download</button></div></div>`;
      $('#run',body).onclick=()=>{ const s=$('#in',body).value.trim(); if(!s) return; const a=document.createElement('a'); a.href=s.startsWith('data:')?s:'data:application/octet-stream;base64,'+s; a.download=$('#name',body).value||'download.bin'; a.click(); }; return;
    }
    if(type==='file-type'){
      body.innerHTML=`<div class="tool-ui"><label class="field"><span>Pilih file</span><input id="file" type="file"></label><div class="out" id="out"></div></div>`;
      $('#file',body).onchange=async e=>{ const f=e.target.files?.[0]; if(!f) return; const buf=new Uint8Array(await readFileAsArrayBuffer(f.slice(0,16))); const hex=[...buf].map(b=>b.toString(16).padStart(2,'0')).join(' '); let guess='Tidak dikenal'; const sig=hex; if(sig.startsWith('89 50 4e 47')) guess='PNG image'; else if(sig.startsWith('ff d8 ff')) guess='JPEG image'; else if(sig.startsWith('25 50 44 46')) guess='PDF'; else if(sig.startsWith('50 4b 03 04')) guess='ZIP / DOCX / APK / JAR (container ZIP)'; else if(sig.startsWith('1f 8b')) guess='GZIP'; else if(sig.startsWith('52 49 46 46')) guess='RIFF (WAV/WEBP/AVI)'; $('#out',body).textContent=`Nama: ${f.name}\nMIME browser: ${f.type||'-'}\nSignature: ${hex}\nPerkiraan: ${guess}`; };
      return;
    }
  }
  // ---------- FUN TOOLS ----------
  function renderFun(t, body) {
    const type=t.type;
    const pick=a=>a[Math.floor(Math.random()*a.length)];
    if(type==='fun-fakechat'){ renderFakeChat(body); return; }
    if(type==='fun-fakenotif' || type==='fun-fakecall' || type==='fun-fakebattery' || type==='fun-fakeupdate' || type==='fun-fakedl' || type==='fun-fakescan' || type==='fun-bsod' || type==='fun-crack'){
      renderPrankScreen(type, body); return;
    }
    if(type==='fun-lovemeter' || type==='fun-jodoh'){ body.innerHTML=`<div class="tool-ui"><div class="row"><label class="field"><span>Nama 1</span><input id="a" placeholder="Kamu"></label><label class="field"><span>Nama 2</span><input id="b" placeholder="Dia"></label></div><div class="row-actions"><button class="btn" id="run">Cek</button></div><div class="result-box" style="text-align:center"><div class="result-big" id="pct">0%</div><p class="result-label" id="msg">Masukkan dua nama</p></div></div>`; $('#run',body).onclick=()=>{ const a=$('#a',body).value.trim(), b=$('#b',body).value.trim(); if(!a||!b){$('#msg',body).textContent='Isi dua nama dulu';return;} let hash=0; const s=(a+'|'+b).toLowerCase(); for(let i=0;i<s.length;i++) hash=(hash*31+s.charCodeAt(i))>>>0; const pct=50 + (hash%51); $('#pct',body).textContent=pct+'%'; $('#msg',body).textContent=pct>85?'Cocok banget! 🔥':pct>70?'Lumayan cocok 😄':pct>55?'Bisa diusahakan 🙂':'Temenan dulu ya 😅'; }; return; }
    if(type==='fun-mentalage'){ body.innerHTML=`<div class="tool-ui"><label class="field"><span>Nama</span><input id="name" placeholder="Nama kamu"></label><div class="row-actions"><button class="btn" id="run">Cek Umur Mental</button></div><div class="result-box" style="text-align:center"><div class="result-big" id="out">-</div><p class="result-label" id="msg"></p></div></div>`; $('#run',body).onclick=()=>{ const n=$('#name',body).value||'Kamu'; let h=0; for(const c of n) h+=c.charCodeAt(0); const age=12+(h%43); $('#out',body).textContent=age+' tahun'; $('#msg',body).textContent=age<20?'Jiwa muda banget!':age<35?'Dewasa tapi santai.':'Bijak dan berpengalaman.'; }; return; }
    if(type==='fun-khodam'){ body.innerHTML=`<div class="tool-ui"><label class="field"><span>Nama</span><input id="name" placeholder="Tulis nama..."></label><div class="row-actions"><button class="btn" id="run">Cek Khodam</button></div><div class="result-box" style="text-align:center"><div class="result-big" id="out">-</div><p class="result-label">Cuma buat seru-seruan 😄</p></div></div>`; const list=['Macan Pemalas','Kucing Oren','Tutup Tupperware','Kipas Angin','Sendal Jepit Sakti','Ayam Geprek','Capybara Santuy','Naga Indomie','Burung Iklan','Sempak Terbang','Tuyul Gabut','Kadal Overthinking']; $('#run',body).onclick=()=>{ const n=$('#name',body).value||'Kamu'; let h=0; for(const c of n) h+=c.charCodeAt(0); $('#out',body).textContent=pickBySeed(list,h); }; return; }
    if(type==='fun-guessnum'){ renderGuessNumber(body); return; }
    if(type==='fun-rps'){ renderRps(body); return; }
    if(type==='fun-tictactoe'){ renderTicTacToe(body); return; }
    if(type==='fun-cps'){ renderCps(body); return; }
    if(type==='fun-reaction'){ renderReaction(body); return; }
    if(type==='fun-typing'){ renderTypingTest(body); return; }
    if(type==='fun-dice' || type==='fun-dnd'){ body.innerHTML=`<div class="tool-ui"><div class="chip-row"><button class="chip" data-d="4">d4</button><button class="chip" data-d="6">d6</button><button class="chip" data-d="8">d8</button><button class="chip" data-d="12">d12</button><button class="chip" data-d="20">d20</button></div><div class="result-box" style="text-align:center"><div class="result-big" id="out">🎲</div><p class="result-label" id="lbl">Pilih dadu</p></div></div>`; body.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{ const d=+b.dataset.d; const v=1+Math.floor(Math.random()*d); $('#out',body).textContent=v; $('#lbl',body).textContent=`d${d}`; }); return; }
    if(type==='fun-coin'){ simpleOut(body,'Lempar Koin', ()=>Math.random()<0.5?'Kepala':'Ekor'); return; }
    if(type==='fun-wheel' || type==='gen-wheel'){ renderWheel(body); return; }
    if(type==='fun-matrix'){ renderMatrix(body); return; }
    if(type==='fun-confetti'){ body.innerHTML=`<div class="tool-ui"><div class="canvas-wrap"><canvas id="cv" width="800" height="400" style="width:100%"></canvas></div><div class="row-actions"><button class="btn" id="boom">Ledakkan Confetti</button></div></div>`; const cv=$('#cv',body),ctx=cv.getContext('2d'); let parts=[]; const boom=()=>{ for(let i=0;i<120;i++) parts.push({x:cv.width/2,y:cv.height/2,vx:(Math.random()-.5)*8,vy:(Math.random()-0.8)*8,s:4+Math.random()*6,c:`hsl(${Math.random()*360},90%,60%)`,a:1}); }; const loop=()=>{ ctx.clearRect(0,0,cv.width,cv.height); parts.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=0.15;p.a-=0.008; ctx.globalAlpha=Math.max(0,p.a); ctx.fillStyle=p.c; ctx.fillRect(p.x,p.y,p.s,p.s);}); parts=parts.filter(p=>p.a>0&&p.y<cv.height+20); ctx.globalAlpha=1; requestAnimationFrame(loop); }; $('#boom',body).onclick=boom; loop(); return; }
    if(type==='fun-soundboard' || type==='fun-airhorn' || type==='fun-beep'){ renderSoundboard(body); return; }

    // generic fun generator
    const pools = {
      'fun-japanname':['Haruto','Yuki','Sakura','Ren','Aoi','Kaito','Hina','Sora','Mio','Riku'],
      'fun-koreanname':['Minjun','Seojun','Jiwoo','Jisoo','Hana','Yuna','Doyun','Soojin'],
      'fun-jawaname':['Bagas','Wulan','Jatmiko','Sekar','Budi','Sri','Agus','Ratri'],
      'fun-hero':['Thunder Kid','Shadow Nova','Iron Leaf','Solar Fox','Aqua Wing'],
      'fun-villain':['Dr. Kabut','Lord Error','Nyonya Lag','Kapten Delay','Duke Bug'],
      'fun-excuse':['HP saya lowbat.','Saya ketiduran habis niat tidur 5 menit.','Tadi macet di pikiran.','Kucing saya minta ditemani.'],
      'fun-compliment':['Kamu keren banget hari ini.','Cara kamu mikir enak diikutin.','Kamu bikin hal sulit terasa ringan.'],
      'fun-fortune':['Kesempatan bagus datang dari hal kecil.','Hari ini cocok untuk mulai.','Sabar kamu akan berbuah.'],
      'fun-motivation':['Mulai dulu.','Selesai lebih penting dari sempurna.','Satu langkah tetap maju.'],
    };
    const pool = pools[type];
    if(pool){ simpleOut(body,'Acak', ()=>pick(pool)); return; }

    simpleOut(body,'Acak', ()=> `${t.name}: ${pick(['Keren','Mantap','Lucu','Epic','Santuy','Wah','Gokil'])} #${Math.floor(Math.random()*999)}`);
  }

  function pickBySeed(arr, seed){ return arr[seed % arr.length]; }

  function renderFakeChat(body){
    body.innerHTML=`<div class="tool-ui"><div class="row"><label class="field"><span>Nama kontak</span><input id="name" value="Teman"></label><label class="field"><span>Jam</span><input id="time" value="19:30"></label></div><label class="field"><span>Pesan masuk</span><input id="msg" value="Halo, lagi apa?"></label><label class="field"><span>Balasan kamu</span><input id="reply" value="Lagi coba tools nih 😄"></label><div class="row-actions"><button class="btn" id="render">Buat</button></div><div class="canvas-wrap"><canvas id="cv" width="720" height="1280" style="max-width:320px"></canvas></div><div class="row-actions"><button class="btn secondary" id="dl">Download</button></div></div>`;
    const cv=$('#cv',body), ctx=cv.getContext('2d');
    const draw=()=>{
      const name=$('#name',body).value, time=$('#time',body).value, msg=$('#msg',body).value, reply=$('#reply',body).value;
      ctx.fillStyle='#ece5dd'; ctx.fillRect(0,0,cv.width,cv.height);
      ctx.fillStyle='#075e54'; ctx.fillRect(0,0,cv.width,120);
      ctx.fillStyle='#fff'; ctx.font='bold 34px sans-serif'; ctx.fillText(name, 100, 72);
      ctx.font='22px sans-serif'; ctx.fillText('online',100,100);
      const bubble=(x,y,w,h,color)=>{ ctx.fillStyle=color; roundRect(ctx,x,y,w,h,18); ctx.fill(); };
      ctx.font='28px sans-serif';
      const m1w=Math.min(520, ctx.measureText(msg).width+60); bubble(40,200,m1w,80,'#fff'); ctx.fillStyle='#111'; ctx.fillText(msg,70,250); ctx.fillStyle='#777'; ctx.font='20px sans-serif'; ctx.fillText(time, 40+m1w-70,270);
      ctx.font='28px sans-serif'; const m2w=Math.min(520, ctx.measureText(reply).width+60); bubble(cv.width-m2w-40,320,m2w,80,'#dcf8c6'); ctx.fillStyle='#111'; ctx.fillText(reply,cv.width-m2w-10,370);
      ctx.fillStyle='#bbb'; ctx.font='18px sans-serif'; ctx.textAlign='center'; ctx.fillText('Buat seru-seruan — bukan chat asli', cv.width/2, cv.height-30); ctx.textAlign='start';
    };
    $('#render',body).onclick=draw; $('#dl',body).onclick=()=>{ const a=document.createElement('a'); a.download='fake-chat.png'; a.href=cv.toDataURL('image/png'); a.click(); }; draw();
  }

  function renderPrankScreen(type, body){
    body.innerHTML=`<div class="tool-ui"><p class="help">Mode seru-seruan/prank visual. Gunakan dengan bijak, jangan untuk menipu orang.</p><div class="row-actions"><button class="btn" id="show">Tampilkan Layar</button><button class="btn secondary" id="stop">Stop</button></div><div class="preview-box" id="screen" style="min-height:260px;display:flex;align-items:center;justify-content:center;text-align:center;font-weight:800;font-size:1.4rem"></div></div>`;
    const screen=$('#screen',body); let timer=null;
    const stop=()=>{ clearInterval(timer); timer=null; if(document.fullscreenElement) document.exitFullscreen?.().catch(()=>{}); };
    const show=()=>{
      if(type==='fun-fakeupdate'){ let p=0; screen.style.background='#0a4fa3'; screen.style.color='#fff'; timer=setInterval(()=>{ p=Math.min(99,p+Math.floor(Math.random()*4)); screen.innerHTML=`<div><div style="font-size:2rem;margin-bottom:10px">Working on updates</div><div style="font-size:3rem">${p}%</div><div style="margin-top:10px;font-size:1rem;opacity:.8">Don't turn off your device</div></div>`; },800); }
      else if(type==='fun-fakedl'){ let p=0; screen.style.background='#111827'; screen.style.color='#fff'; timer=setInterval(()=>{ p=Math.min(100,p+2); screen.innerHTML=`<div style="width:100%;max-width:320px"><div style="margin-bottom:12px">Downloading...</div><div style="height:16px;background:#334155;border-radius:999px;overflow:hidden"><div style="height:100%;width:${p}%;background:#22c55e"></div></div><div style="margin-top:10px">${p}%</div></div>`; if(p>=100) clearInterval(timer); },120); }
      else if(type==='fun-fakescan'){ let p=0; screen.style.background='#08110d'; screen.style.color='#4ade80'; timer=setInterval(()=>{ p=Math.min(100,p+3); screen.innerHTML=`<div style="font-family:monospace"><div>Scanning system...</div><div style="margin:10px 0;font-size:2rem">${p}%</div><div>${p<100?'Checking files...':'No threats found 😄'}</div></div>`; if(p>=100) clearInterval(timer); },150); }
      else if(type==='fun-bsod'){ screen.style.background='#1e40af'; screen.style.color='#fff'; screen.innerHTML=`<div style="text-align:left;max-width:320px"><div style="font-size:4rem">:(</div><div>Perangkat Anda mengalami masalah (prank).</div><div style="margin-top:16px;font-size:1rem;opacity:.85">Tekan Stop untuk kembali.</div></div>`; }
      else if(type==='fun-fakebattery'){ screen.style.background='#000'; screen.style.color='#ef4444'; screen.innerHTML='<div><div style="font-size:4rem">🪫</div><div>Baterai 1%</div><div style="font-size:1rem;opacity:.8;margin-top:8px">Segera isi daya (prank)</div></div>'; }
      else if(type==='fun-crack'){ screen.style.background='#111'; screen.style.color='#fff'; screen.innerHTML='<div style="position:relative;width:100%;height:260px;overflow:hidden;border-radius:12px;background:linear-gradient(135deg,#334155,#0f172a)"><svg viewBox="0 0 100 100" style="position:absolute;inset:0;width:100%;height:100%"><path d="M50 0 L45 20 L55 35 L40 50 L60 65 L48 100" stroke="rgba(255,255,255,.8)" stroke-width="1.2" fill="none"/><path d="M45 20 L20 25 M55 35 L80 30 M40 50 L15 60 M60 65 L85 75" stroke="rgba(255,255,255,.6)" stroke-width="0.8"/></svg><div style="position:absolute;bottom:12px;left:0;right:0;font-size:1rem">Layar retak (efek prank)</div></div>'; }
      else { screen.style.background='#111'; screen.style.color='#22c55e'; screen.innerHTML='<div style="font-family:monospace">ACCESS GRANTED<br><span style="font-size:1rem;opacity:.8">(just for fun)</span></div>'; }
      screen.requestFullscreen?.().catch(()=>{});
    };
    $('#show',body).onclick=show; $('#stop',body).onclick=stop;
  }

  function renderGuessNumber(body){
    body.innerHTML=`<div class="tool-ui"><p class="help">Tebak angka 1-100.</p><label class="field"><span>Tebakan</span><input id="n" type="number" min="1" max="100"></label><div class="row-actions"><button class="btn" id="guess">Tebak</button><button class="btn secondary" id="reset">Reset</button></div><div class="result-box"><div class="result-big" id="out">?</div><p class="result-label" id="msg">Mulai menebak</p></div></div>`;
    let target=1+Math.floor(Math.random()*100), tries=0;
    $('#guess',body).onclick=()=>{ const n=parseInt($('#n',body).value); if(!n) return; tries++; if(n===target){ $('#out',body).textContent='🎉'; $('#msg',body).textContent=`Benar! Angkanya ${target}. Tebakan: ${tries}.`; } else if(n<target){ $('#out',body).textContent='⬆️'; $('#msg',body).textContent='Terlalu kecil'; } else { $('#out',body).textContent='⬇️'; $('#msg',body).textContent='Terlalu besar'; } };
    $('#reset',body).onclick=()=>{ target=1+Math.floor(Math.random()*100); tries=0; $('#out',body).textContent='?'; $('#msg',body).textContent='Game direset.'; };
  }
  function renderRps(body){
    body.innerHTML=`<div class="tool-ui"><div class="row-actions"><button class="btn" data-p="batu">Batu</button><button class="btn secondary" data-p="gunting">Gunting</button><button class="btn secondary" data-p="kertas">Kertas</button></div><div class="result-box" style="text-align:center"><div class="result-big" id="out">-</div><p class="result-label" id="msg"></p></div></div>`;
    const opts=['batu','gunting','kertas']; const win={batu:'gunting',gunting:'kertas',kertas:'batu'};
    body.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{ const p=b.dataset.p; const c=opts[Math.floor(Math.random()*3)]; const res=p===c?'Seri':win[p]===c?'Kamu menang!':'Kamu kalah'; $('#out',body).textContent=`${p} vs ${c}`; $('#msg',body).textContent=res; });
  }
  function renderTicTacToe(body){
    body.innerHTML=`<div class="tool-ui"><div id="board" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;max-width:300px;margin:0 auto"></div><div class="status" id="st" style="text-align:center;margin-top:10px"></div><div class="row-actions"><button class="btn secondary" id="reset">Reset</button></div></div>`;
    let board=Array(9).fill(''), turn='X', over=false;
    const winLines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    const render=()=>{ const b=$('#board',body); b.innerHTML=''; board.forEach((v,i)=>{ const btn=document.createElement('button'); btn.className='btn secondary'; btn.style.minHeight='72px'; btn.style.fontSize='1.8rem'; btn.textContent=v; btn.onclick=()=>move(i); b.appendChild(btn); }); $('#st',body).textContent=over?$('#st',body).textContent:`Giliran: ${turn}`; };
    const check=()=>{ for(const [a,b,c] of winLines){ if(board[a]&&board[a]===board[b]&&board[a]===board[c]) return board[a]; } return board.every(Boolean)?'draw':null; };
    const move=i=>{ if(over||board[i]) return; board[i]=turn; const r=check(); if(r){ over=true; $('#st',body).textContent=r==='draw'?'Seri!':`${r} menang!`; } else { turn=turn==='X'?'O':'X'; } render(); if(!over && turn==='O'){ setTimeout(ai,250); } };
    const ai=()=>{ const empty=board.map((v,i)=>v?null:i).filter(v=>v!==null); if(!empty.length) return; move(empty[Math.floor(Math.random()*empty.length)]); };
    $('#reset',body).onclick=()=>{ board=Array(9).fill(''); turn='X'; over=false; render(); }; render();
  }
  function renderCps(body){
    body.innerHTML=`<div class="tool-ui"><div class="result-box" style="text-align:center"><div class="result-big" id="count">0</div><p class="result-label">Klik dalam 5 detik</p></div><button class="btn" id="tap" style="min-height:120px;font-size:1.3rem">TAP!</button><div class="status" id="st"></div></div>`;
    let n=0, started=false, ended=false;
    $('#tap',body).onclick=()=>{ if(ended) return; if(!started){ started=true; setTimeout(()=>{ ended=true; $('#st',body).textContent=`Hasil: ${(n/5).toFixed(2)} CPS (${n} klik)`; },5000); } n++; $('#count',body).textContent=n; };
  }
  function renderReaction(body){
    body.innerHTML=`<div class="tool-ui"><div id="box" style="min-height:180px;border-radius:16px;background:#dc2626;color:#fff;display:flex;align-items:center;justify-content:center;font-size:1.2rem;font-weight:800;cursor:pointer">Tunggu hijau...</div><div class="status" id="st"></div></div>`;
    const box=$('#box',body); let state='wait', start=0, timer;
    const startRound=()=>{ state='wait'; box.style.background='#dc2626'; box.textContent='Tunggu hijau...'; clearTimeout(timer); timer=setTimeout(()=>{ state='go'; start=performance.now(); box.style.background='#16a34a'; box.textContent='KLIK SEKARANG!'; }, 1000+Math.random()*3000); };
    box.onclick=()=>{ if(state==='wait'){ clearTimeout(timer); box.textContent='Terlalu cepat! Klik untuk coba lagi.'; state='done'; } else if(state==='go'){ const ms=Math.round(performance.now()-start); box.style.background='#0f766e'; box.textContent=`${ms} ms`; $('#st',body).textContent='Klik kotak untuk main lagi.'; state='done'; } else { startRound(); $('#st',body).textContent=''; } };
    startRound();
  }
  function renderTypingTest(body){
    const sample='latihan mengetik cepat membantu meningkatkan fokus dan produktivitas setiap hari';
    body.innerHTML=`<div class="tool-ui"><div class="out">${esc(sample)}</div><label class="field"><span>Ketik ulang di sini</span><textarea id="in" style="min-height:100px"></textarea></label><div class="row-actions"><button class="btn" id="done">Selesai</button></div><div class="result-box" id="res"></div></div>`;
    let start=null; $('#in',body).onfocus=()=>{ if(!start) start=performance.now(); };
    $('#done',body).onclick=()=>{ const t=($('#in',body).value||''); const secs=((performance.now()-(start||performance.now()))/1000)||1; const words=t.trim().split(/\s+/).filter(Boolean).length; const wpm=Math.round(words/(secs/60)); let correct=0; for(let i=0;i<Math.min(t.length,sample.length);i++) if(t[i]===sample[i]) correct++; const acc=Math.round(correct/sample.length*100); $('#res',body).innerHTML=`<div class="result-big">${wpm} WPM</div><p class="result-label">Akurasi ${acc}% • ${words} kata</p>`; };
  }
  function renderMatrix(body){
    body.innerHTML=`<div class="tool-ui"><div class="canvas-wrap" style="padding:0;overflow:hidden"><canvas id="cv" width="800" height="420" style="width:100%;display:block"></canvas></div><div class="row-actions"><button class="btn secondary" id="stop">Stop</button></div></div>`;
    const cv=$('#cv',body), ctx=cv.getContext('2d'); const cols=Math.floor(cv.width/14); const drops=Array(cols).fill(1); let run=true;
    const draw=()=>{ if(!run) return; ctx.fillStyle='rgba(0,0,0,0.08)'; ctx.fillRect(0,0,cv.width,cv.height); ctx.fillStyle='#22c55e'; ctx.font='14px monospace'; for(let i=0;i<drops.length;i++){ const text=String.fromCharCode(0x30A0+Math.random()*96); ctx.fillText(text,i*14,drops[i]*14); if(drops[i]*14>cv.height && Math.random()>0.975) drops[i]=0; drops[i]++; } requestAnimationFrame(draw); };
    ctx.fillStyle='#000'; ctx.fillRect(0,0,cv.width,cv.height); draw(); $('#stop',body).onclick=()=>{ run=false; };
  }
  function renderSoundboard(body){
    body.innerHTML=`<div class="tool-ui"><p class="help">Suara sederhana dibuat lokal oleh browser (Web Audio API).</p><div class="row-actions"><button class="btn" id="beep">Beep</button><button class="btn secondary" id="horn">Air Horn</button><button class="btn secondary" id="laser">Laser</button></div></div>`;
    const ctxA=()=>new (window.AudioContext||window.webkitAudioContext)();
    const tone=(freq,dur,type='sine',gain=0.2)=>{ const c=ctxA(); const o=c.createOscillator(); const g=c.createGain(); o.type=type; o.frequency.value=freq; g.gain.value=gain; o.connect(g); g.connect(c.destination); o.start(); g.gain.exponentialRampToValueAtTime(0.0001,c.currentTime+dur); o.stop(c.currentTime+dur); };
    $('#beep',body).onclick=()=>tone(880,0.2,'sine',0.2);
    $('#laser',body).onclick=()=>{ const c=ctxA(); const o=c.createOscillator(); const g=c.createGain(); o.type='sawtooth'; o.frequency.setValueAtTime(1200,c.currentTime); o.frequency.exponentialRampToValueAtTime(120,c.currentTime+0.25); g.gain.value=0.15; o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime+0.25); };
    $('#horn',body).onclick=()=>{ tone(220,0.8,'sawtooth',0.15); setTimeout(()=>tone(277,0.8,'sawtooth',0.15),20); setTimeout(()=>tone(330,0.8,'sawtooth',0.15),40); };
  }
  // ---------- UTIL / ANDROID / SECURITY / EXTRA (lightweight) ----------
  function renderUtil(t, body) {
    const type=t.type;
    // Notes-like utilities
    if(['util-notes','util-drafts','util-cliphist','util-links','util-wishlist','util-shopping','util-meeting','util-todotemplate'].includes(type)){
      const key='data_'+type;
      body.innerHTML=`<div class="tool-ui"><label class="field"><span>Judul / item baru</span><input id="title" placeholder="Tulis lalu tambah..."></label><label class="field"><span>Detail (opsional)</span><textarea id="detail" style="min-height:90px"></textarea></label><div class="row-actions"><button class="btn" id="add">Tambah</button><button class="btn secondary" id="export">Export JSON</button></div><div id="list" class="list"></div></div>`;
      const list=$('#list',body);
      const render=()=>{ const items=store.get(key,[]); list.innerHTML=items.length?items.map((it,i)=>`<div class="out" style="margin-bottom:8px"><div style="display:flex;justify-content:space-between;gap:8px"><strong>${esc(it.title)}</strong><button class="link-btn" data-del="${i}">Hapus</button></div>${it.detail?`<div class="muted" style="margin-top:6px;white-space:pre-wrap">${esc(it.detail)}</div>`:''}<div class="muted small" style="margin-top:6px">${new Date(it.at).toLocaleString('id-ID')}</div></div>`).join(''):'<div class="out muted-out">Belum ada data.</div>'; };
      $('#add',body).onclick=()=>{ const title=$('#title',body).value.trim(); if(!title) return; const items=store.get(key,[]); items.unshift({title,detail:$('#detail',body).value.trim(),at:Date.now()}); store.set(key,items.slice(0,200)); $('#title',body).value=''; $('#detail',body).value=''; render(); };
      list.onclick=e=>{ const b=e.target.closest('[data-del]'); if(!b) return; const items=store.get(key,[]); items.splice(+b.dataset.del,1); store.set(key,items); render(); };
      $('#export',body).onclick=()=>downloadText(JSON.stringify(store.get(key,[]),null,2), type+'.json','application/json');
      render(); return;
    }
    if(type==='util-timer' || type==='util-pomodoro' || type==='util-cooktimer' || type==='util-meditation' || type==='util-stopwatch' || type==='util-hiit' || type==='util-tabata' || type==='calc-timer' || type==='calc-stopwatch' || type==='gen-pomodoro' || type==='x-laptimer'){
      renderTimerTool(t,body); return;
    }
    if(type==='util-calendar' || type==='util-worldclock' || type==='util-countdown' || type==='calc-countdown' || type==='util-eventcountdown'){
      renderClockTool(t,body); return;
    }
    if(type==='util-qibla'){ renderQibla(body); return; }
    if(type==='util-tasbih'){ renderCounter(body,'Tasbih'); return; }
    if(type==='x-tally' || type==='x-clickcount' || type==='util-pointcounter'){ renderCounter(body,'Counter'); return; }
    if(type==='util-invoice' || type==='util-receipt'){ renderInvoice(body); return; }
    if(type==='util-qr' || type==='util-wifiqr' || type==='util-emergencyqr' || type==='util-eventqr' || type==='util-locationqr'){ renderQrUtil(type,body); return; }
    if(type==='util-walink'){ body.innerHTML=`<div class="tool-ui"><label class="field"><span>Nomor WA (pakai kode negara, mis. 62812...)</span><input id="num" placeholder="6281234567890"></label><label class="field"><span>Pesan</span><textarea id="msg" placeholder="Halo..."></textarea></label><div class="row-actions"><button class="btn" id="make">Buat Link</button></div><div class="out" id="out"></div><div class="row-actions"><button class="btn secondary" id="copy">Salin</button><a class="btn secondary" id="open" target="_blank" rel="noopener" style="text-align:center;text-decoration:none">Buka</a></div></div>`; const run=()=>{ const num=$('#num',body).value.replace(/\D/g,''); const msg=encodeURIComponent($('#msg',body).value); const url=`https://wa.me/${num}${msg?'?text='+msg:''}`; $('#out',body).textContent=url; $('#open',body).href=url; }; $('#make',body).onclick=run; $('#copy',body).onclick=()=>copyText($('#out',body).textContent); run(); return; }
    if(type==='util-mapslink'){ body.innerHTML=`<div class="tool-ui"><label class="field"><span>Lokasi / alamat</span><input id="q" placeholder="Monas Jakarta"></label><div class="row-actions"><button class="btn" id="make">Buat Link</button></div><div class="out" id="out"></div><div class="row-actions"><button class="btn secondary" id="copy">Salin</button></div></div>`; $('#make',body).onclick=()=>{ $('#out',body).textContent='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent($('#q',body).value); }; $('#copy',body).onclick=()=>copyText($('#out',body).textContent); return; }

    // generic local-storage form/list utility
    const key='data_'+type;
    body.innerHTML=`<div class="tool-ui"><div class="help">Data disimpan lokal di browser HP kamu.</div><label class="field"><span>Catatan / input</span><textarea id="txt" placeholder="Tulis di sini..."></textarea></label><div class="row-actions"><button class="btn" id="save">Simpan</button><button class="btn secondary" id="copy">Salin</button></div><div class="out" id="list"></div></div>`;
    const render=()=>{ const items=store.get(key,[]); $('#list',body).innerHTML=items.length?items.map((v,i)=>`<div style="padding:8px 0;border-bottom:1px dashed var(--border);display:flex;justify-content:space-between;gap:10px"><div style="white-space:pre-wrap">${esc(v.text)}</div><button class="link-btn" data-del="${i}">Hapus</button></div>`).join(''):'Belum ada data tersimpan.'; };
    $('#save',body).onclick=()=>{ const text=$('#txt',body).value.trim(); if(!text) return; const items=store.get(key,[]); items.unshift({text,at:Date.now()}); store.set(key,items.slice(0,100)); $('#txt',body).value=''; render(); };
    $('#copy',body).onclick=()=>copyText($('#txt',body).value);
    $('#list',body).onclick=e=>{ const b=e.target.closest('[data-del]'); if(!b) return; const items=store.get(key,[]); items.splice(+b.dataset.del,1); store.set(key,items); render(); };
    render();
  }

  function renderTimerTool(t, body){
    const type=t.type;
    if(type.includes('stopwatch') || type==='x-laptimer'){
      body.innerHTML=`<div class="tool-ui"><div class="result-box" style="text-align:center"><div class="result-big" id="time">00:00.0</div><p class="result-label">Stopwatch</p></div><div class="row-actions"><button class="btn" id="start">Mulai</button><button class="btn secondary" id="lap">Lap</button><button class="btn secondary" id="reset">Reset</button></div><div class="out mono" id="laps"></div></div>`;
      let running=false, start=0, elapsed=0, raf, laps=[];
      const fmt=ms=>{ const m=Math.floor(ms/60000); const s=Math.floor((ms%60000)/1000); const d=Math.floor((ms%1000)/100); return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}.${d}`; };
      const tick=()=>{ $('#time',body).textContent=fmt(elapsed + (running?performance.now()-start:0)); if(running) raf=requestAnimationFrame(tick); };
      $('#start',body).onclick=()=>{ running=!running; $('#start',body).textContent=running?'Pause':'Mulai'; if(running){ start=performance.now(); tick(); } else { elapsed+=performance.now()-start; cancelAnimationFrame(raf); tick(); } };
      $('#reset',body).onclick=()=>{ running=false; elapsed=0; laps=[]; $('#start',body).textContent='Mulai'; $('#laps',body).textContent=''; tick(); };
      $('#lap',body).onclick=()=>{ const cur=elapsed+(running?performance.now()-start:0); laps.unshift(`Lap ${laps.length+1}: ${fmt(cur)}`); $('#laps',body).textContent=laps.join('\n'); };
      tick(); return;
    }
    // countdown / pomodoro
    let seconds = type.includes('pomodoro')?25*60: (type.includes('hiit')?30 : 300);
    body.innerHTML=`<div class="tool-ui"><div class="row"><label class="field"><span>Menit</span><input id="min" type="number" value="${Math.floor(seconds/60)}"></label><label class="field"><span>Detik</span><input id="sec" type="number" value="${seconds%60}"></label></div><div class="result-box" style="text-align:center"><div class="result-big" id="time">00:00</div><p class="result-label" id="lbl">Timer</p></div><div class="row-actions"><button class="btn" id="start">Mulai</button><button class="btn secondary" id="reset">Reset</button></div></div>`;
    let left=seconds, timer=null;
    const fmt=s=>`${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;
    const render=()=>$('#time',body).textContent=fmt(left);
    const sync=()=>{ left=Math.max(0,(parseInt($('#min',body).value)||0)*60 + (parseInt($('#sec',body).value)||0)); render(); };
    $('#start',body).onclick=()=>{ if(timer){ clearInterval(timer); timer=null; $('#start',body).textContent='Mulai'; return; } sync(); $('#start',body).textContent='Pause'; timer=setInterval(()=>{ left--; render(); if(left<=0){ clearInterval(timer); timer=null; $('#start',body).textContent='Mulai'; $('#lbl',body).textContent='Selesai!'; try{ navigator.vibrate?.([200,100,200]); }catch{} } },1000); };
    $('#reset',body).onclick=()=>{ clearInterval(timer); timer=null; $('#start',body).textContent='Mulai'; sync(); $('#lbl',body).textContent='Timer'; };
    sync();
  }

  function renderClockTool(t,body){
    const type=t.type;
    if(type==='util-worldclock'){
      body.innerHTML=`<div class="tool-ui"><div class="out" id="out"></div></div>`;
      const zones=[['WIB (Jakarta)','Asia/Jakarta'],['WITA (Makassar)','Asia/Makassar'],['WIT (Jayapura)','Asia/Jayapura'],['UTC','UTC'],['London','Europe/London'],['New York','America/New_York'],['Tokyo','Asia/Tokyo']];
      const tick=()=>{ const now=new Date(); $('#out',body).innerHTML=zones.map(([name,tz])=>`<div class="kv-row"><span class="kv-k">${name}</span><span class="kv-v">${now.toLocaleString('id-ID',{timeZone:tz, hour:'2-digit',minute:'2-digit',second:'2-digit', day:'2-digit',month:'short'})}</span></div>`).join(''); };
      tick(); const timer=setInterval(()=>{ if(!body.isConnected) return clearInterval(timer); tick(); },1000); return;
    }
    if(type==='util-calendar'){
      const now=new Date(); const y=now.getFullYear(), m=now.getMonth();
      body.innerHTML=`<div class="tool-ui"><div class="row"><label class="field"><span>Bulan</span><input id="m" type="number" min="1" max="12" value="${m+1}"></label><label class="field"><span>Tahun</span><input id="y" type="number" value="${y}"></label></div><div class="out" id="out"></div></div>`;
      const render=()=>{ const mm=(+$('#m',body).value||1)-1; const yy=+$('#y',body).value||y; const first=new Date(yy,mm,1).getDay(); const days=new Date(yy,mm+1,0).getDate(); let html='<table class="mini-table"><tr><th>Min</th><th>Sen</th><th>Sel</th><th>Rab</th><th>Kam</th><th>Jum</th><th>Sab</th></tr><tr>'; let day=0; for(let i=0;i<first;i++){ html+='<td></td>'; day++; } for(let d=1; d<=days; d++){ html+=`<td${d===now.getDate()&&mm===now.getMonth()&&yy===now.getFullYear()?' style="font-weight:800;color:var(--accent)"':''}>${d}</td>`; day++; if(day%7===0) html+='</tr><tr>'; } html+='</tr></table>'; $('#out',body).innerHTML=html; };
      body.querySelectorAll('input').forEach(i=>i.oninput=render); render(); return;
    }
    // countdown
    body.innerHTML=`<div class="tool-ui"><label class="field"><span>Tanggal target</span><input id="dt" type="datetime-local"></label><div class="result-box" style="text-align:center"><div class="result-big" id="out">-</div><p class="result-label">Sisa waktu</p></div></div>`;
    const dt=$('#dt',body); const d=new Date(); d.setDate(d.getDate()+1); dt.value = new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
    const tick=()=>{ const target=new Date(dt.value); if(isNaN(target)) return; let ms=target-new Date(); const past=ms<0; ms=Math.abs(ms); const days=Math.floor(ms/86400000); const h=Math.floor((ms%86400000)/3600000); const m=Math.floor((ms%3600000)/60000); const s=Math.floor((ms%60000)/1000); $('#out',body).textContent=`${past?'-':''}${days}h ${h}j ${m}m ${s}d`; };
    tick(); const timer=setInterval(()=>{ if(!body.isConnected) return clearInterval(timer); tick(); },1000);
  }

  function renderCounter(body, label){
    const key='counter_'+label.toLowerCase();
    body.innerHTML=`<div class="tool-ui"><div class="result-box" style="text-align:center"><div class="result-big" id="n">0</div><p class="result-label">${esc(label)}</p></div><div class="row-actions"><button class="btn" id="plus">+1</button><button class="btn secondary" id="minus">-1</button><button class="btn secondary" id="reset">Reset</button></div></div>`;
    let n=store.get(key,0); const render=()=>$('#n',body).textContent=n; $('#plus',body).onclick=()=>{ n++; store.set(key,n); render(); try{navigator.vibrate?.(20);}catch{} }; $('#minus',body).onclick=()=>{ n=Math.max(0,n-1); store.set(key,n); render(); }; $('#reset',body).onclick=()=>{ n=0; store.set(key,n); render(); }; render();
  }

  function renderQibla(body){
    body.innerHTML=`<div class="tool-ui"><p class="help">Izinkan akses lokasi dan sensor kompas (jika tersedia). Arah kiblat dihitung dari posisi kamu ke Ka'bah.</p><div class="row-actions"><button class="btn" id="start">Hitung Arah Kiblat</button></div><div class="result-box" style="text-align:center"><div class="result-big" id="deg">-</div><p class="result-label" id="info">Menunggu lokasi</p></div><div class="out" id="out"></div></div>`;
    $('#start',body).onclick=()=>{
      if(!navigator.geolocation){ $('#out',body).textContent='Geolocation tidak didukung.'; return; }
      $('#out',body).textContent='Meminta lokasi...';
      navigator.geolocation.getCurrentPosition(pos=>{
        const lat=pos.coords.latitude*Math.PI/180, lon=pos.coords.longitude*Math.PI/180;
        const kLat=21.4225*Math.PI/180, kLon=39.8262*Math.PI/180;
        const dLon=kLon-lon;
        const y=Math.sin(dLon); const x=Math.cos(lat)*Math.tan(kLat)-Math.sin(lat)*Math.cos(dLon);
        const brng=(Math.atan2(y,x)*180/Math.PI+360)%360;
        $('#deg',body).textContent=brng.toFixed(1)+'°';
        $('#info',body).textContent='Arah kiblat dari utara (searah jarum jam)';
        $('#out',body).textContent=`Lokasi kamu: ${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}\nArah kiblat: ${brng.toFixed(2)}°`;
      }, err=>{ $('#out',body).textContent='Gagal ambil lokasi: '+err.message; }, {enableHighAccuracy:true});
    };
  }

  function renderInvoice(body){
    body.innerHTML=`<div class="tool-ui"><div class="row"><label class="field"><span>Judul</span><input id="title" value="INVOICE"></label><label class="field"><span>Nomor</span><input id="no" value="INV-001"></label></div><div class="row"><label class="field"><span>Dari</span><input id="from" placeholder="Nama usaha"></label><label class="field"><span>Untuk</span><input id="to" placeholder="Nama pelanggan"></label></div><label class="field"><span>Item (format: nama | qty | harga)</span><textarea id="items" style="min-height:120px">Jasa desain | 1 | 250000
Revisi | 2 | 50000</textarea></label><div class="row-actions"><button class="btn" id="make">Buat</button></div><div class="out mono" id="out"></div><div class="row-actions"><button class="btn secondary" id="copy">Salin</button></div></div>`;
    $('#make',body).onclick=()=>{
      const items=$('#items',body).value.split('\n').map(l=>l.split('|').map(s=>s.trim())).filter(x=>x[0]);
      let total=0; const lines=items.map(([name,qty,price])=>{ const q=+qty||1,p=+price||0; const sub=q*p; total+=sub; return `${name} x${q} @${p.toLocaleString('id-ID')} = ${sub.toLocaleString('id-ID')}`; });
      $('#out',body).textContent = `${$('#title',body).value} ${$('#no',body).value}\nDari: ${$('#from',body).value}\nUntuk: ${$('#to',body).value}\n\n${lines.join('\n')}\n\nTOTAL: Rp ${total.toLocaleString('id-ID')}`;
    };
    $('#copy',body).onclick=()=>copyText($('#out',body).textContent);
  }

  function renderQrUtil(type, body){
    let def='https://example.com';
    if(type==='util-wifiqr') def='WIFI:T:WPA;S:NamaWiFi;P:Password;;';
    if(type==='util-emergencyqr') def='Nama: \nTelp darurat: \nAlergi: \nGolongan darah: ';
    body.innerHTML=`<div class="tool-ui"><label class="field"><span>Isi QR</span><textarea id="in">${esc(def)}</textarea></label><div class="row-actions"><button class="btn" id="run">Buat QR</button></div><div class="canvas-wrap"><canvas id="cv" width="256" height="256" style="max-width:256px;width:100%"></canvas></div><div class="row-actions"><button class="btn secondary" id="dl">Download</button></div></div>`;
    const cv=$('#cv',body), ctx=cv.getContext('2d');
    const run=()=>drawQR($('#in',body).value||' ',cv,ctx);
    $('#run',body).onclick=run; $('#dl',body).onclick=()=>{ const a=document.createElement('a'); a.download='qr.png'; a.href=cv.toDataURL(); a.click(); }; run();
  }

  function renderSecurity(t, body){
    const type=t.type;
    if(type==='sec-pass'){
      body.innerHTML=`<div class="tool-ui"><label class="field"><span>Password</span><input id="in" type="text" placeholder="Ketik password..."></label><div class="result-box"><div class="result-big" id="score">-</div><p class="result-label" id="lbl">Kekuatan</p></div><div class="kv" id="kv"></div></div>`;
      const run=()=>{ const p=$('#in',body).value; let score=0; const tips=[]; if(p.length>=8) score++; else tips.push('Gunakan minimal 8 karakter'); if(p.length>=12) score++; if(/[a-z]/.test(p)&&/[A-Z]/.test(p)) score++; else tips.push('Campur huruf besar & kecil'); if(/\d/.test(p)) score++; else tips.push('Tambahkan angka'); if(/[^A-Za-z0-9]/.test(p)) score++; else tips.push('Tambahkan simbol'); if(/(.)\1{2,}/.test(p)){ score=Math.max(0,score-1); tips.push('Hindari karakter berulang'); } const labels=['Sangat lemah','Lemah','Cukup','Bagus','Kuat','Sangat kuat']; $('#score',body).textContent=labels[score]||'Sangat lemah'; $('#lbl',body).textContent=`Skor ${score}/5 • ${p.length} karakter`; $('#kv',body).innerHTML=tips.map(t=>`<div class="kv-row"><span class="kv-k">Saran</span><span class="kv-v">${esc(t)}</span></div>`).join('')||'<div class="kv-row"><span class="kv-k">Status</span><span class="kv-v">Sudah bagus ✅</span></div>'; };
      $('#in',body).addEventListener('input',run); run(); return;
    }
    if(type==='sec-hashfile'){ renderFileTool('file-hash', body); return; }
    if(type==='sec-md5'){ simpleRun(body,'Catatan', s=> 'MD5 tidak tersedia di Web Crypto API browser.\nGunakan SHA-256 di tool Hash Generator.\n\nSHA-256 tersedia di: Generator > Hash Generator'); return; }
    if(type==='sec-sha1' || type==='sec-b64url' || type==='sec-token32' || type==='sec-uuidv7' || type==='sec-secret' || type==='sec-backupcodes' || type==='sec-passphrase' || type==='sec-otp'){
      if(type==='sec-token32'){ simpleOut(body,'Buat Token', ()=>{ const b=new Uint8Array(32); crypto.getRandomValues(b); return [...b].map(x=>x.toString(16).padStart(2,'0')).join(''); }); return; }
      if(type==='sec-uuidv7'){ simpleOut(body,'Buat UUID v7', ()=>{ const ts=Date.now(); const bytes=new Uint8Array(16); crypto.getRandomValues(bytes); bytes[0]=(ts/2**40)&255; bytes[1]=(ts/2**32)&255; bytes[2]=(ts/2**24)&255; bytes[3]=(ts/2**16)&255; bytes[4]=(ts/2**8)&255; bytes[5]=ts&255; bytes[6]=(bytes[6]&0x0f)|0x70; bytes[8]=(bytes[8]&0x3f)|0x80; const h=[...bytes].map(b=>b.toString(16).padStart(2,'0')).join(''); return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`; }); return; }
      if(type==='sec-passphrase'){ const words=['apel','batu','cerah','daun','elang','fajar','gajah','hujan','indah','jeruk','kuda','laut','madu','nusa','ombak','padi','qori','rumah','senja','taman','udara','vila','wangi','xenia','yakin','zebra']; simpleOut(body,'Buat Passphrase', ()=>Array.from({length:4},()=>words[Math.floor(Math.random()*words.length)]).join('-')+'-'+Math.floor(Math.random()*90+10)); return; }
      if(type==='sec-otp'){ simpleOut(body,'Buat OTP 6 digit', ()=>String(Math.floor(100000+Math.random()*900000))); return; }
      if(type==='sec-backupcodes'){ simpleOut(body,'Buat Kode Cadangan', ()=>Array.from({length:10},()=>Math.random().toString(36).slice(2,6).toUpperCase()+'-'+Math.random().toString(36).slice(2,6).toUpperCase()).join('\n')); return; }
      if(type==='sec-b64url'){ simpleRun(body,'Encode Base64URL', s=>btoa(unescape(encodeURIComponent(s))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')); return; }
      if(type==='sec-sha1'){ body.innerHTML=`<div class="tool-ui"><label class="field"><span>Teks</span><textarea id="in"></textarea></label><div class="row-actions"><button class="btn" id="run">Hash SHA-1</button></div><div class="out mono" id="out"></div></div>`; $('#run',body).onclick=async()=>{ const s=$('#in',body).value; $('#out',body).textContent=await sha(s,'SHA-1'); }; return; }
    }
    if(type==='sec-redact' || type==='sec-logsan' || type==='sec-maskcard' || type==='sec-maskphone' || type==='sec-maskemail' || type==='sec-safename'){
      const map={
        'sec-maskemail': s=>s.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, m=>{ const [u,d]=m.split('@'); return (u.slice(0,2)+'***@'+d); }),
        'sec-maskphone': s=>s.replace(/(\+?\d[\d\s\-]{6,}\d)/g, m=>m.slice(0,3)+'****'+m.slice(-3)),
        'sec-maskcard': s=>s.replace(/\b(\d{4})[\s-]?(\d{4})[\s-]?(\d{4})[\s-]?(\d{4})\b/g,'$1 **** **** $4'),
        'sec-redact': s=>s.replace(/(sk-[A-Za-z0-9]{10,}|AIza[A-Za-z0-9_\-]{10,}|ghp_[A-Za-z0-9]{10,}|Bearer\s+[A-Za-z0-9._\-]+)/g,'[REDACTED]'),
        'sec-logsan': s=>s.replace(/(password|token|api[_-]?key|secret|authorization)\s*[:=]\s*[^\s,;]+/gi,'$1=[REDACTED]'),
        'sec-safename': s=>s.replace(/[\\/:*?"<>|]+/g,'_').replace(/\s+/g,'_').slice(0,120),
      };
      simpleRun(body,'Proses', map[type]|| (s=>s)); return;
    }
    if(type==='sec-checksum'){ renderFileTool('file-hash', body); return; }

    body.innerHTML=`<div class="tool-ui"><div class="help">Tool keamanan/utilitas ringan. Untuk pemeriksaan serius, gunakan tools keamanan profesional.</div><label class="field"><span>Input</span><textarea id="in" placeholder="Tempel teks..."></textarea></label><div class="row-actions"><button class="btn" id="run">Proses</button></div><div class="out mono" id="out"></div><div class="row-actions"><button class="btn secondary" id="copy">Salin</button></div></div>`;
    $('#run',body).onclick=()=>{
      const s=$('#in',body).value;
      if(type==='sec-urlcheck'){ try{ const u=new URL(s.trim()); const warns=[]; if(u.protocol!=='https:') warns.push('Bukan HTTPS'); if(/xn--/.test(u.hostname)) warns.push('Punycode domain (cek homograph)'); if((u.hostname.match(/\./g)||[]).length>3) warns.push('Banyak subdomain'); if(/\d{1,3}(\.\d{1,3}){3}/.test(u.hostname)) warns.push('Host berupa IP'); $('#out',body).textContent=`Host: ${u.hostname}\nProtokol: ${u.protocol}\nPath: ${u.pathname}\n\nPeringatan:\n- ${warns.length?warns.join('\n- '):'Tidak ada tanda mencurigakan dasar'}`; }catch{ $('#out',body).textContent='URL tidak valid'; } }
      else if(type==='sec-phishing'){ const warns=[]; const low=s.toLowerCase(); ['segera','urgent','verifikasi akun','klik link','hadiah','password','otp','transfer'].forEach(w=>{ if(low.includes(w)) warns.push(`Mengandung kata pemicu: "${w}"`); }); $('#out',body).textContent=warns.length?('Tanda-tanda perlu hati-hati:\n- '+warns.join('\n- ')):'Tidak ada kata pemicu umum yang terdeteksi. Tetap cek pengirim dan link.'; }
      else { $('#out',body).textContent=s || 'Masukkan input.'; }
    };
    $('#copy',body).onclick=()=>copyText($('#out',body).textContent);
  }

  function renderAndroid(t, body){
    const type=t.type;
    if(type==='and-wadirect'){ renderUtil({type:'util-walink'}, body); return; }
    if(type==='and-dpi'){
      body.innerHTML=`<div class="tool-ui"><div class="row"><label class="field"><span>DP</span><input id="dp" type="number" value="16"></label><label class="field"><span>DPI / density</span><select id="dpi"><option value="1">mdpi (1x)</option><option value="1.5">hdpi (1.5x)</option><option value="2">xhdpi (2x)</option><option value="3" selected>xxhdpi (3x)</option><option value="4">xxxhdpi (4x)</option></select></label></div><div class="result-box"><div class="result-big" id="px">-</div><p class="result-label">Pixel</p></div></div>`;
      const run=()=>{ const dp=parseFloat($('#dp',body).value)||0; const m=parseFloat($('#dpi',body).value)||1; $('#px',body).textContent=(dp*m).toFixed(2)+' px'; }; body.querySelectorAll('input,select').forEach(i=>i.oninput=run); run(); return;
    }
    if(type==='and-apptheme' || type==='and-material' || type==='and-statusbar' || type==='and-navbar'){
      body.innerHTML=`<div class="tool-ui"><label class="field"><span>Warna utama</span><input id="c" type="color" value="#0f766e"></label><div class="preview-box" id="prev" style="padding:0;overflow:hidden"><div id="status" style="height:28px"></div><div id="appbar" style="padding:16px;color:#fff;font-weight:700">Judul Aplikasi</div><div style="padding:16px"><div style="height:12px;width:60%;background:#ddd;border-radius:6px;margin-bottom:10px"></div><div style="height:12px;width:90%;background:#eee;border-radius:6px;margin-bottom:10px"></div><div id="fab" style="width:52px;height:52px;border-radius:16px;margin-left:auto;margin-top:30px"></div></div><div id="nav" style="height:42px"></div></div><div class="out mono" id="out"></div></div>`;
      const run=()=>{ const c=$('#c',body).value; $('#status',body).style.background=c; $('#appbar',body).style.background=c; $('#fab',body).style.background=c; $('#nav',body).style.background='#f1f5f9'; $('#out',body).textContent=`Primary: ${c}\nStatus bar: ${c}\nNavigation bar: #f1f5f9`; }; $('#c',body).oninput=run; run(); return;
    }
    body.innerHTML=`<div class="tool-ui"><div class="help">Referensi / helper Android cepat.</div><div class="out" id="out"></div></div>`;
    const info={
      'and-versions': 'Android 14 (API 34)\nAndroid 13 (API 33)\nAndroid 12L (API 32)\nAndroid 12 (API 31)\nAndroid 11 (API 30)\nAndroid 10 (API 29)\nAndroid 9 Pie (API 28)\nAndroid 8.1 (API 27)\nAndroid 8.0 (API 26)',
      'and-icons': 'Launcher mdpi 48x48\nhdpi 72x72\nxhdpi 96x96\nxxhdpi 144x144\nxxxhdpi 192x192\nPlay Store 512x512',
      'and-screenshots': 'Phone: 1080x1920 (umum)\nFeature graphic: 1024x500\nIcon: 512x512',
      'and-perms': 'INTERNET\nACCESS_NETWORK_STATE\nCAMERA\nREAD_MEDIA_IMAGES\nPOST_NOTIFICATIONS\nACCESS_FINE_LOCATION\nRECORD_AUDIO',
      'and-intent': 'Contoh:\nintent://scan/#Intent;scheme=zxing;package=com.google.zxing.client.android;end',
      'and-adb': 'adb devices\nadb install app.apk\nadb logcat\nadb shell pm list packages\nadb push local /sdcard/\nadb pull /sdcard/file .',
      'and-keystore': 'keytool -genkeypair -v -keystore my.keystore -alias myalias -keyalg RSA -keysize 2048 -validity 10000',
      'and-storage': 'Tips: bersihkan cache app besar, hapus download lama, pindahkan media ke cloud/PC, cek WhatsApp media.',
      'and-battery': 'Tips: kurangi brightness, matikan GPS/Bluetooth saat tidak perlu, batasi background app, hindari panas berlebih.'
    };
    $('#out',body).textContent = info[type] || `${t.name}\n\nGunakan tool ini sebagai referensi cepat di Android.`;
  }

  function renderExtra(t, body){
    const type=t.type;
    if(type==='x-draw' || type==='x-whiteboard' || type==='x-pixelart'){
      body.innerHTML=`<div class="tool-ui"><div class="row"><label class="field"><span>Warna</span><input id="c" type="color" value="#0f766e"></label><label class="field"><span>Ukuran</span><input id="s" type="range" min="1" max="30" value="4"></label></div><div class="canvas-wrap"><canvas id="cv" width="800" height="500" style="width:100%;touch-action:none;background:#fff"></canvas></div><div class="row-actions"><button class="btn secondary" id="clear">Bersihkan</button><button class="btn" id="dl">Download</button></div></div>`;
      const cv=$('#cv',body), ctx=cv.getContext('2d'); ctx.fillStyle='#fff'; ctx.fillRect(0,0,cv.width,cv.height); let drawing=false,last=null;
      const pos=e=>{ const r=cv.getBoundingClientRect(); const p=e.touches?e.touches[0]:e; return {x:(p.clientX-r.left)*cv.width/r.width, y:(p.clientY-r.top)*cv.height/r.height}; };
      const start=e=>{ drawing=true; last=pos(e); };
      const move=e=>{ if(!drawing) return; e.preventDefault(); const p=pos(e); ctx.strokeStyle=$('#c',body).value; ctx.lineWidth=+$('#s',body).value; ctx.lineCap='round'; ctx.beginPath(); ctx.moveTo(last.x,last.y); ctx.lineTo(p.x,p.y); ctx.stroke(); last=p; };
      const end=()=>{ drawing=false; last=null; };
      cv.addEventListener('mousedown',start); cv.addEventListener('mousemove',move); window.addEventListener('mouseup',end);
      cv.addEventListener('touchstart',start,{passive:false}); cv.addEventListener('touchmove',move,{passive:false}); cv.addEventListener('touchend',end);
      $('#clear',body).onclick=()=>{ ctx.fillStyle='#fff'; ctx.fillRect(0,0,cv.width,cv.height); };
      $('#dl',body).onclick=()=>{ const a=document.createElement('a'); a.download='gambar.png'; a.href=cv.toDataURL(); a.click(); };
      return;
    }
    if(type==='x-deadpixel'){
      body.innerHTML=`<div class="tool-ui"><p class="help">Ketuk layar untuk ganti warna (hitam/putih/merah/hijau/biru).</p><div id="box" style="min-height:300px;border-radius:16px;background:#000"></div></div>`;
      const colors=['#000','#fff','#f00','#0f0','#00f']; let i=0; const box=$('#box',body); box.onclick=()=>{ i=(i+1)%colors.length; box.style.background=colors[i]; }; return;
    }
    if(type==='x-ruler'){
      body.innerHTML=`<div class="tool-ui"><p class="help">Penggaris layar sederhana (kalibrasi tergantung perangkat).</p><div class="out" style="padding:0;overflow:auto"><div style="height:120px;min-width:700px;background:repeating-linear-gradient(90deg, #1c2126 0, #1c2126 1px, transparent 1px, transparent 10mm);position:relative"><div style="position:absolute;left:10px;bottom:8px;color:#1c2126;font-size:12px">0 cm</div></div></div></div>`;
      return;
    }
    if(type==='x-compass' || type==='x-level' || type==='x-speedometer'){
      body.innerHTML=`<div class="tool-ui"><p class="help">Fitur ini butuh sensor/perizinan perangkat. Jika tidak tersedia, browser akan menolak akses.</p><div class="row-actions"><button class="btn" id="start">Mulai</button></div><div class="out" id="out">Belum dimulai.</div></div>`;
      $('#start',body).onclick=async()=>{
        if(type==='x-speedometer'){
          if(!navigator.geolocation){ $('#out',body).textContent='Geolocation tidak didukung.'; return; }
          navigator.geolocation.watchPosition(pos=>{ const spd=(pos.coords.speed||0)*3.6; $('#out',body).textContent=`Kecepatan: ${spd.toFixed(1)} km/jam\nAkurasi: ${pos.coords.accuracy} m`; }, err=>$('#out',body).textContent='Error: '+err.message, {enableHighAccuracy:true});
          return;
        }
        if(type==='x-compass'){
          const handler=e=>{ const h=e.alpha!=null?(360-e.alpha)%360:null; $('#out',body).textContent = h!=null ? `Arah: ${h.toFixed(1)}°` : 'Sensor orientasi tidak tersedia.'; };
          if(typeof DeviceOrientationEvent!=='undefined' && typeof DeviceOrientationEvent.requestPermission==='function'){
            try{ const p=await DeviceOrientationEvent.requestPermission(); if(p!=='granted'){ $('#out',body).textContent='Izin ditolak.'; return; } }catch(e){ $('#out',body).textContent='Izin gagal: '+e.message; return; }
          }
          window.addEventListener('deviceorientation', handler, true); $('#out',body).textContent='Mendengarkan sensor...'; return;
        }
        // level
        const handler=e=>{ $('#out',body).textContent=`Beta (depan/belakang): ${(e.beta||0).toFixed(2)}°\nGamma (kiri/kanan): ${(e.gamma||0).toFixed(2)}°`; };
        if(typeof DeviceOrientationEvent!=='undefined' && typeof DeviceOrientationEvent.requestPermission==='function'){
          try{ const p=await DeviceOrientationEvent.requestPermission(); if(p!=='granted'){ $('#out',body).textContent='Izin ditolak.'; return; } }catch(e){ $('#out',body).textContent='Izin gagal: '+e.message; return; }
        }
        window.addEventListener('deviceorientation', handler, true); $('#out',body).textContent='Mendengarkan sensor...';
      };
      return;
    }
    if(type==='x-kanban'){
      const key='kanban';
      body.innerHTML=`<div class="tool-ui"><label class="field"><span>Tugas baru</span><input id="in" placeholder="Tugas..."></label><div class="row-actions"><button class="btn" id="add">Tambah</button></div><div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px"><div><strong>To Do</strong><div id="todo" class="out" style="min-height:120px"></div></div><div><strong>Doing</strong><div id="doing" class="out" style="min-height:120px"></div></div><div><strong>Done</strong><div id="done" class="out" style="min-height:120px"></div></div></div></div>`;
      const cols=['todo','doing','done'];
      const render=()=>{ const data=store.get(key,{todo:[],doing:[],done:[]}); cols.forEach(c=>{ $('#'+c,body).innerHTML=data[c].map((t,i)=>`<div style="padding:8px 0;border-bottom:1px dashed var(--border)"><div>${esc(t)}</div><div class="chip-row" style="margin-top:6px">${cols.filter(x=>x!==c).map(x=>`<button class="chip" data-mv="${c}|${i}|${x}">${x}</button>`).join('')}<button class="chip" data-del="${c}|${i}">hapus</button></div></div>`).join('')||'<span class="muted">Kosong</span>'; }); };
      $('#add',body).onclick=()=>{ const v=$('#in',body).value.trim(); if(!v) return; const data=store.get(key,{todo:[],doing:[],done:[]}); data.todo.unshift(v); store.set(key,data); $('#in',body).value=''; render(); };
      body.onclick=e=>{ const mv=e.target.closest('[data-mv]'); const del=e.target.closest('[data-del]'); const data=store.get(key,{todo:[],doing:[],done:[]}); if(mv){ const [from,i,to]=mv.dataset.mv.split('|'); const [item]=data[from].splice(+i,1); data[to].unshift(item); store.set(key,data); render(); } if(del){ const [from,i]=del.dataset.del.split('|'); data[from].splice(+i,1); store.set(key,data); render(); } };
      render(); return;
    }
    // fallback
    renderUtil({type:'util-'+type.replace(/^x-/,''), name:t.name, desc:t.desc, cat:t.cat}, body);
  }

  // ---------- Init ----------
  render(true);
  // deep-link by hash
  if (location.hash.startsWith('#tool-')) {
    const id = Number(location.hash.replace('#tool-',''));
    const t = tools.find(x=>x.id===id); if (t) openTool(t);
  }
})();
