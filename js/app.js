import { getStore } from './store.js';
import { getFormations, getFormation, POSITION_COLORS, textColorFor } from './formations.js';
import { DEFAULT_PLAYERS } from './defaultPlayers.js';
import {
  createMatch, applyFormation, assignPlayer, removePlayer, movePlayer, makeStarter, setSubs,
  setPositionProps, setAttending, setLocked, placementCount, copyFromMatch, findPreviousMatch,
} from './lineup.js';
import {
  setOpponentEnabled, applyOpponentFormation, addOpponentMarker, updateOpponentMarker,
  removeOpponentMarker, setOpponentColor, setMark,
} from './opponent.js';
import { mountPitch, startRosterDrag, isDragging } from './pitch.js';
import { createSaveTracker } from './saveTracker.js';
import { computeExportLayout } from './exportLayout.js';
import { renderExportPNG, shareOrDownload } from './exportCanvas.js';

const $app = document.getElementById('app');
const $sheet = document.getElementById('sheet');
const $toast = document.getElementById('toast');

const MY_PLAYER_KEY = 'xdh-my-player';
const MY_PLAYER_SKIP_KEY = 'xdh-my-player-skipped';
function readStorage(k) { try { return localStorage.getItem(k); } catch { return null; } }
function writeStorage(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch {} }

const state = {
  store: null, user: null,
  myPlayerId: readStorage(MY_PLAYER_KEY),
  seededPlayers: false, promptedIdentity: false,
  players: [], playersById: {}, matches: [], roleDefaults: {},
  matchId: null, match: null, unsubMatch: null,
  saves: createSaveTracker(), latestRemote: null, sheetFor: null, pitch: null,
};

// ---------- tiện ích ----------
function h(tag, attrs = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k === 'value') e.value = v;
    else if (v === true) e.setAttribute(k, '');
    else e.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) e.append(c);
  return e;
}

let toastTimer;
function toast(msg) {
  $toast.textContent = msg;
  $toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $toast.hidden = true; }, 3000);
}

const WEEKDAYS = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
function defaultTitle(date) {
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) return date;
  return `${WEEKDAYS[d.getDay()]} ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function handleError(err) {
  console.error(err);
  const msg = String(err?.code ?? err?.message ?? err);
  toast(msg.includes('permission')
    ? 'Không có quyền thực hiện (đội hình đã khóa hoặc tài khoản chưa được cấp quyền)'
    : `Có lỗi: ${msg}`);
}

// ---------- lưu ----------
function setStatus(text) {
  const s = document.getElementById('save-status');
  if (s) s.textContent = text;
}

/** Áp kết quả một thao tác: cập nhật màn hình ngay rồi lưu patch. */
function run(result) {
  if (result.error) toast(result.error);
  if (!result.patch || Object.keys(result.patch).length === 0) return;
  const prev = state.match;
  state.match = result.match;
  refreshEditor();
  const id = state.matchId;
  const done = state.saves.begin(id);
  setStatus('Đang lưu…');
  state.store.updateMatch(id, result.patch)
    .then(() => { if (done() && id === state.matchId) { setStatus('Đã lưu'); applyLatestRemote(); } })
    .catch((e) => {
      if (done() && id === state.matchId) {
        if (state.latestRemote && state.latestRemote.id === id) applyLatestRemote();
        else { state.match = prev; if (!isDragging()) refreshEditor(); }
      }
      if (id === state.matchId) setStatus('Lỗi lưu');
      handleError(e);
    });
}

/** Khi đã lưu xong hết, nhận bản mới nhất từ server (có thể chứa thay đổi của người kia). */
function applyLatestRemote() {
  if (!state.latestRemote || state.latestRemote.id !== state.matchId) return;
  state.match = state.latestRemote;
  state.latestRemote = null;
  if (!isDragging()) refreshEditor();
}

// ---------- điều hướng ----------
function syncNav(activeKey) {
  document.querySelectorAll('#nav a[data-nav]').forEach(a => {
    a.classList.toggle('active', a.dataset.nav === activeKey);
  });
}

function route() {
  closeSheet();
  if (state.unsubMatch) { state.unsubMatch(); state.unsubMatch = null; }
  state.match = null; state.matchId = null; state.pitch = null; state.latestRemote = null;
  const hash = location.hash || '#/';
  const m = hash.match(/^#\/match\/(.+)$/);
  if (m) { syncNav('matches'); return openMatch(decodeURIComponent(m[1])); }
  if (hash === '#/players') { syncNav('players'); return renderPlayers(); }
  syncNav('matches');
  return renderMatches();
}

function renderUserBar() {
  const el = document.getElementById('user');
  const me = state.myPlayerId ? state.playersById[state.myPlayerId] : null;
  const meBtn = state.players.length
    ? h('button', { class: 'me-btn', onclick: openPlayerPickerModal, title: 'Chọn tên của bạn' },
      me ? `Bạn: ${me.name}` : 'Chọn tên bạn')
    : null;
  if (state.store.isLocal) {
    el.replaceChildren(...[meBtn, h('span', { class: 'local-pill' }, 'Chế độ thử trên máy')].filter(Boolean));
    return;
  }
  if (state.user) {
    el.replaceChildren(...[
      meBtn,
      h('span', { class: 'user-email', title: state.user.email ?? '' }, state.user.email ?? ''),
      h('button', { class: 'top-btn', onclick: () => state.store.signOut().catch(handleError) }, 'Đăng xuất'),
    ].filter(Boolean));
  } else {
    el.replaceChildren(...[
      meBtn,
      h('button', { class: 'top-btn', onclick: openLoginModal }, 'Đăng nhập (Đội trưởng)'),
    ].filter(Boolean));
  }
}

function selectMyPlayer(id) {
  state.myPlayerId = id;
  writeStorage(MY_PLAYER_KEY, id);
  writeStorage(MY_PLAYER_SKIP_KEY, null);
  renderUserBar();
  state.renderPlayerList?.();
  if (state.match && !isDragging()) refreshEditor();
}

function openPlayerPickerModal() {
  state.sheetFor = null;
  const activePlayers = state.players.filter(p => p.active);
  const grid = h('div', { class: 'picker-grid' }, ...activePlayers.map(p => h('button', {
    type: 'button',
    class: `picker-btn${p.id === state.myPlayerId ? ' active' : ''}`,
    onclick: () => {
      selectMyPlayer(p.id);
      closeSheet();
      toast(`Đã chọn: ${p.name}`);
    },
  }, p.name)));

  $sheet.replaceChildren(
    h('div', { class: 'sheet-head' },
      h('h2', {}, 'Chọn tên của bạn'),
      h('button', { type: 'button', class: 'sheet-close', 'aria-label': 'Đóng', onclick: () => { writeStorage(MY_PLAYER_SKIP_KEY, '1'); closeSheet(); } }, '×')),
    h('div', { class: 'sheet-body' },
      h('p', { class: 'muted', style: 'margin:0;font-size:13.5px' },
        'Chọn đúng tên của bạn để đánh dấu vị trí trên sân. Không cần đăng nhập, có thể đổi tên ở mục Cầu thủ.'),
      grid,
      h('div', { class: 'row' },
        state.myPlayerId ? h('button', {
          type: 'button', class: 'link',
          onclick: () => { selectMyPlayer(null); writeStorage(MY_PLAYER_SKIP_KEY, '1'); closeSheet(); },
        }, 'Bỏ chọn tên') : null,
        h('button', {
          type: 'button', style: 'margin-left:auto',
          onclick: () => { writeStorage(MY_PLAYER_SKIP_KEY, '1'); closeSheet(); },
        }, 'Để sau'))),
  );
  if (!$sheet.open) $sheet.showModal();
}

function openLoginModal() {
  state.sheetFor = null;
  const email = h('input', { type: 'email', required: true, autocomplete: 'username', placeholder: 'email@congty.com' });
  const pass = h('input', { type: 'password', required: true, autocomplete: 'current-password', placeholder: 'Nhập mật khẩu' });
  const errEl = h('p', { class: 'tag warn', hidden: true, style: 'margin:0;padding:8px 10px;border-radius:8px;font-size:13px' });
  const submit = h('button', { type: 'submit', class: 'primary' }, 'Đăng nhập');
  const form = h('form', { class: 'sheet-body' },
    h('label', {}, 'Email đội trưởng', email),
    h('label', {}, 'Mật khẩu', pass),
    errEl,
    h('div', { class: 'row', style: 'margin-top:4px' },
      h('button', { type: 'button', onclick: closeSheet }, 'Huỷ'),
      submit),
  );
  submit.style.marginLeft = 'auto';
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const em = email.value.trim();
    const pw = pass.value;
    if (!em || !pw) return;
    errEl.hidden = true;
    submit.disabled = true;
    submit.textContent = 'Đang đăng nhập…';
    try {
      await state.store.signIn(em, pw);
      closeSheet();
      toast('Đã đăng nhập');
    } catch (err) {
      const code = String(err?.code ?? err?.message ?? err);
      errEl.textContent = /invalid-credential|wrong-password|user-not-found|invalid-email/.test(code)
        ? 'Sai email hoặc mật khẩu.'
        : code.includes('too-many-requests')
          ? 'Thử sai quá nhiều lần, vui lòng đợi một lát.'
          : `Đăng nhập thất bại: ${code}`;
      errEl.hidden = false;
    } finally {
      submit.disabled = false;
      submit.textContent = 'Đăng nhập';
    }
  });
  $sheet.replaceChildren(
    h('div', { class: 'sheet-head' },
      h('h2', {}, 'Đăng nhập đội trưởng'),
      h('button', { type: 'button', class: 'sheet-close', 'aria-label': 'Đóng', onclick: closeSheet }, '×')),
    form,
  );
  if (!$sheet.open) $sheet.showModal();
  email.focus();
}

// ---------- danh sách trận ----------
function renderMatches() {
  let selectedField = 5;
  const formation = h('select');
  const btn5 = h('button', { type: 'button', class: 'active' }, 'Sân 5');
  const btn7 = h('button', { type: 'button' }, 'Sân 7');
  const fillFormations = () => {
    btn5.classList.toggle('active', selectedField === 5);
    btn7.classList.toggle('active', selectedField === 7);
    formation.replaceChildren(...getFormations(selectedField).map(f => h('option', { value: f.id }, f.name)));
  };
  btn5.addEventListener('click', () => { selectedField = 5; fillFormations(); });
  btn7.addEventListener('click', () => { selectedField = 7; fillFormations(); });
  fillFormations();

  const date = h('input', { type: 'date', value: today() });
  const title = h('input', { placeholder: defaultTitle(today()) });
  date.addEventListener('change', () => { title.placeholder = defaultTitle(date.value); });

  const make = async (fromPrev) => {
    const t = title.value.trim() || defaultTitle(date.value);
    let match;
    if (fromPrev) {
      const prev = findPreviousMatch(state.matches, selectedField);
      if (!prev) return toast(`Chưa có trận sân ${selectedField} nào để copy`);
      match = copyFromMatch(prev, { title: t, date: date.value });
    } else {
      match = createMatch({ title: t, date: date.value, field: selectedField, formationId: formation.value }, state.roleDefaults);
    }
    try {
      const id = await state.store.createMatchDoc(match);
      location.hash = `#/match/${encodeURIComponent(id)}`;
    } catch (e) { handleError(e); }
  };

  const list = h('ul', { class: 'list match-list' });
  const fillList = () => {
    const canDelete = state.store.isLocal || !!state.user;
    if (!state.matches.length) {
      list.replaceChildren(h('div', { class: 'empty-state' }, 'Chưa có trận nào. Tạo trận mới ở cột bên để bắt đầu xếp đội hình.'));
      return;
    }
    list.replaceChildren(...state.matches.map(m => h('li', { class: m.locked ? 'is-locked' : '' },
      h('a', { class: 'match-link', href: `#/match/${encodeURIComponent(m.id)}` },
        h('span', { class: 'match-title' }, m.title),
        h('span', { class: 'match-meta' },
          h('span', { class: 'tag' }, `Sân ${m.field}`),
          h('span', { class: 'tag neutral' }, getFormation(m.formationId)?.name ?? m.formationId),
          m.locked ? h('span', { class: 'tag lock' }, '🔒 Đã khóa') : null)),
      h('span', { class: 'match-date' }, m.date),
      canDelete ? h('button', {
        class: 'link danger', onclick: () => {
          if (confirm(`Xoá trận "${m.title}"?`)) state.store.deleteMatch(m.id).catch(handleError);
        },
      }, 'Xoá') : null,
    )));
  };
  fillList();
  state.renderMatchList = fillList;

  $app.replaceChildren(
    h('h1', { class: 'page-title' }, 'Lịch trận đấu'),
    h('div', { class: 'matches-layout' },
      h('div', { class: 'card create-panel' },
        h('h2', {}, 'Trận mới'),
        h('div', { class: 'stack' },
          h('div', { class: 'field-group' }, 'Loại sân', h('div', { class: 'seg' }, btn5, btn7)),
          h('label', { class: 'field-group' }, 'Sơ đồ', formation),
          h('label', { class: 'field-group' }, 'Ngày đá', date),
          h('label', { class: 'field-group' }, 'Tên trận', title),
          h('div', { class: 'form-actions' },
            h('button', { class: 'primary', onclick: () => make(false) }, 'Tạo trận'),
            h('button', { onclick: () => make(true) }, 'Copy trận trước')))),
      h('div', { class: 'card' },
        h('h2', {}, 'Các trận đã lưu'),
        list)),
  );
}

// ---------- cầu thủ ----------
function renderPlayers() {
  state.renderMatchList = null;
  const name = h('input', { placeholder: 'Tên cầu thủ (vd Long)', class: 'grow' });
  const number = h('input', { placeholder: 'Số áo', type: 'number', style: 'width:96px' });
  const add = async () => {
    const n = name.value.trim();
    if (!n) return toast('Nhập tên cầu thủ');
    const p = { name: n, active: true };
    if (number.value) p.number = Number(number.value);
    try { await state.store.savePlayer(p); name.value = ''; number.value = ''; name.focus(); } catch (e) { handleError(e); }
  };
  name.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
  const missingDefaults = () => DEFAULT_PLAYERS.filter(p => !state.playersById[p.id]);
  const seedBtn = h('button', {
    onclick: async () => {
      const toAdd = missingDefaults();
      if (!toAdd.length) return;
      try {
        await Promise.all(toAdd.map(p => state.store.savePlayer(p)));
        toast(`Đã nạp thêm ${toAdd.length} cầu thủ mặc định`);
      } catch (e) { handleError(e); }
    },
  }, 'Nạp cầu thủ mặc định');
  const syncSeedBtn = () => {
    const n = missingDefaults().length;
    seedBtn.hidden = n === 0;
    if (n) seedBtn.textContent = `Nạp thêm ${n} cầu thủ mặc định`;
  };
  const list = h('ul', { class: 'list player-list' });
  state.renderPlayerList = () => {
    syncSeedBtn();
    if (!state.players.length) {
      list.replaceChildren(h('div', { class: 'empty-state' }, 'Chưa có cầu thủ nào. Nhập tên ở trên để thêm vào danh sách đội.'));
      return;
    }
    list.replaceChildren(...state.players.map(p => {
      const input = h('input', { class: 'grow', value: p.name });
      input.addEventListener('change', () => {
        const v = input.value.trim();
        if (v) state.store.savePlayer({ id: p.id, name: v }).catch(handleError);
      });
      const num = h('input', { type: 'number', value: p.number ?? '', style: 'width:78px', placeholder: 'Số áo' });
      num.addEventListener('change', () => state.store.savePlayer({ id: p.id, number: num.value ? Number(num.value) : null }).catch(handleError));
      return h('li', {},
        h('span', { class: `jersey-badge${p.active ? '' : ' inactive'}` }, p.number != null && p.number !== '' ? `#${p.number}` : '—'),
        input,
        p.id === state.myPlayerId ? h('span', { class: 'tag me' }, 'Bạn') : null,
        num,
        h('button', { onclick: () => state.store.savePlayer({ id: p.id, active: !p.active }).catch(handleError) },
          p.active ? 'Ẩn' : 'Hiện lại'),
        p.active ? null : h('span', { class: 'tag warn' }, 'đã ẩn'));
    }));
  };
  state.renderPlayerList();
  $app.replaceChildren(
    h('h1', { class: 'page-title' }, 'Danh sách cầu thủ'),
    h('div', { class: 'card players-wrap' },
      h('div', { class: 'row', style: 'margin-bottom:14px' }, name, number, h('button', { class: 'primary', onclick: add }, 'Thêm cầu thủ'), seedBtn),
      list));
}

// ---------- sửa trận ----------
function openMatch(id) {
  state.renderMatchList = null; state.renderPlayerList = null;
  state.matchId = id;
  $app.replaceChildren(h('p', { class: 'muted center' }, 'Đang mở trận…'));
  let first = true;
  state.unsubMatch = state.store.subscribeMatch(id, (m) => {
    if (!m) { $app.replaceChildren(h('p', { class: 'center' }, 'Không tìm thấy trận. ', h('a', { href: '#/' }, 'Về danh sách'))); return; }
    if (first) { first = false; state.match = m; renderEditorShell(); }
    if (state.saves.isPending(id)) { state.latestRemote = m; return; } // chờ lưu xong rồi mới áp
    state.latestRemote = null;
    state.match = m;
    if (!isDragging()) refreshEditor();
  }, handleError);
}

function toggleLock() {
  if (!state.match) return;
  if (!state.store.isLocal && !state.user) {
    openLoginModal();
    return;
  }
  run(setLocked(state.match, !state.match.locked));
}

function renderEditorShell() {
  const m = state.match;
  const back = h('a', { class: 'back-link', href: '#/' });
  back.innerHTML = '<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M12.5 5L7.5 10L12.5 15" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  back.append('Trận đấu');
  const title = h('input', { id: 'f-title', class: 'title-input', value: m.title });
  title.addEventListener('change', () => run({ match: { ...state.match, title: title.value }, patch: { title: title.value } }));
  const date = h('input', { id: 'f-date', type: 'date', value: m.date });
  date.addEventListener('change', () => run({ match: { ...state.match, date: date.value }, patch: { date: date.value } }));
  const formation = h('select', { id: 'f-formation' },
    ...getFormations(m.field).map(f => h('option', { value: f.id }, `Sân ${m.field} (${f.name})`)));
  formation.addEventListener('change', () => run(applyFormation(state.match, formation.value, state.roleDefaults)));
  const oppToggle = h('label', { class: 'toggle-pill' },
    h('input', { id: 'f-opp', type: 'checkbox', onchange: (e) => run(setOpponentEnabled(state.match, e.target.checked)) }),
    'Đối thủ');

  const oppBar = h('div', { id: 'opp-bar', class: 'toolbar opp-bar' });
  const lockBanner = h('div', { id: 'lock-banner', class: 'lock-banner', hidden: true },
    '🔒 Đội hình đã được đội trưởng khóa — chỉ xem, không thể chỉnh sửa.');
  const pitchWrap = h('div', { class: 'pitch-wrap' });
  const roster = h('div', { class: 'roster card', id: 'roster' });

  $app.replaceChildren(
    h('div', { class: 'editor-head' },
      h('div', { class: 'toolbar' },
        back, title, date, formation,
        h('span', { id: 'save-status', class: 'save-status' }, 'Đã lưu')),
      h('div', { class: 'toolbar' },
        oppToggle,
        h('button', { id: 'btn-lock', onclick: toggleLock }, '🔒 Khóa'),
        h('button', { class: 'primary', id: 'btn-export', onclick: () => exportImage() }, 'Xuất ảnh')),
      oppBar),
    lockBanner,
    h('div', { class: 'editor' }, roster, pitchWrap),
  );
  state.pitch = mountPitch(pitchWrap, { onAction });
}

function setIfIdle(id, prop, value) {
  const e = document.getElementById(id);
  if (e && document.activeElement !== e) e[prop] = value;
}

function refreshEditor() {
  const m = state.match;
  if (!m || !state.pitch) return;
  const locked = !!m.locked;
  setIfIdle('f-title', 'value', m.title);
  setIfIdle('f-date', 'value', m.date);
  setIfIdle('f-formation', 'value', m.formationId);
  setIfIdle('f-opp', 'checked', !!m.opponent.enabled);
  for (const id of ['f-title', 'f-date', 'f-formation', 'f-opp']) {
    const el = document.getElementById(id);
    if (el) el.disabled = locked;
  }
  const banner = document.getElementById('lock-banner');
  if (banner) banner.hidden = !locked;
  const lockBtn = document.getElementById('btn-lock');
  if (lockBtn) {
    lockBtn.textContent = locked ? '🔓 Mở khóa' : '🔒 Khóa';
    lockBtn.classList.toggle('lock-active', locked);
  }
  renderOppBar();
  renderRoster();
  state.pitch.render(m, state.playersById, state.myPlayerId);
  const typing = $sheet.contains(document.activeElement) && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName);
  if (state.sheetFor && !typing) renderSheet();
}

function renderOppBar() {
  const bar = document.getElementById('opp-bar');
  const m = state.match;
  if (!m.opponent.enabled) { bar.replaceChildren(); return; }
  const locked = !!m.locked;
  const sel = h('select', { disabled: locked }, h('option', { value: '' }, 'Chọn sơ đồ đối thủ…'),
    ...getFormations(m.field).map(f => h('option', { value: f.id }, f.name)));
  sel.value = m.opponent.formationId ?? '';
  sel.addEventListener('change', () => {
    if (!sel.value) return;
    if (Object.keys(m.opponent.markers).length && !confirm('Thay toàn bộ điểm đối thủ hiện tại?')) { sel.value = m.opponent.formationId ?? ''; return; }
    run(applyOpponentFormation(state.match, sel.value));
  });
  const colors = h('div', { class: 'swatches' }, ...POSITION_COLORS.map(c => h('button', {
    class: `swatch${c === m.opponent.color ? ' on' : ''}`, style: `background:${c}`, title: 'Màu đối thủ',
    'aria-label': `Màu đối thủ ${c}`, disabled: locked, onclick: () => run(setOpponentColor(state.match, c)),
  })));
  bar.replaceChildren(
    h('span', { class: 'muted' }, 'Đối thủ:'), sel,
    h('button', {
      disabled: locked,
      onclick: () => run(addOpponentMarker(state.match, { label: `Số ${Object.keys(state.match.opponent.markers).length + 1}`, x: 0.5, y: 0.25 })),
    }, '+ Thêm người'),
    colors);
}

function renderRoster() {
  const m = state.match;
  const locked = !!m.locked;
  const root = document.getElementById('roster');
  const inMatch = new Set(Object.values(m.positions).flatMap(p => [p.starter, ...p.subs]).filter(Boolean));
  const visible = state.players
    .filter(p => p.active || m.attending.includes(p.id) || inMatch.has(p.id))
    .sort((a, b) => (a.id === state.myPlayerId ? -1 : b.id === state.myPlayerId ? 1 : 0));
  const going = m.attending.length;
  const unplaced = m.attending.filter(id => !inMatch.has(id)).length;
  const rows = visible.map(p => {
    const att = m.attending.includes(p.id);
    const isMe = p.id === state.myPlayerId;
    const count = placementCount(m, p.id);
    const cb = h('input', {
      type: 'checkbox', 'aria-label': `${p.name} có đi`, disabled: locked,
      onchange: (e) => run(setAttending(state.match, p.id, e.target.checked)),
    });
    cb.checked = att;
    const chip = h('span', { class: `rchip${att ? (count ? '' : ' unplaced') : ' off'}${locked ? ' locked' : ''}` }, p.name,
      count ? h('span', { class: 'count' }, `×${count}`) : null);
    if (att && !locked) chip.addEventListener('pointerdown', (e) => startRosterDrag(e, p.id, p.name));
    return h('div', { class: `roster-row${isMe ? ' is-me' : ''}` }, cb, chip, isMe ? h('span', { class: 'tag me' }, 'Bạn') : null);
  });
  root.replaceChildren(
    h('div', { class: 'roster-head' },
      h('h3', {}, 'Cầu thủ'),
      h('div', { class: 'row', style: 'gap:5px' },
        h('span', { class: 'tag' }, `${going} đi`),
        unplaced ? h('span', { class: 'tag lock' }, `${unplaced} chưa xếp`) : null)),
    h('p', { class: 'muted hint' }, locked
      ? 'Đội hình đã khóa — chỉ xem.'
      : 'Tick người đi, kéo tên vào sân. Kéo về đây để bỏ ra.'),
    state.players.length
      ? h('div', { class: 'roster-list' }, ...rows)
      : h('div', { class: 'empty-state' }, h('a', { href: '#/players' }, 'Thêm cầu thủ trước')),
  );
}

function onAction(a) {
  const m = state.match;
  if (m.locked && a.type !== 'openPos' && a.type !== 'openOpp') return;
  switch (a.type) {
    case 'assign': return run(assignPlayer(m, a.posKey, a.playerId));
    case 'move': return run(movePlayer(m, a.fromKey, a.toKey, a.playerId));
    case 'remove': return run(removePlayer(m, a.posKey, a.playerId));
    case 'movePos': return run(setPositionProps(m, a.posKey, { x: round(a.x), y: round(a.y) }));
    case 'moveOpp': return run(updateOpponentMarker(m, a.id, { x: round(a.x), y: round(a.y) }));
    case 'openPos': return openSheet({ kind: 'pos', key: a.posKey });
    case 'openOpp': return openSheet({ kind: 'opp', id: a.id });
  }
}
const round = (v) => Math.round(v * 1000) / 1000;

// ---------- bảng chi tiết ----------
function openSheet(target) {
  state.sheetFor = target;
  renderSheet();
  if (!$sheet.open) $sheet.showModal();
}
function closeSheet() {
  state.sheetFor = null;
  if ($sheet.open) $sheet.close();
}
$sheet.addEventListener('close', () => { state.sheetFor = null; });
$sheet.addEventListener('click', (e) => { if (e.target === $sheet) closeSheet(); });

function renderSheet() {
  const t = state.sheetFor;
  const m = state.match;
  if (!t || !m) return;
  const locked = !!m.locked;
  if (t.kind === 'opp') {
    const mk = m.opponent.markers[t.id];
    if (!mk) return closeSheet();
    const label = h('input', { value: mk.label, disabled: locked });
    label.addEventListener('change', () => run(updateOpponentMarker(state.match, t.id, { label: label.value.trim() || mk.label })));
    $sheet.replaceChildren(
      h('div', { class: 'sheet-head' },
        h('span', { class: 'sheet-token', style: `background:${m.opponent.color};color:#fff` }, 'Đ'),
        h('h2', {}, 'Cầu thủ đối thủ'),
        h('button', { class: 'sheet-close', 'aria-label': 'Đóng', onclick: closeSheet }, '×')),
      h('div', { class: 'sheet-body' },
        h('label', {}, 'Nhãn (vd Số 10, Cao to, Chân trái)', label),
        h('div', { class: 'row' },
          locked ? null : h('button', { class: 'danger', onclick: () => { run(removeOpponentMarker(state.match, t.id)); closeSheet(); } }, 'Xoá người này'),
          h('button', { class: 'primary', onclick: closeSheet, style: 'margin-left:auto' }, 'Xong'))));
    return;
  }

  const p = m.positions[t.key];
  if (!p) return closeSheet();
  const keep = document.activeElement && $sheet.contains(document.activeElement) ? document.activeElement.dataset.field : null;
  const name = (id) => state.playersById[id]?.name ?? '?';

  const label = h('input', { value: p.label, 'data-field': 'label', disabled: locked });
  label.addEventListener('change', () => run(setPositionProps(state.match, t.key, { label: label.value.trim() || p.label })));
  const role = h('textarea', { 'data-field': 'role', disabled: locked });
  role.value = p.role;
  role.addEventListener('change', () => run(setPositionProps(state.match, t.key, { role: role.value })));
  const saveDefault = locked ? null : h('button', {
    class: 'link', onclick: async () => {
      try {
        await state.store.saveRoleDefault(m.formationId, t.key, role.value);
        (state.roleDefaults[m.formationId] ??= {})[t.key] = role.value;
        toast('Đã lưu làm mặc định cho sơ đồ này');
      } catch (e) { handleError(e); }
    },
  }, 'Lưu làm mặc định cho sơ đồ này');

  const swatches = h('div', { class: 'swatches' }, ...POSITION_COLORS.map(c => h('button', {
    class: `swatch${c === p.color ? ' on' : ''}`, style: `background:${c}`, 'aria-label': `Màu ${c}`,
    disabled: locked, onclick: () => run(setPositionProps(state.match, t.key, { color: c })),
  })));

  const people = h('ul', { class: 'list people' });
  const rows = [];
  if (p.starter) rows.push(h('li', {},
    h('span', { class: 'grow' }, h('b', {}, name(p.starter)), ' ', h('span', { class: 'tag' }, 'đá chính'),
      m.attending.includes(p.starter) ? null : h('span', { class: 'tag warn' }, 'không đi')),
    locked ? null : h('button', { class: 'link danger', onclick: () => run(removePlayer(state.match, t.key, p.starter)) }, 'Bỏ')));
  p.subs.forEach((id, i) => rows.push(h('li', {},
    h('span', { class: 'grow' }, name(id), ' ', h('span', { class: 'tag' }, `dự bị ${i + 1}`),
      m.attending.includes(id) ? null : h('span', { class: 'tag warn' }, 'không đi')),
    locked ? null : h('button', { class: 'link', onclick: () => run(makeStarter(state.match, t.key, id)) }, 'Đá chính'),
    !locked && i > 0 ? h('button', { class: 'link', 'aria-label': 'Lên', onclick: () => run(setSubs(state.match, t.key, swap(p.subs, i, i - 1))) }, '↑') : null,
    !locked && i < p.subs.length - 1 ? h('button', { class: 'link', 'aria-label': 'Xuống', onclick: () => run(setSubs(state.match, t.key, swap(p.subs, i, i + 1))) }, '↓') : null,
    locked ? null : h('button', { class: 'link danger', onclick: () => run(removePlayer(state.match, t.key, id)) }, 'Bỏ'))));
  people.replaceChildren(...(rows.length ? rows : [h('li', { class: 'muted' }, 'Chưa có ai.')]));

  const candidates = state.players.filter(pl => m.attending.includes(pl.id) && pl.id !== p.starter && !p.subs.includes(pl.id));
  const addSel = locked ? null : h('select', {}, h('option', { value: '' }, '+ Thêm người vào vị trí này…'),
    ...candidates.map(pl => h('option', { value: pl.id }, `${pl.name}${placementCount(m, pl.id) ? ` (×${placementCount(m, pl.id)})` : ''}`)));
  addSel?.addEventListener('change', () => { if (addSel.value) run(assignPlayer(state.match, t.key, addSel.value)); });

  let markSel = null;
  if (m.opponent.enabled) {
    markSel = h('select', { disabled: locked }, h('option', { value: '' }, 'Không kèm ai'),
      ...Object.entries(m.opponent.markers).map(([id, mk]) => h('option', { value: id }, mk.label)));
    markSel.value = p.marks && m.opponent.markers[p.marks] ? p.marks : '';
    markSel.addEventListener('change', () => run(setMark(state.match, t.key, markSel.value || null)));
  }

  $sheet.replaceChildren(
    h('div', { class: 'sheet-head' },
      h('span', { class: 'sheet-token', style: `background:${p.color};color:${textColorFor(p.color)}` }, p.label),
      h('h2', {}, `Vị trí ${p.label}${locked ? ' (đã khóa)' : ''}`),
      h('button', { class: 'sheet-close', 'aria-label': 'Đóng', onclick: closeSheet }, '×')),
    h('div', { class: 'sheet-body' },
      h('label', {}, 'Ký hiệu', label),
      h('label', {}, 'Nhiệm vụ', role), saveDefault,
      h('div', {}, h('div', { class: 'muted', style: 'font-size:13px;font-weight:600;margin-bottom:6px' }, 'Màu'), swatches),
      h('div', {}, h('div', { class: 'muted', style: 'font-size:13px;font-weight:600;margin-bottom:4px' }, 'Người ở vị trí này'), people, addSel),
      markSel ? h('label', {}, 'Kèm người', markSel) : null,
      h('div', { class: 'row' }, h('button', { class: 'primary', onclick: closeSheet, style: 'margin-left:auto' }, 'Xong')),
    ));
  if (keep) $sheet.querySelector(`[data-field="${keep}"]`)?.focus();
}
const swap = (arr, i, j) => { const a = [...arr]; [a[i], a[j]] = [a[j], a[i]]; return a; };

// ---------- xuất ảnh ----------
async function exportImage() {
  const m = state.match;
  if (!m) return;
  const btn = document.getElementById('btn-export');
  btn.disabled = true;
  toast('Đang tạo ảnh…');
  try {
    const layout = computeExportLayout(m, state.playersById, getFormation(m.formationId)?.name ?? '');
    const blob = await renderExportPNG(layout);
    await shareOrDownload(blob, `doi-hinh-san${m.field}-${m.date}.png`);
    toast('Đã tạo ảnh');
  } catch (e) { handleError(e); } finally { btn.disabled = false; }
}

// ---------- khởi động ----------
async function main() {
  try {
    state.store = await getStore();
  } catch (e) { handleError(e); return; }
  document.getElementById('nav').hidden = false;
  state.store.subscribePlayers((ps) => {
    if (ps.length === 0 && !state.seededPlayers) {
      state.seededPlayers = true;
      Promise.all(DEFAULT_PLAYERS.map(p => state.store.savePlayer(p))).catch(handleError);
      return;
    }
    state.players = ps;
    state.playersById = Object.fromEntries(ps.map(p => [p.id, p]));
    renderUserBar();
    state.renderPlayerList?.();
    if (state.match && !isDragging()) refreshEditor();
    if (!state.promptedIdentity && ps.length > 0) {
      state.promptedIdentity = true;
      const validMe = state.myPlayerId && state.playersById[state.myPlayerId];
      if (!validMe && !readStorage(MY_PLAYER_SKIP_KEY)) openPlayerPickerModal();
    }
  }, handleError);
  state.store.subscribeMatches((ms) => { state.matches = ms; state.renderMatchList?.(); }, handleError);
  state.store.getRoleDefaults().then((d) => { state.roleDefaults = d; }).catch(handleError);

  state.store.onAuth((user) => {
    state.user = user;
    renderUserBar();
    state.renderMatchList?.();
    if (state.match && !isDragging()) refreshEditor();
  });
  window.addEventListener('hashchange', route);
  route();
}
main();
