// Vẽ ảnh đội hình (mẫu A) ra PNG bằng Canvas, rồi chia sẻ hoặc tải về.
import { textColorFor } from './formations.js';
import { placeLabels, DIMS } from './labelLayout.js';

const W = 1080;
const M = 48;
const PITCH_W = W - 2 * M;           // 984
const PITCH_H = Math.round(PITCH_W * 1.35); // 1328
const FONT = '"Be Vietnam Pro", "Segoe UI", Roboto, Arial, sans-serif';
const GREEN = '#3B6D11';
const LINE = '#C0DD97';
const ROLE_SIZE = 34;
const ROLE_LH = 48;

const font = (weight, size) => `${weight} ${size}px ${FONT}`;

/** Một dòng nhiệm vụ: phần trước ": " đầu tiên in đậm. Trả về các dòng gồm các đoạn {text, bold, x}. */
function layoutRole(ctx, line, maxWidth) {
  const i = line.indexOf(': ');
  const tokens = [];
  const push = (s, bold) => s.split(/(\s+)/).filter(Boolean).forEach(t => tokens.push({ t, bold }));
  if (i >= 0) { push(line.slice(0, i + 1), true); push(line.slice(i + 1), false); } else push(line, false);
  const rows = [[]];
  let x = 0;
  for (const tok of tokens) {
    ctx.font = font(tok.bold ? 700 : 400, ROLE_SIZE);
    const w = ctx.measureText(tok.t).width;
    if (/^\s+$/.test(tok.t)) {
      if (x > 0) { rows.at(-1).push({ text: ' ', bold: tok.bold, x }); x += w; }
      continue;
    }
    if (x + w > maxWidth && x > 0) { rows.push([]); x = 0; }
    rows.at(-1).push({ text: tok.t, bold: tok.bold, x });
    x += w;
  }
  return rows;
}

function shadowText(ctx, text, x, y) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.65)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawPitch(ctx, top) {
  ctx.fillStyle = GREEN;
  ctx.beginPath();
  ctx.roundRect(M, top, PITCH_W, PITCH_H, 16);
  ctx.fill();
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 4;
  ctx.stroke();
  const midY = top + PITCH_H / 2;
  ctx.beginPath(); ctx.moveTo(M, midY); ctx.lineTo(M + PITCH_W, midY); ctx.stroke();
  ctx.beginPath(); ctx.arc(W / 2, midY, PITCH_W * 0.13, 0, Math.PI * 2); ctx.stroke();
  const bw = PITCH_W * 0.5, bh = PITCH_H * 0.14;
  ctx.strokeRect(W / 2 - bw / 2, top, bw, bh);
  ctx.strokeRect(W / 2 - bw / 2, top + PITCH_H - bh, bw, bh);
}

/** @param {ReturnType<import('./exportLayout.js').computeExportLayout>} layout @returns {Promise<Blob>} */
export async function renderExportPNG(layout) {
  if (document.fonts?.load) {
    await Promise.all([document.fonts.load(font(400, 28)), document.fonts.load(font(700, 32))]).catch(() => {});
  }
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = 10;
  let ctx = canvas.getContext('2d');

  // Đo trước phần nhiệm vụ để biết chiều cao ảnh
  const roleRows = layout.roleLines.map(l => layoutRole(ctx, l, PITCH_W));
  const pitchTop = M + 80;
  const rolesTop = pitchTop + PITCH_H + 56;
  const rolesHeight = 60 + roleRows.reduce((s, rows) => s + rows.length * ROLE_LH + 12, 0);
  canvas.height = rolesTop + rolesHeight + M;
  ctx = canvas.getContext('2d');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, canvas.height);

  // Tiêu đề
  ctx.fillStyle = '#173404';
  ctx.font = font(700, 46);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillText(layout.title, M, M + 46);

  drawPitch(ctx, pitchTop);
  const px = (x) => M + x * PITCH_W;
  const py = (y) => pitchTop + y * PITCH_H;

  // Đường kèm người
  ctx.save();
  ctx.setLineDash([12, 10]);
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(255,255,255,.8)';
  for (const l of layout.markLines) {
    ctx.beginPath(); ctx.moveTo(px(l.from.x), py(l.from.y)); ctx.lineTo(px(l.to.x), py(l.to.y)); ctx.stroke();
  }
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // Đối thủ
  if (layout.opponent) {
    for (const mk of layout.opponent.markers) {
      const x = px(mk.x), y = py(mk.y);
      ctx.beginPath(); ctx.arc(x, y, 30, 0, Math.PI * 2);
      ctx.fillStyle = layout.opponent.color; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.stroke();
      ctx.font = font(600, 28); ctx.fillStyle = '#FFFFFF';
      shadowText(ctx, mk.label, x, y + 30 + 32);
    }
  }

  // Đội mình: vẽ chấm trước, rồi chữ theo chỗ đặt đã tính để không đè nhau
  const R = DIMS.R;
  for (const p of layout.positions) {
    const x = px(p.x), y = py(p.y);
    ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2);
    ctx.fillStyle = p.color; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.stroke();
    ctx.fillStyle = textColorFor(p.color);
    ctx.font = font(700, 26);
    ctx.textBaseline = 'middle';
    ctx.fillText(p.label, x, y + 1);
    ctx.textBaseline = 'alphabetic';
  }
  const measure = (text, size, bold) => { ctx.font = font(bold ? 700 : 400, size); return ctx.measureText(text).width; };
  for (const l of placeLabels(layout, measure)) {
    ctx.textAlign = l.align;
    ctx.font = font(700, l.name.size);
    ctx.fillStyle = '#FFFFFF';
    shadowText(ctx, l.name.text, M + l.name.x, pitchTop + l.name.y);
    ctx.font = font(400, DIMS.SUB);
    ctx.fillStyle = LINE;
    for (const sub of l.subs) shadowText(ctx, sub.text, M + sub.x, pitchTop + sub.y);
  }
  ctx.textAlign = 'center';

  // Nhiệm vụ
  ctx.textAlign = 'left';
  ctx.fillStyle = '#173404';
  ctx.font = font(700, 38);
  ctx.fillText('Nhiệm vụ', M, rolesTop + 38);
  let y = rolesTop + 60 + ROLE_SIZE;
  ctx.fillStyle = '#1f1f1d';
  for (const rows of roleRows) {
    for (const row of rows) {
      for (const seg of row) {
        ctx.font = font(seg.bold ? 700 : 400, ROLE_SIZE);
        ctx.fillText(seg.text, M + seg.x, y);
      }
      y += ROLE_LH;
    }
    y += 12;
  }

  return new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Không tạo được ảnh'))), 'image/png'));
}

/** Điện thoại: mở bảng chia sẻ (gửi thẳng Zalo). Máy tính hoặc không hỗ trợ: tải file về. */
export async function shareOrDownload(blob, filename) {
  const file = new File([blob], filename, { type: 'image/png' });
  const touch = globalThis.matchMedia?.('(pointer: coarse)').matches;
  if (touch && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: filename }); return; } catch (e) {
      if (e?.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
