# Thiết kế: Web-app xếp đội hình bóng đá phong trào

Ngày: 2026-12-19 · Trạng thái: chờ duyệt (đã qua kiểm tra của người đọc độc lập)

## 1. Mục đích và lý do

Đội bóng khoảng 16 người, mỗi tuần đá 1 trận sân 5 (đăng ký ~10 người) và 1 trận sân 7 (~14–15 người). Hiện đội hình không được phân rõ trước trận nên cầu thủ không biết mình đá vị trí nào, làm gì ở đó, và ai thay ai.

Công cụ này để **đội trưởng và người quản lý (2 người)** xếp đội hình và chiến thuật trước trận, rồi **xuất một ảnh** gửi vào nhóm Zalo. Cả đội xem và bàn luận trên Zalo. Cầu thủ không cần mở app.

Thành công nghĩa là: trước mỗi trận có 1 ảnh gửi Zalo, nhìn vào là mỗi người biết mình đá chính hay dự bị, ở vị trí nào, làm nhiệm vụ gì và kèm ai. Đội trưởng xếp xong một trận trong vài phút.

## 2. Mục tiêu / Không làm / Phải tránh

**Mục tiêu**
- Chọn loại sân (5 hoặc 7) và sơ đồ mẫu có sẵn, các vị trí hiện ngay trên sân.
- Kéo thả cầu thủ vào vị trí, dùng được cả chuột lẫn cảm ứng.
- Mỗi vị trí có 1 người đá chính và **nhiều người dự bị** (thay lẻ, ai mệt thì người dự bị của vị trí đó vào).
- Mỗi vị trí có mô tả nhiệm vụ ngắn, có sẵn mặc định và sửa được.
- Chọn **màu** cho từng vị trí.
- Tuỳ chọn: thêm **đội hình đối thủ** và phân công **kèm người**.
- Xuất ảnh PNG theo **mẫu A**: ảnh đứng, đọc rõ trên điện thoại.
- 2 người cùng sửa từ 2 máy, dữ liệu đồng bộ qua Firebase.

**Không làm**
- Điểm danh và thu tiền quỹ (đã có app riêng, không tích hợp).
- Thống kê bàn thắng, đánh giá cầu thủ.
- Tài khoản cho cầu thủ, hay trang xem online cho cầu thủ (cầu thủ chỉ nhận ảnh).
- Lịch thay người theo phút.

**Phải tránh (dù chạy đúng vẫn coi là hỏng)**
- Ảnh xuất ra mà chữ nhỏ, khó đọc trên điện thoại, hoặc lỗi dấu tiếng Việt.
- Người ngoài có link cũng sửa hoặc xem được dữ liệu đội.
- Xếp một trận mất nhiều thao tác hơn cách làm hiện tại (nhắn tay trong Zalo).
- Hai người sửa cùng lúc làm mất dữ liệu của nhau mà không hay biết.

## 3. Ràng buộc

- Chạy trên **GitHub Pages**: chỉ là trang tĩnh, repo **public**, nên code không được chứa thông tin bí mật. Cấu hình Firebase web (apiKey…) công khai là bình thường; bảo mật dựa vào Security Rules.
- Lưu dữ liệu trên **Firebase (Firestore)**, gói miễn phí, một project mới (nếu tài khoản hết hạn mức số project thì dùng chung một project có sẵn, dữ liệu để trong collection riêng).
- Đăng nhập bằng **Google (Firebase Auth)**. Chỉ 2 email trong danh sách cho phép mới được đọc và ghi.
- Dùng tốt trên Chrome máy tính và trình duyệt điện thoại (Android/iOS).
- Toàn bộ giao diện bằng tiếng Việt.
- Người dùng không phải lập trình viên chuyên, nên cần hướng dẫn cài đặt Firebase và GitHub Pages từng bước.

## 4. Các phương án đã cân nhắc

| Phương án | Ưu | Nhược | Kết quả |
|---|---|---|---|
| 1. File HTML chạy trên máy, dữ liệu lưu trong trình duyệt | Đơn giản, không cần server | Hai người không dùng chung được dữ liệu | Không chọn |
| **2. Web tĩnh trên GitHub Pages + Firebase** | Hai người cùng sửa, đồng bộ ngay, miễn phí | Phải cài Firebase lần đầu | **Đã chọn** |
| 3. Gắn vào web-app điểm danh hiện có | Lấy sẵn danh sách người đăng ký | Dễ gây lỗi app đang chạy | Không chọn (người dùng lo ngại) |

Nơi lưu dữ liệu cho phương án 2: chọn **Firebase**. Supabase tương tự nhưng cài rườm rà hơn. Cách lưu đội hình trong link thì không sửa chung được. Người dùng đã có sẵn vài project Firebase.

Mẫu ảnh xuất: chọn **mẫu A** trong 3 mẫu. Mẫu A là sơ đồ đứng, dưới tên ghi "dự bị: …", nhiệm vụ liệt kê dưới sân. Mẫu B (bảng ngang) và mẫu C (thẻ đè lên sân) không chọn.

## 5. Những gì đã quyết

### 5.1 Đăng nhập và quyền
- Mở trang thì phải đăng nhập Google. Email không nằm trong danh sách cho phép thì báo "Tài khoản này không có quyền", và không đọc được gì.
- Danh sách 2 email được đặt trong Firestore Security Rules (và hiển thị trong hướng dẫn cài đặt).

### 5.2 Danh sách cầu thủ
- Danh sách cố định khoảng 16 người, lưu trong Firebase. Có thể thêm, sửa tên, xoá hoặc ẩn người đã nghỉ.
- Mỗi người có tên hiển thị (ngắn, vd "Long"). Số áo không bắt buộc.

### 5.3 Trận đấu
- Mỗi trận là một bản ghi: tên hoặc ngày, loại sân (5/7), sơ đồ, đội hình, đối thủ.
- Trong trận, đánh dấu **ai có đi**. Danh sách bên cạnh sân luôn hiện **tất cả người có đi**. Ai chưa được xếp vào đâu thì được làm nổi bật, ai đã xếp thì hiện số chỗ đang đứng (vd "×2").
- **Một người có thể đứng ở nhiều vị trí** (quyết định của người dùng): làm dự bị cho nhiều vị trí, hoặc đá chính ở 1 vị trí và đồng thời dự bị ở vị trí khác. Một người chỉ được **đá chính ở tối đa 1 vị trí**. Nếu kéo người đó vào làm đá chính chỗ thứ hai thì người đó được thêm vào làm dự bị ở chỗ đó. *(Quy tắc đá chính tối đa 1 chỗ là quyết định của Claude.)*
- Nút **"Copy từ trận trước"**: tạo trận mới từ trận gần nhất cùng loại sân. Chép tất cả: sơ đồ, vị trí, màu, nhiệm vụ, danh sách "ai có đi" và phần đối thủ. Sau đó, khi bỏ đánh dấu "có đi" của ai, người đó **không tự bị xoá** khỏi vị trí mà hiện **gạch đỏ** trên màn hình sửa và không xuất hiện trong ảnh xuất. *(Quyết định của Claude.)*
- Có danh sách các trận đã lưu để mở lại.

### 5.4 Sơ đồ mẫu
- **Sân 5** (thủ môn + 4): 1-2-1, 2-2, 2-1-1, 3-1.
- **Sân 7** (thủ môn + 6): 2-3-1, 3-2-1, 2-1-2-1, 3-1-2.
- Mỗi sơ đồ có sẵn các vị trí, gồm ký hiệu ngắn (TM, HV, CT, CP, TV, TĐ…), toạ độ mặc định và mô tả nhiệm vụ mặc định bằng tiếng Việt, 1–2 câu ngắn.
- Đội trưởng sửa mô tả nhiệm vụ trong một trận. Có tuỳ chọn "Lưu làm mặc định cho sơ đồ này", để lần sau chọn sơ đồ đó thì dùng mô tả đã sửa.
- Đổi sơ đồ giữa chừng: giữ lại người đã xếp ở những vị trí có cùng ký hiệu. Người không còn vị trí thì trả về danh sách chưa xếp.

### 5.5 Màn hình xếp đội hình
```
┌──────────────┬─────────────────────────┐
│ Danh sách    │ [Sân 5 ▾] [1-2-1 ▾]     │
│ ○ Hùng       │  ┌───────────────────┐  │
│ ○ Nam        │  │        TĐ         │  │
│ ○ Tuấn  ...  │  │  CT          CP   │  │
│ (chưa xếp)   │  │        HV         │  │
│              │  │        TM         │  │
│              │  └───────────────────┘  │
│              │ [Đối thủ ⏻] [Xuất ảnh]  │
└──────────────┴─────────────────────────┘
```
Trên điện thoại: sân ở trên, danh sách cầu thủ ở dưới.

- **Kéo tên vào vị trí**: người đầu tiên thành đá chính, người sau thành dự bị (thêm vào cuối danh sách dự bị).
- Kéo tên **từ danh sách** thì là **sao chép**: tên vẫn còn trong danh sách nên có thể kéo tiếp vào chỗ khác. Kéo tên **từ vị trí này sang vị trí khác** thì là **chuyển chỗ**.
- **Kéo tên ra khỏi vị trí** (thả về danh sách): bỏ người đó khỏi vị trí đó, các vị trí khác của người đó vẫn giữ nguyên.
- **Kéo vòng tròn vị trí**: dời chỗ đứng trên sân.
- **Bấm vào vị trí**: mở bảng chi tiết để sửa ký hiệu, mô tả nhiệm vụ, **màu**, đổi thứ tự hoặc đổi người đá chính với dự bị, và chọn người kèm (khi bật đối thủ).
- **Màu vị trí**: chọn từ bảng khoảng 8 màu có sẵn, đủ tương phản trên nền sân xanh (vd trắng, vàng, cam, đỏ, xanh dương, tím, hồng, đen). Mặc định tất cả màu trắng. Màu dùng cho vòng tròn vị trí cả trên màn hình lẫn trong ảnh xuất.
- Kéo thả dùng được bằng chuột và ngón tay. Khi kéo trên điện thoại, trang không được cuộn theo.

### 5.6 Đội hình đối thủ (tuỳ chọn, bật/tắt theo từng trận)
- Bật thì hiện các điểm đối thủ ở **nửa sân trên**, đội mình ở **nửa sân dưới, tấn công lên trên**. Khi tắt thì đội mình dùng toàn bộ sân như mẫu A.
- Chọn sơ đồ đối thủ từ cùng bộ sơ đồ mẫu (lật ngược), hoặc thêm hay xoá điểm thủ công.
- Mỗi điểm đối thủ có **nhãn tự do ngắn** (vd "Số 10", "Cao to", "Chân trái nhanh"), vì thường không biết tên đối thủ. Màu đối thủ mặc định là đỏ, đổi được (một màu cho cả đội đối thủ).
- **Kèm người**: trong chi tiết vị trí của mình, chọn "Kèm: [điểm đối thủ]". Trên sân và trong ảnh xuất vẽ **đường nét đứt** nối 2 điểm. Một cầu thủ của mình kèm tối đa 1 đối thủ, và một đối thủ có thể bị nhiều người kèm.
- Kéo điểm đối thủ để chỉnh vị trí.

### 5.7 Ảnh xuất (mẫu A)
- Ảnh đứng, rộng khoảng 1080px để nét trên Zalo, có thể dài hơn 1 màn hình.
- Từ trên xuống:
  1. Tiêu đề: loại sân · ngày/tên trận · sơ đồ (vd "Sân 5 · Thứ 4 24/12 · 1-2-1").
  2. Sân với vòng tròn vị trí theo màu đã chọn. Bên dưới mỗi vòng tròn là tên người đá chính và dòng "dự bị: A, B". Nếu bật đối thủ thì có thêm các điểm đối thủ kèm nhãn và đường kèm nét đứt.
  3. Phần nhiệm vụ: mỗi vị trí một dòng, dạng "**TĐ · Minh**: Đứng cao, làm tường…". Nếu có kèm người thì thêm "→ kèm Số 10".
- Chữ trong ảnh phải đọc được khi xem ảnh vừa khung điện thoại, không cần phóng to. Tên tối thiểu khoảng 32px ở ảnh rộng 1080px.
- Nút "Xuất ảnh" tải file PNG xuống. Trên điện thoại, nếu trình duyệt hỗ trợ thì mở bảng chia sẻ để gửi thẳng vào Zalo.

### 5.8 Hai người sửa cùng lúc
- Màn hình nhận thay đổi theo thời gian thực từ Firestore. Người kia sửa thì màn hình của mình tự cập nhật.
- Lưu tự động sau mỗi thao tác, không có nút "Lưu" riêng. Có chữ báo trạng thái "Đã lưu / Đang lưu…".
- Nếu cả hai cùng sửa một trận thì mỗi thao tác chỉ ghi đè đúng phần nó thay đổi (từng vị trí, từng điểm đối thủ), không ghi đè cả trận. Như vậy hai người sửa hai vị trí khác nhau sẽ không mất dữ liệu của nhau.
- Nếu cả hai cùng sửa **đúng một vị trí** trong cùng một lúc thì thao tác ghi sau thắng. Màn hình của người kia tự cập nhật ngay nên vẫn thấy kết quả. Thêm hoặc bớt dự bị dùng `arrayUnion`/`arrayRemove` để hai người cùng thêm dự bị vào một vị trí thì không mất ai. Không làm khoá hay cảnh báo xung đột. *(Quyết định của Claude: với 2 người dùng, mức này là đủ.)*

### 5.9 Công nghệ (quyết định của Claude)
- HTML/CSS/JavaScript thuần, **không cần bước build**. Firebase JS SDK nạp qua CDN (ES modules), để đẩy lên GitHub Pages là chạy.
- Kèm theo: file `firestore.rules`, và `HUONG-DAN.md` hướng dẫn từng bước: tạo project Firebase, bật Google sign-in, thêm domain GitHub Pages vào Authorized domains, dán cấu hình, cài Rules, bật GitHub Pages.

## 6. Mô hình dữ liệu (gợi ý)

```
teams/{teamId}
  players/{playerId}     { name, number?, active }
  formationDefaults/{formationId}  { positions: {key: {role}} }   // mô tả đã "lưu làm mặc định"
  matches/{matchId}      {
    title, date, field: 5|7, formationId, createdAt, updatedAt,
    attending: [playerId],
    positions: { [key]: { label, x, y, color, role, starter: playerId|null, subs: [playerId], marks: oppId|null } },
    opponent: { enabled, color, formationId|null, markers: { [oppId]: { label, x, y } } }
  }
```
Toạ độ x, y tính theo tỉ lệ 0–1 trên sân để không phụ thuộc kích thước màn hình. Sơ đồ mẫu viết cứng trong code.

## 7. Để lại cho người làm
- Cấu trúc file, cách vẽ sân (SVG hay div), thư viện kéo thả (hoặc tự viết bằng Pointer Events).
- Cách tạo ảnh PNG: vẽ trực tiếp bằng Canvas hoặc dùng thư viện chụp DOM. Chỉ cần đảm bảo dấu tiếng Việt và độ nét theo mục 5.7.
- Toạ độ mặc định và câu chữ nhiệm vụ cụ thể của từng sơ đồ, theo kiến thức bóng đá phong trào và câu ngắn gọn.
- Giao diện chi tiết (màu sắc, font), miễn là dùng tốt trên điện thoại.
