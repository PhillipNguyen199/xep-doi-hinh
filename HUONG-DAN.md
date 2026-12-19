# Hướng dẫn cài đặt

Làm một lần, khoảng 15–20 phút. Bạn cần: một tài khoản Google, một tài khoản GitHub, và email Google của bạn và của đội trưởng.

> Tên các menu trên Firebase và GitHub đôi khi thay đổi chút ít. Nếu không thấy đúng tên, tìm mục có ý nghĩa gần nhất.

---

## 0. Chạy thử trên máy (không bắt buộc)

Khi `js/config.js` còn để trống `apiKey`, app chạy ở **chế độ thử trên máy**: dữ liệu lưu trong trình duyệt, không cần đăng nhập. Mở PowerShell trong thư mục code rồi chạy:

```powershell
python -m http.server 8000
```

Mở trình duyệt vào `http://localhost:8000`.

---

## 1. Tạo project Firebase

1. Vào https://console.firebase.google.com và đăng nhập Google.
2. Bấm **Create a project** (hoặc **Add project**), đặt tên vd `xep-doi-hinh`, tắt Google Analytics (không cần), bấm **Create**.
3. Nếu Firebase báo đã hết số project được tạo: dùng một project có sẵn của bạn. Dữ liệu đội bóng nằm riêng trong `teams/main` nên không ảnh hưởng dữ liệu cũ. **Lưu ý**: ở bước 4 bên dưới, **đừng** dán đè Rules cũ; hãy thêm đoạn `match /teams/...` vào cạnh các rule đang có.

## 2. Thêm Web App và lấy cấu hình

1. Trong project, bấm biểu tượng **</>** (Web) ở trang Overview, hoặc vào **Project settings → General → Your apps → Add app → Web**.
2. Đặt tên app, **không** cần chọn Firebase Hosting, bấm **Register app**.
3. Firebase hiện một đoạn `const firebaseConfig = { ... }`. Chép 4 giá trị `apiKey`, `authDomain`, `projectId`, `appId` vào file `js/config.js`:

```js
export const firebaseConfig = {
  apiKey: 'AIza...',
  authDomain: 'xep-doi-hinh.firebaseapp.com',
  projectId: 'xep-doi-hinh',
  appId: '1:123...:web:abc...',
};
```

Các giá trị này để công khai trên GitHub được. Bảo mật nằm ở Rules (bước 4).

## 3. Bật đăng nhập Email/Mật khẩu và tạo 2 tài khoản đội trưởng

1. Vào **Authentication → Get started**.
2. Tab **Sign-in method** → chọn **Email/Password** → bật **Enable** (chỉ bật dòng đầu, không cần Email link) → **Save**.
3. Tab **Users** → bấm **Add user** để tạo sẵn 2 tài khoản với mật khẩu bạn tự đặt cho bạn và đội trưởng.
4. Tab **Settings → Authorized domains** → **Add domain** → nhập `<tên-github-của-bạn>.github.io` (vd `phillipnguyen199.github.io`).

## 4. Tạo Firestore và cài Rules

1. Vào **Build → Firestore Database → Create database**.
2. Chọn vị trí gần Việt Nam (vd `asia-southeast1` Singapore), chọn **Start in production mode** → **Create**.
3. Mở tab **Rules**. Mở file `firestore.rules` trong code, **thay** `EMAIL_1@gmail.com` và `EMAIL_2@gmail.com` bằng email Google của bạn và của đội trưởng, rồi chép toàn bộ nội dung vào ô Rules → **Publish**.

> Không commit email thật lên GitHub: chỉ sửa email trong ô Rules trên Firebase, còn file `firestore.rules` trong repo cứ để `EMAIL_1/EMAIL_2`.

## 5. Đưa code lên GitHub Pages

1. Vào https://github.com/new, tạo repo **Public**, vd `xep-doi-hinh`.
2. Đưa code lên. Cách dễ nhất: trong repo mới bấm **uploading an existing file**, kéo toàn bộ file và thư mục (`index.html`, `css/`, `js/`, …) vào, rồi **Commit changes**. Nếu bạn dùng git:

```powershell
git remote add origin https://github.com/<tên-github>/xep-doi-hinh.git
```

```powershell
git push -u origin main
```

3. Trong repo: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `(root)` → Save**.
4. Đợi 1–2 phút. Link app là `https://<tên-github>.github.io/xep-doi-hinh/`.

## 6. Kiểm tra

1. Mở link (không cần đăng nhập): bạn thấy ngay danh sách trận, vào **Cầu thủ** thêm thử một người, tạo trận và kéo đội hình được.
2. Bấm **Đăng nhập (Đội trưởng)** (hoặc bấm **🔒 Khóa** trong trận) bằng một trong 2 email đã cấu hình trong Rules → bấm **🔒 Khóa**. Lúc này mọi người khác chỉ xem được, không thể kéo thả hay sửa đổi.
3. Thử đăng nhập bằng email **không** có trong Rules rồi bấm **🔒 Khóa** / **🔓 Mở khóa**: app sẽ báo không có quyền và giữ nguyên trạng thái.
4. Gửi link cho anh em trong đội: khi chưa khóa, mọi người cùng kéo đội hình và thấy cập nhật ngay; khi đội trưởng bấm **🔒 Khóa**, tất cả tự động chuyển sang chế độ chỉ xem.

---

## Dùng hằng tuần

1. **Trận đấu → Trận mới** (hoặc **Copy từ trận trước** để giữ đội hình tuần trước).
2. Tick những ai có đi. Kéo tên vào vị trí: người đầu tiên là đá chính, người sau là dự bị. Một người có thể làm dự bị ở nhiều vị trí.
3. Bấm vào vòng tròn vị trí để sửa nhiệm vụ, đổi màu, sắp thứ tự dự bị và chọn kèm người.
4. Bật **Đối thủ** nếu muốn vẽ đội hình đối phương và phân công kèm người.
5. Khi đã chốt đội hình, một trong 2 tài khoản đội trưởng đăng nhập và bấm **🔒 Khóa** để chuyển sang chế độ chỉ xem (có thể bấm **🔓 Mở khóa** khi cần sửa lại).
6. Bấm **Xuất ảnh**. Trên điện thoại sẽ mở bảng chia sẻ để gửi thẳng vào Zalo; trên máy tính ảnh được tải về.

## Gặp sự cố

- **Đăng nhập xong vẫn báo không có quyền**: kiểm tra email trong Rules đã đúng và đã bấm **Publish**.
- **Bấm đăng nhập báo lỗi `auth/unauthorized-domain`**: chưa thêm domain `*.github.io` ở bước 3.3.
- **Sửa code xong mà web chưa đổi**: GitHub Pages cần vài phút; trên điện thoại kéo xuống để tải lại trang.
