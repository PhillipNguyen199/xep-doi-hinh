// Vẽ sân và xử lý kéo thả (chuột + cảm ứng) bằng Pointer Events.
import { textColorFor } from './formations.js';
import { toDisplayY, fromDisplayY } from './opponent.js';

const DRAG_THRESHOLD = 6;
let active = null; // { onAction, pitchEl, rosterEl }
let drag = null;   // trạng thái kéo hiện tại

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

export function isDragging() { return drag !== null && drag.moved; }

/** Bắt đầu kéo một cầu thủ từ danh sách (gọi trong pointerdown). */
export function startRosterDrag(event, playerId, name) {
  begin(event, { kind: 'player', playerId, fromKey: null, name });
}

function begin(event, info) {
  if (!active || event.button > 0) return;
  event.preventDefault();
  drag = { ...info, startX: event.clientX, startY: event.clientY, moved: false, ghost: null, source: event.currentTarget };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp, { once: true });
  window.addEventListener('pointercancel', cancel, { once: true });
}

function pitchCoords(e) {
  const r = active.pitchEl.getBoundingClientRect();
  return {
    x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
    y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
  };
}

function dropTarget(e) {
  const hit = document.elementFromPoint(e.clientX, e.clientY);
  if (!hit) return null;
  const pos = hit.closest('.pos');
  if (pos && active.pitchEl.contains(pos)) return { type: 'pos', key: pos.dataset.key, node: pos };
  const roster = hit.closest('.roster');
  if (roster) return { type: 'roster', node: roster };
  return null;
}

function clearHover() {
  document.querySelectorAll('.drop-hover').forEach(n => n.classList.remove('drop-hover'));
}

function onMove(e) {
  if (!drag) return;
  if (!drag.moved) {
    if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < DRAG_THRESHOLD) return;
    drag.moved = true;
    if (drag.kind === 'player') {
      drag.ghost = el('div', 'ghost', drag.name);
      document.body.appendChild(drag.ghost);
    }
  }
  // Tự cuộn khi kéo gần mép màn hình (điện thoại không thấy cùng lúc sân và danh sách)
  const EDGE = 70;
  if (e.clientY < EDGE) window.scrollBy(0, -14);
  else if (e.clientY > window.innerHeight - EDGE) window.scrollBy(0, 14);
  if (drag.kind === 'player') {
    drag.ghost.style.left = `${e.clientX}px`;
    drag.ghost.style.top = `${e.clientY}px`;
    clearHover();
    const t = dropTarget(e);
    if (t && (t.type === 'pos' || drag.fromKey)) t.node.classList.add('drop-hover');
  } else {
    const { x, y } = pitchCoords(e);
    drag.node.style.left = `${x * 100}%`;
    drag.node.style.top = `${y * 100}%`;
  }
}

function finish() {
  window.removeEventListener('pointermove', onMove);
  window.removeEventListener('pointercancel', cancel);
  drag?.ghost?.remove();
  clearHover();
  drag = null;
}

function cancel() {
  const node = drag?.node; const orig = drag?.orig;
  if (node && orig) { node.style.left = orig.left; node.style.top = orig.top; }
  finish();
}

function onUp(e) {
  const d = drag;
  if (!d) return;
  const emit = active.onAction;
  if (!d.moved) {
    finish();
    if (d.kind === 'player' && d.fromKey) emit({ type: 'openPos', posKey: d.fromKey });
    if (d.kind === 'pos') emit({ type: 'openPos', posKey: d.key });
    if (d.kind === 'opp') emit({ type: 'openOpp', id: d.id });
    return;
  }
  if (d.kind === 'player') {
    const t = dropTarget(e);
    finish();
    if (t?.type === 'pos') {
      if (d.fromKey) emit({ type: 'move', fromKey: d.fromKey, toKey: t.key, playerId: d.playerId });
      else emit({ type: 'assign', posKey: t.key, playerId: d.playerId });
    } else if (t?.type === 'roster' && d.fromKey) {
      emit({ type: 'remove', posKey: d.fromKey, playerId: d.playerId });
    }
    return;
  }
  const r = active.pitchEl.getBoundingClientRect();
  const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  if (!inside) { cancel(); return; }
  const { x, y } = pitchCoords(e);
  finish();
  if (d.kind === 'pos') emit({ type: 'movePos', posKey: d.key, x, y: fromDisplayY(y, d.oppOn) });
  else emit({ type: 'moveOpp', id: d.id, x, y });
}

/**
 * @param {HTMLElement} container
 * @param {{ onAction:(a)=>void, rosterEl?:HTMLElement }} opts
 */
export function mountPitch(container, { onAction }) {
  const frame = el('div', 'pitch-frame');
  const pitchEl = el('div', 'pitch');
  frame.appendChild(pitchEl);
  container.replaceChildren(frame);
  active = { onAction, pitchEl };

  function render(match, playersById, myPlayerId = null) {
    const oppOn = !!match.opponent?.enabled;
    const locked = !!match.locked;
    const present = (id) => match.attending.includes(id);
    pitchEl.classList.toggle('locked', locked);
    pitchEl.replaceChildren(
      el('div', 'ln mid'),
      el('div', 'ln circle'),
      el('div', 'ln spot-mid'),
      el('div', 'ln box-top'),
      el('div', 'ln box-bot'),
      el('div', 'ln goal-top'),
      el('div', 'ln goal-bot'),
      el('div', 'ln pen-top'),
      el('div', 'ln pen-bot'),
      el('div', 'ln corner c-tl'),
      el('div', 'ln corner c-tr'),
      el('div', 'ln corner c-bl'),
      el('div', 'ln corner c-br'),
    );

    // Đường kèm người
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', 'marks');
    svg.setAttribute('viewBox', '0 0 100 135');
    svg.setAttribute('preserveAspectRatio', 'none');
    if (oppOn) {
      for (const p of Object.values(match.positions)) {
        const mk = p.marks ? match.opponent.markers[p.marks] : null;
        if (!mk) continue;
        const line = document.createElementNS(svgNS, 'line');
        line.setAttribute('x1', p.x * 100); line.setAttribute('y1', toDisplayY(p.y, true) * 135);
        line.setAttribute('x2', mk.x * 100); line.setAttribute('y2', mk.y * 135);
        line.setAttribute('stroke', 'rgba(255,255,255,.85)');
        line.setAttribute('stroke-width', '0.6');
        line.setAttribute('stroke-dasharray', '2 1.6');
        svg.appendChild(line);
      }
    }
    pitchEl.appendChild(svg);

    // Đối thủ
    if (oppOn) {
      for (const [id, mk] of Object.entries(match.opponent.markers)) {
        const node = el('div', 'opp');
        node.style.left = `${mk.x * 100}%`;
        node.style.top = `${mk.y * 100}%`;
        const dot = el('div', 'odot');
        dot.style.background = match.opponent.color;
        node.append(dot, el('div', 'olabel', mk.label));
        if (locked) {
          node.addEventListener('click', () => onAction({ type: 'openOpp', id }));
        } else {
          node.addEventListener('pointerdown', (e) => {
            begin(e, { kind: 'opp', id, node, orig: { left: node.style.left, top: node.style.top } });
          });
        }
        pitchEl.appendChild(node);
      }
    }

    // Vị trí đội mình
    for (const [key, p] of Object.entries(match.positions)) {
      const dy = toDisplayY(p.y, oppOn);
      const node = el('div', dy > 0.85 ? (p.x > 0.6 ? 'pos side to-left' : 'pos side') : 'pos');
      node.dataset.key = key;
      node.style.left = `${p.x * 100}%`;
      node.style.top = `${dy * 100}%`;
      const dot = el('div', 'dot', p.label);
      dot.style.background = p.color;
      dot.style.color = textColorFor(p.color);
      if (locked) {
        dot.addEventListener('click', () => onAction({ type: 'openPos', posKey: key }));
      } else {
        dot.addEventListener('pointerdown', (e) => {
          begin(e, { kind: 'pos', key, node, oppOn, orig: { left: node.style.left, top: node.style.top } });
        });
      }
      node.appendChild(dot);

      const chip = (id, cls) => {
        const name = playersById[id]?.name ?? '?';
        const c = el('span', `chip ${cls}${present(id) ? '' : ' absent'}${id === myPlayerId ? ' me' : ''}`, name);
        if (locked) {
          c.addEventListener('click', () => onAction({ type: 'openPos', posKey: key }));
        } else {
          c.addEventListener('pointerdown', (e) => begin(e, { kind: 'player', playerId: id, fromKey: key, name }));
        }
        return c;
      };
      if (p.starter) node.appendChild(chip(p.starter, 'starter'));
      else node.appendChild(el('div', 'empty', locked ? 'trống' : 'kéo người vào'));
      if (p.subs.length) {
        const subs = el('div', 'subs', 'dự bị: ');
        p.subs.forEach((id, i) => {
          if (i) subs.append(', ');
          subs.appendChild(chip(id, ''));
        });
        node.appendChild(subs);
      }
      pitchEl.appendChild(node);
    }
  }

  return { render };
}
