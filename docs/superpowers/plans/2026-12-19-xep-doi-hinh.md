# Xếp đội hình — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Web tĩnh (GitHub Pages + Firebase) cho 2 người xếp đội hình sân 5/sân 7, kéo thả cầu thủ, thêm đối thủ/kèm người, xuất ảnh PNG mẫu A để gửi Zalo.

**Architecture:** Logic thuần (sơ đồ, thao tác đội hình, đối thủ, bố cục ảnh) nằm trong các module ES không phụ thuộc DOM/Firebase và được test bằng `node --test`. Mỗi thao tác trả về `{ match, patch }`; `patch` là cập nhật theo đường dẫn trường, được `store` chuyển thành `updateDoc` của Firestore (hoặc ghi vào bộ nhớ trình duyệt khi chưa cấu hình Firebase). UI là JS thuần với Pointer Events; ảnh được vẽ bằng Canvas.

**Tech Stack:** HTML/CSS/JS thuần (ES modules, không build) · Firebase JS SDK v10 qua CDN `https://www.gstatic.com/firebasejs/10.12.2/` (firebase-app, firebase-auth, firebase-firestore) · font Be Vietnam Pro (Google Fonts) · Node 24 `node --test` cho test.

**Spec:** `docs/superpowers/specs/2026-12-19-xep-doi-hinh-design.md`

## Global Constraints

- Toàn bộ chữ giao diện và ảnh bằng tiếng Việt có dấu.
- Không bước build, không dependency npm; `package.json` chỉ có `"type": "module"` và script `test`.
- Repo public: không commit email thật hay bí mật; `js/config.js` chứa cấu hình Firebase web (công khai được) và để trống sẵn.
- Chỉ 2 email trong `firestore.rules` được đọc/ghi; dữ liệu nằm dưới `teams/main/...`.
- Toạ độ vị trí: `x, y` trong khoảng 0–1, `y = 0` là khung thành đối phương (phía trên), `y = 1` là khung thành nhà.
- Một người **đá chính tối đa 1 vị trí**, làm dự bị ở bao nhiêu vị trí cũng được.
- Bảng màu vị trí (8 màu, mặc định `#FFFFFF`): `#FFFFFF #FAC775 #EF9F27 #E24B4A #378ADD #7F77DD #ED93B1 #2C2C2A`. Màu đối thủ mặc định `#E24B4A`.
- Ảnh xuất rộng 1080px; tên đá chính ≥ 32px; dùng Be Vietnam Pro, chờ `document.fonts.load` trước khi vẽ.
- Kéo thả bằng Pointer Events, phần sân có `touch-action: none`.
- Lưu tự động sau mỗi thao tác; hiển thị "Đang lưu…" / "Đã lưu".

## Review Focus

1. **Người đá chính không đi trận này**: ảnh xuất đưa người dự bị đầu tiên *có đi* lên làm đá chính; không còn ai thì ghi "—". (Task 4)
2. **Tên dài / nhiều dự bị** (vd 4 dự bị, tên "Nguyễn Văn Phúc"): chữ trong ảnh xuống dòng, không đè lên vị trí khác hay tràn khỏi ảnh. (Task 4 giới hạn dòng, Task 7 kiểm tra bằng mắt)
3. **Xoá điểm đối thủ đang bị kèm**: mọi `marks` trỏ tới điểm đó trở về `null`, ảnh không vẽ đường kèm mồ côi. (Task 3)
4. **Cầu thủ bị ẩn/xoá nhưng vẫn có trong trận cũ**: mở trận cũ không lỗi; ảnh bỏ qua id không tìm thấy. (Task 4)
5. **Kéo trên điện thoại**: trang không cuộn khi kéo; thả ra ngoài sân/danh sách thì không đổi gì. (Task 6, kiểm tra tay)

---

## File Structure

```
index.html              khung trang, nạp font + js/app.js
css/app.css             giao diện (mobile: sân trên, danh sách dưới)
js/config.js            firebaseConfig (để trống) + TEAM_ID = 'main'
js/formations.js        8 sơ đồ mẫu + bảng màu
js/lineup.js            thao tác đội hình trên một match (thuần)
js/opponent.js          đối thủ, kèm người, đổi toạ độ hiển thị (thuần)
js/exportLayout.js      tính nội dung ảnh xuất (thuần)
js/patch.js             chuyển patch → Firestore update (thuần, nhận adapter)
js/store.js             chọn store: Firebase hoặc bộ nhớ trình duyệt
js/store-firebase.js    auth Google + Firestore
js/store-local.js       cùng giao diện, lưu localStorage (dùng khi chưa có Firebase)
js/pitch.js             vẽ sân + kéo thả (DOM)
js/exportCanvas.js      vẽ PNG + chia sẻ/tải về (DOM)
js/app.js               màn hình: đăng nhập, danh sách trận, cầu thủ, sửa trận
firestore.rules
HUONG-DAN.md            hướng dẫn cài đặt Firebase + GitHub Pages (tiếng Việt)
package.json
tests/*.test.js
```

### Kiểu dữ liệu dùng chung (JSDoc trong `js/lineup.js`)

```js
/** @typedef {{ label:string, x:number, y:number, color:string, role:string,
 *   starter:string|null, subs:string[], marks:string|null }} Position */
/** @typedef {{ id?:string, title:string, date:string, field:5|7, formationId:string,
 *   attending:string[], positions:Record<string,Position>,
 *   opponent:{ enabled:boolean, color:string, formationId:string|null,
 *     markers:Record<string,{label:string,x:number,y:number}> } }} Match */
/** Patch: Record<fieldPath, value | {op:'union'|'remove', values:any[]} | {op:'delete'}> */
/** @typedef {{ match:Match, patch:Object, error?:string }} OpResult */
```

---

### Task 1: Dự án + sơ đồ mẫu

**Files:**
- Create: `package.json`, `.gitignore`, `js/formations.js`, `tests/formations.test.js`

**Interfaces:**
- Produces: `FORMATIONS: Formation[]`, `getFormations(field: 5|7): Formation[]`, `getFormation(id: string): Formation|undefined`, `POSITION_COLORS: string[]`, `DEFAULT_COLOR = '#FFFFFF'`, `OPPONENT_COLOR = '#E24B4A'`.
  `Formation = { id: string, field: 5|7, name: string, positions: {key, label, x, y, role}[] }`, `key === label`, id dạng `'5-1-2-1'`, `'7-2-3-1'`.

- [ ] **Step 1:** `git init`; `package.json` = `{"name":"xep-doi-hinh","private":true,"type":"module","scripts":{"test":"node --test tests/"}}`; `.gitignore` gồm `node_modules/`, `.superpowers/`.
- [ ] **Step 2: Viết test thất bại** `tests/formations.test.js`:
  - `getFormations(5)` trả đúng tên `['1-2-1','2-2','2-1-1','3-1']`; `getFormations(7)` trả `['2-3-1','3-2-1','2-1-2-1','3-1-2']`.
  - Mọi sơ đồ sân 5 có 5 vị trí, sân 7 có 7; mỗi sơ đồ có đúng một `TM`; `key` không trùng trong một sơ đồ.
  - Mọi `x, y` trong [0,1]; mọi `role` khác rỗng và ≤ 90 ký tự.
  - `POSITION_COLORS` bằng đúng mảng 8 màu ở Global Constraints.
- [ ] **Step 3:** `node --test tests/` → FAIL (module không tồn tại).
- [ ] **Step 4: Viết `js/formations.js`** với các vị trí và toạ độ sau (role do người làm viết, 1–2 câu ngắn kiểu bóng đá phong trào):

| Sơ đồ | Vị trí (label: x, y) |
|---|---|
| 5 · 1-2-1 | TM .5,.9 · HV .5,.68 · CT .2,.47 · CP .8,.47 · TĐ .5,.15 |
| 5 · 2-2 | TM .5,.9 · HVT .3,.68 · HVP .7,.68 · TĐT .3,.3 · TĐP .7,.3 |
| 5 · 2-1-1 | TM .5,.9 · HVT .3,.7 · HVP .7,.7 · TV .5,.47 · TĐ .5,.18 |
| 5 · 3-1 | TM .5,.9 · HVT .2,.65 · HV .5,.7 · HVP .8,.65 · TĐ .5,.25 |
| 7 · 2-3-1 | TM .5,.92 · HVT .32,.74 · HVP .68,.74 · CT .15,.48 · TV .5,.5 · CP .85,.48 · TĐ .5,.17 |
| 7 · 3-2-1 | TM .5,.92 · HVT .2,.72 · HV .5,.76 · HVP .8,.72 · TVT .33,.48 · TVP .67,.48 · TĐ .5,.17 |
| 7 · 2-1-2-1 | TM .5,.92 · HVT .32,.74 · HVP .68,.74 · TVPN .5,.6 · CT .2,.4 · CP .8,.4 · TĐ .5,.17 |
| 7 · 3-1-2 | TM .5,.92 · HVT .2,.72 · HV .5,.76 · HVP .8,.72 · TV .5,.5 · TĐT .32,.2 · TĐP .68,.2 |

- [ ] **Step 5:** `node --test tests/` → PASS.
- [ ] **Step 6:** Commit `feat: sơ đồ mẫu sân 5 và sân 7`.

---

### Task 2: Thao tác đội hình (`js/lineup.js`)

**Files:**
- Create: `js/lineup.js`, `tests/lineup.test.js`

**Interfaces:**
- Consumes: `getFormation`, `DEFAULT_COLOR`, `OPPONENT_COLOR` (Task 1).
- Produces (mọi hàm không sửa `match` đầu vào; trả `OpResult`, trừ khi ghi khác):
  - `createMatch({title, date, field, formationId}, roleDefaults = {}): Match` — `roleDefaults: Record<formationId, Record<posKey, string>>`.
  - `applyFormation(match, formationId, roleDefaults = {}): OpResult`
  - `assignPlayer(match, posKey, playerId): OpResult`
  - `removePlayer(match, posKey, playerId): OpResult`
  - `movePlayer(match, fromKey, toKey, playerId): OpResult`
  - `makeStarter(match, posKey, playerId): OpResult`
  - `setSubs(match, posKey, subs: string[]): OpResult`
  - `setPositionProps(match, posKey, props: Partial<{label,role,color,x,y}>): OpResult`
  - `setAttending(match, playerId, attending: boolean): OpResult`
  - `placementCount(match, playerId): number`
  - `isStarterElsewhere(match, playerId, exceptKey?): boolean`

Quy tắc (test từng quy tắc):
- `createMatch`: vị trí lấy từ sơ đồ, `color = DEFAULT_COLOR`, `role = roleDefaults[formationId]?.[key] ?? preset.role`, `starter = null`, `subs = []`, `marks = null`, `attending = []`, `opponent = {enabled:false, color:OPPONENT_COLOR, formationId:null, markers:{}}`.
- `assignPlayer`: đã có trong vị trí → không đổi, `patch = {}`. Vị trí chưa có đá chính và người này không đá chính chỗ khác → làm đá chính, patch `{'positions.K.starter': id}`. Ngược lại → thêm cuối `subs`, patch `{'positions.K.subs': {op:'union', values:[id]}}`.
- `removePlayer`: là dự bị → patch `{op:'remove'}`. Là đá chính → dự bị đầu tiên không đá chính chỗ khác lên thay (bỏ khỏi `subs`), không có thì `starter = null`; patch ghi `starter` và `subs` (mảng đầy đủ).
- `movePlayer` = `removePlayer(from)` rồi `assignPlayer(to)`, patch gộp.
- `makeStarter`: người đang đá chính chỗ khác → trả `match` không đổi, `patch = {}`, `error = 'Người này đang đá chính ở vị trí khác'`. Ngược lại người cũ lên đầu `subs`.
- `applyFormation`: vị trí cùng `key` giữ `starter, subs, color, marks`; `x, y, label, role` lấy từ sơ đồ mới (role theo `roleDefaults`). Patch: `{formationId, positions: <map mới đầy đủ>}`.
- `setAttending`: patch `{attending: {op:'union'|'remove', values:[id]}}`; không xoá người khỏi vị trí.
- `placementCount`: số vị trí mà người đó là đá chính hoặc dự bị.

- [ ] **Step 1:** Viết test thất bại cho từng quy tắc trên. Có ít nhất các ca: `assignPlayer` lần 2 vào vị trí khác → thành dự bị và `placementCount === 2`; `makeStarter` báo lỗi khi đá chính chỗ khác; đổi `5-1-2-1` → `5-2-1-1` giữ người ở `TM` và `TĐ`, người ở `CT` không còn vị trí nào (`placementCount === 0`).
- [ ] **Step 2:** `node --test tests/` → FAIL.
- [ ] **Step 3:** Viết `js/lineup.js`.
- [ ] **Step 4:** `node --test tests/` → PASS.
- [ ] **Step 5:** Commit `feat: thao tác xếp đội hình`.

---

### Task 3: Đối thủ và kèm người (`js/opponent.js`)

**Files:**
- Create: `js/opponent.js`, `tests/opponent.test.js`

**Interfaces:**
- Consumes: `getFormation` (Task 1), kiểu `Match`/`OpResult` (Task 2).
- Produces:
  - `setOpponentEnabled(match, enabled): OpResult`
  - `applyOpponentFormation(match, formationId): OpResult` — markers mới, id `o1..oN`, `label = posLabel`, `x = x`, `y = 0.5 * (1 - y)` (TM đối thủ ở trên cùng). Xoá mọi `marks` cũ.
  - `addOpponentMarker(match, {label, x, y}): OpResult` — id là `o<n>` chưa dùng, nhỏ nhất.
  - `updateOpponentMarker(match, id, props): OpResult`
  - `removeOpponentMarker(match, id): OpResult` — kèm theo đặt `marks = null` ở mọi vị trí đang trỏ tới `id`.
  - `setOpponentColor(match, color): OpResult`
  - `setMark(match, posKey, oppId|null): OpResult`
  - `toDisplayY(y, opponentEnabled): number` — bật: `0.5 + 0.5 * y`; tắt: `y`.
  - `fromDisplayY(dy, opponentEnabled): number` — hàm ngược, kẹp kết quả trong [0,1].
  (Điểm đối thủ lưu thẳng theo toạ độ hiển thị.)

- [ ] **Step 1:** Viết test thất bại: `applyOpponentFormation('7-2-3-1')` tạo 7 marker, marker `TM` có `y ≈ 0.04`; `removeOpponentMarker` xoá `marks` liên quan (Review Focus 3); `toDisplayY(fromDisplayY(0.8, true), true) ≈ 0.8`; `fromDisplayY(0.2, true) === 0` (kẹp); một đối thủ được 2 vị trí cùng kèm.
- [ ] **Step 2:** `node --test tests/` → FAIL.
- [ ] **Step 3:** Viết `js/opponent.js`.
- [ ] **Step 4:** `node --test tests/` → PASS.
- [ ] **Step 5:** Commit `feat: đội hình đối thủ và kèm người`.

---

### Task 4: Copy trận trước + bố cục ảnh xuất

**Files:**
- Modify: `js/lineup.js` (thêm `copyFromMatch`)
- Create: `js/exportLayout.js`, `tests/exportLayout.test.js`; thêm test vào `tests/lineup.test.js`

**Interfaces:**
- Consumes: `toDisplayY` (Task 3), kiểu `Match` (Task 2).
- Produces:
  - `copyFromMatch(prev: Match, {title, date}): Match` — sao chép sâu mọi thứ trừ `id`, `title`, `date`.
  - `findPreviousMatch(matches: Match[], field): Match|undefined` — trận có `date` lớn nhất cùng `field`.
  - `computeExportLayout(match, playersById: Record<string,{name}>, formationName: string): ExportLayout`

```js
/** ExportLayout = {
 *   title: string,                        // `Sân ${field} · ${title} · ${formationName}`
 *   positions: { key, label, color, x, y /* hiển thị */, starter: string /* tên hoặc '—' */, subs: string[] }[],
 *   opponent: null | { color, markers: { id, label, x, y }[] },
 *   markLines: { from:{x,y}, to:{x,y} }[],
 *   roleLines: string[]                   // `${label} · ${starter}: ${role}` + (kèm ? ` → kèm ${markerLabel}` : '')
 * } */
```

Quy tắc của `computeExportLayout`:
- Chỉ dùng người có trong `attending` và có trong `playersById`.
- Đá chính vắng hoặc không tồn tại → người dự bị đầu tiên hợp lệ lên thay; không còn ai thì `'—'` (Review Focus 1, 4).
- `y` đã qua `toDisplayY`; `opponent`/`markLines` là `null`/`[]` khi tắt đối thủ; bỏ đường kèm có `marks` không tìm thấy marker.
- `positions` và `roleLines` theo thứ tự hiển thị: từ trên xuống (y tăng), cùng y thì từ trái sang phải.

- [ ] **Step 1:** Viết test thất bại: `copyFromMatch` giữ `attending` và `opponent`, đổi `title`/`date`, sửa bản sao không ảnh hưởng bản gốc; `findPreviousMatch` bỏ qua trận khác loại sân. Test layout: tiêu đề `'Sân 5 · Thứ 4 24/12 · 1-2-1'`; đá chính vắng → dự bị đi được lên thay và không còn trong `subs`; tất cả vắng → `'—'`; id lạ bị bỏ qua; roleLine có `' → kèm Số 10'`; thứ tự `TĐ` trước `TM`.
- [ ] **Step 2:** `node --test tests/` → FAIL.
- [ ] **Step 3:** Viết code.
- [ ] **Step 4:** `node --test tests/` → PASS.
- [ ] **Step 5:** Commit `feat: copy trận trước và bố cục ảnh xuất`.

---

### Task 5: Lưu trữ (patch, Firebase, local) + Rules

**Files:**
- Create: `js/patch.js`, `tests/patch.test.js`, `js/config.js`, `js/store.js`, `js/store-firebase.js`, `js/store-local.js`, `firestore.rules`

**Interfaces:**
- `toFirestoreUpdate(patch, {arrayUnion, arrayRemove, deleteField}): Object` (`js/patch.js`) — giá trị thường giữ nguyên; `{op:'union'}` → `arrayUnion(...values)`; `{op:'remove'}` → `arrayRemove(...values)`; `{op:'delete'}` → `deleteField()`.
- `applyPatchLocal(obj, patch): Object` (`js/patch.js`) — áp patch theo đường dẫn có dấu chấm vào bản sao; union không thêm trùng.
- `js/config.js`: `export const firebaseConfig = { apiKey: '', authDomain: '', projectId: '', appId: '' }; export const TEAM_ID = 'main';`
- `js/store.js`: `export async function getStore(): Promise<Store>` — `firebaseConfig.apiKey` rỗng → `store-local`, ngược lại `store-firebase`.
- `Store` (cả hai bản cài đặt giống hệt nhau):
  `isLocal: boolean`, `onAuth(cb: (user|null) => void)`, `signIn()`, `signOut()`,
  `subscribePlayers(cb: (Player[]) => void): unsubscribe`, `savePlayer(player: {id?, name, number?, active}): Promise<string>`,
  `subscribeMatches(cb: (Match[]) => void): unsubscribe`, `subscribeMatch(id, cb: (Match|null) => void): unsubscribe`,
  `createMatchDoc(match): Promise<string>`, `updateMatch(id, patch): Promise<void>`, `deleteMatch(id)`,
  `getRoleDefaults(): Promise<Record<formationId, Record<posKey,string>>>`, `saveRoleDefault(formationId, posKey, role)`.
- Đường dẫn Firestore: `teams/{TEAM_ID}/players/{id}`, `teams/{TEAM_ID}/matches/{id}`, `teams/{TEAM_ID}/formationDefaults/{formationId}` (`{ roles: {posKey: role} }`).
- `store-local`: `onAuth` gọi ngay với `{email:'local'}`; lưu vào `localStorage['xdh-data']`; báo thay đổi qua listener trong bộ nhớ.
- `store-firebase`: `GoogleAuthProvider` + `signInWithPopup`; `onSnapshot` cho các subscribe; `updateMatch` dùng `updateDoc(ref, {...toFirestoreUpdate(patch), updatedAt: serverTimestamp()})`.

`firestore.rules`:
```
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {
    function allowed() {
      return request.auth != null && request.auth.token.email_verified == true
        && request.auth.token.email in ['EMAIL_1@gmail.com', 'EMAIL_2@gmail.com'];
    }
    match /teams/{teamId}/{document=**} { allow read, write: if allowed(); }
  }
}
```

- [ ] **Step 1:** Viết test thất bại `tests/patch.test.js`: mỗi loại op của `toFirestoreUpdate` (dùng adapter giả trả `{u:[...]}`, `{r:[...]}`, `'DEL'`); `applyPatchLocal` với `'positions.CT.subs'` union không trùng, remove, delete, gán giá trị lồng.
- [ ] **Step 2:** `node --test tests/` → FAIL.
- [ ] **Step 3:** Viết `js/patch.js`, rồi các file store, config, rules.
- [ ] **Step 4:** `node --test tests/` → PASS.
- [ ] **Step 5:** Commit `feat: lưu trữ Firebase và bản local`.

---

### Task 6: Giao diện + kéo thả

**Files:**
- Create: `index.html`, `css/app.css`, `js/pitch.js`, `js/app.js`

**Interfaces:**
- Consumes: Task 1–5.
- `mountPitch(container: HTMLElement, opts: { onAction: (action) => void }): { render(match: Match, playersById) }` (`js/pitch.js`). Các action phát ra:
  `{type:'assign', posKey, playerId}`, `{type:'move', fromKey, toKey, playerId}`, `{type:'remove', posKey, playerId}`, `{type:'movePos', posKey, x, y}` (đã qua `fromDisplayY`), `{type:'moveOpp', id, x, y}`, `{type:'openPos', posKey}`, `{type:'openOpp', id}`.
- Danh sách cầu thủ (trong `app.js`) bắt đầu kéo bằng `startRosterDrag(event, playerId)` export từ `pitch.js`.
- `app.js` nối mỗi action với hàm tương ứng ở Task 2/3, áp `result.match` ngay lên màn hình, gọi `store.updateMatch(id, result.patch)` (bỏ qua nếu patch rỗng), hiện `result.error` dạng thông báo ngắn.

Màn hình trong `app.js` (điều hướng bằng hash `#/`, `#/players`, `#/match/{id}`):
- **Đăng nhập**: nút "Đăng nhập bằng Google". Lỗi quyền từ Firestore → "Tài khoản này không có quyền".
- **Danh sách trận**: các trận mới nhất ở trên; nút "Trận mới" (chọn sân, sơ đồ, tên, ngày) và "Copy từ trận trước" (dùng `findPreviousMatch`).
- **Cầu thủ**: thêm, sửa tên/số áo, ẩn/hiện (`active`).
- **Sửa trận**: chọn sân/sơ đồ, công tắc "Đối thủ", sân, danh sách người có đi (huy hiệu `×n` từ `placementCount`, làm nổi bật khi `0`), ô "ai có đi" (bật/tắt `setAttending`), trạng thái lưu, nút "Xuất ảnh". Người trong vị trí mà không đi thì gạch đỏ.
- **Bảng chi tiết vị trí** (mở bằng `openPos`): sửa label, role, chọn màu từ `POSITION_COLORS`, danh sách đá chính + dự bị (nút "Đá chính", lên/xuống, xoá), chọn "Kèm" (khi bật đối thủ), ô "Lưu làm mặc định cho sơ đồ này" → `saveRoleDefault`.
- **Bảng chi tiết đối thủ** (`openOpp`): sửa nhãn, xoá; nút thêm điểm và chọn sơ đồ đối thủ; chọn màu đối thủ.
- Bố cục: ≥ 768px hai cột (danh sách trái, sân phải); < 768px sân trên, danh sách dưới. Sân giữ tỉ lệ 1:1.35.

- [ ] **Step 1:** Viết các file. Chạy `python -m http.server 8000` ở thư mục gốc (config để trống → chế độ local).
- [ ] **Step 2: Kiểm tra tay trên trình duyệt** (`http://localhost:8000`), mọi mục phải đạt:
  - Thêm 10 cầu thủ, tạo trận sân 5 1-2-1, đánh dấu cả 10 người có đi.
  - Kéo 5 người vào 5 vị trí → thành đá chính; kéo người thứ 6 vào `CT` và `CP` → dự bị ở cả hai, huy hiệu `×2`.
  - Kéo một tên từ `CT` sang `HV` → chuyển chỗ; kéo tên về danh sách → bị bỏ khỏi vị trí đó.
  - Kéo vòng tròn vị trí → vị trí dời chỗ, tải lại trang vẫn giữ.
  - Đổi sơ đồ sang 2-1-1 → `TM` và `TĐ` giữ người.
  - Bật đối thủ, chọn sơ đồ 1-2-1, đặt `HV` kèm `TĐ` của đối thủ → có đường nét đứt; xoá marker đó → đường biến mất.
  - Chế độ thiết bị di động trong DevTools (375×812): kéo bằng cảm ứng, trang không cuộn (Review Focus 5); thả ra ngoài thì không có gì thay đổi.
  - Bỏ "có đi" của một người đá chính → tên gạch đỏ, vẫn nằm trong vị trí.
- [ ] **Step 3:** `node --test tests/` → PASS (không hỏng gì).
- [ ] **Step 4:** Commit `feat: giao diện xếp đội hình và kéo thả`.

---

### Task 7: Xuất ảnh PNG (mẫu A)

**Files:**
- Create: `js/exportCanvas.js`; Modify: `js/app.js` (nút "Xuất ảnh")

**Interfaces:**
- Consumes: `computeExportLayout` (Task 4).
- `renderExportPNG(layout: ExportLayout): Promise<Blob>`
- `shareOrDownload(blob, filename: string): Promise<void>` — `navigator.canShare?.({files})` → `navigator.share`, ngược lại tải về qua thẻ `<a download>`. Tên file: `doi-hinh-${field}-${date}.png`.

Bố cục ảnh (rộng 1080px, chiều cao tuỳ nội dung):
- Lề 48px. Tiêu đề 40px đậm.
- Sân 984 × 1328px, nền `#3B6D11`, vạch `#C0DD97` (viền, vạch giữa, vòng tròn giữa, vùng cấm hai đầu).
- Vị trí: hình tròn bán kính 34px theo `color`, label 22px bên trong (chữ tối trên màu sáng, chữ trắng trên `#2C2C2A`/`#E24B4A`/`#378ADD`/`#7F77DD`); tên đá chính 32px đậm màu trắng; dòng "dự bị: A, B" 24px màu `#C0DD97`, ngắt dòng ở khoảng 300px, tối đa 2 dòng, quá thì thêm "…".
- Marker đối thủ: tròn bán kính 26px màu đối thủ, nhãn 24px bên dưới. Đường kèm: nét đứt `[12, 10]`, dày 4px, màu trắng 80%.
- Danh sách nhiệm vụ dưới sân: 28px, mỗi `roleLine` xuống dòng trong khung 984px, phần "label · tên" in đậm.

- [ ] **Step 1:** Viết `js/exportCanvas.js` và nối nút "Xuất ảnh".
- [ ] **Step 2: Kiểm tra tay:** xuất trận ở Task 6 (có đối thủ và kèm), cả sân 5 và sân 7. Mở PNG ở kích thước điện thoại: đọc được tên mà không cần phóng to, dấu tiếng Việt đúng ("Đạt", "Phúc", "Tiền đạo"). Thêm một vị trí có 4 dự bị tên dài → chữ xuống dòng, không đè lên vị trí khác (Review Focus 2). Người đá chính vắng → ảnh hiện dự bị lên thay.
- [ ] **Step 3:** `node --test tests/` → PASS.
- [ ] **Step 4:** Commit `feat: xuất ảnh đội hình mẫu A`.

---

### Task 8: Hướng dẫn cài đặt và triển khai

**Files:**
- Create: `HUONG-DAN.md`, `README.md` (2–3 dòng giới thiệu + link HUONG-DAN)

Nội dung `HUONG-DAN.md` (tiếng Việt, từng bước có đường dẫn menu chính xác của Firebase Console):
1. Tạo project Firebase (hoặc dùng project có sẵn nếu hết hạn mức; dữ liệu vẫn nằm riêng trong `teams/main`).
2. Thêm Web App, chép cấu hình vào `js/config.js`.
3. Authentication → bật Google; Settings → Authorized domains → thêm `<tên-github>.github.io`.
4. Firestore Database → tạo (production mode) → tab Rules → dán `firestore.rules` sau khi thay 2 email → Publish.
5. Tạo repo GitHub public, push code; Settings → Pages → Deploy from branch `main` / root.
6. Mở link, đăng nhập, thêm cầu thủ. Thử bằng một email không có trong danh sách → phải báo không có quyền.
7. Cách chạy thử trên máy: `python -m http.server 8000` (để trống config → chế độ local).

- [ ] **Step 1:** Viết hai file.
- [ ] **Step 2:** Đọc lại từng bước theo đúng thứ tự trên bản code hiện có: mọi tên file và tên trường nhắc đến đều tồn tại.
- [ ] **Step 3:** Commit `docs: hướng dẫn cài đặt Firebase và GitHub Pages`.
