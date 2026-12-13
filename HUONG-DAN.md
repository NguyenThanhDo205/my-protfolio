# HƯỚNG DẪN THIẾT LẬP (làm 1 lần, khoảng 5–10 phút)

Sau khi thiết lập: bấm **Login** trên menu → vào Admin → thêm/sửa dự án → **website cập nhật NGAY**, không cần xuất file hay push code.

## Cấu trúc thư mục
```
index.html          Trang giới thiệu (có nút Login ở menu)
admin.html          Trang quản trị
css/                style.css, admin.css
js/                 main.js, admin.js, firebase.js, firebase-config.js
data/projects.json  12 dự án mẫu (dự phòng + dùng để nhập lần đầu)
firestore.rules     Luật bảo mật (dán vào Firebase)
assets/             Thư mục tài nguyên
```

## Bước 1 — Tạo dự án Firebase (miễn phí)
1. Vào https://console.firebase.google.com → **Add project** → đặt tên (vd: cloudy-portfolio). Tắt Google Analytics cũng được.

## Bước 2 — Bật đăng nhập
1. **Build → Authentication → Get started → Sign-in method → Email/Password → Enable → Save**.
2. Tab **Users → Add user**: email `nguyenthanhdo11b5@gmail.com` + mật khẩu của bạn. (Đây là tài khoản Admin duy nhất.)
3. (Khuyên dùng) Authentication → **Settings → User actions** → bỏ tick *Enable create (sign-up)* để chặn người lạ tự đăng ký.

## Bước 3 — Tạo cơ sở dữ liệu
1. **Build → Firestore Database → Create database** → chọn vùng gần Việt Nam (vd: *asia-southeast1*) → Production mode.
2. Tab **Rules** → xóa nội dung cũ, dán toàn bộ file `firestore.rules` → **Publish**.

## Bước 4 — Lấy cấu hình dán vào web
1. Project settings (bánh răng) → **Your apps → biểu tượng Web `</>`** → đặt tên → Register app.
2. Copy `apiKey, authDomain, projectId, appId` dán vào file `js/firebase-config.js`.
3. Authentication → Settings → **Authorized domains** → thêm tên miền website của bạn (nếu chưa có).

## Bước 5 — Đưa lên host & dùng
1. Upload toàn bộ thư mục lên host (GitHub Pages / Netlify / Vercel / hosting thường đều được).
2. Mở website → bấm **Login** → đăng nhập → vào Admin.
3. Lần đầu: bấm **✨ Nhập 12 dự án mẫu** để đưa 12 dự án hiện có vào hệ thống.
4. Từ nay: **＋ Thêm dự án** → kéo ảnh, gõ nội dung → **Lưu & hiển thị ngay**.

## Lưu ý
- Ảnh dự án được tự nén (~60–120KB) và lưu cùng dữ liệu; dùng gói Firebase miễn phí được.
- Chưa cấu hình Firebase: website vẫn chạy bình thường bằng `data/projects.json`.
- Quên mật khẩu: nút **Quên mật khẩu?** trong khung Login sẽ gửi email đặt lại.

---
## Nâng cấp mới: 2 giao diện + Admin Dashboard
- **index.html**: có nút chuyển **Landing / Dashboard** (trên thanh menu; mobile dùng nút nổi phía dưới). Lựa chọn được ghi nhớ cho từng khách. Mở thẳng Dashboard bằng `index.html#dashboard`.
- File mới: `css/dashboard.css`, `js/dashboard.js` (không sửa logic cũ của `main.js`).
- **admin.html**: giao diện dashboard mới (Tổng quan, Dự án, Liên hệ), có thanh tab dưới cho mobile. Toàn bộ chức năng Firebase cũ giữ nguyên.

---

## Bản nâng cấp v2

**Giao diện theo thiết bị**
- Desktop (từ 1024px): giữ nguyên Landing Page, vẫn có nút chuyển sang Dashboard.
- Mobile / Tablet (dưới 1024px): tự động hiển thị Dashboard gọn, bỏ các phần trang trí.
- Nút "Xem tất cả" mở trang toàn màn hình, cuộn dọc riêng, lưới card không chồng chéo.

**Màu sắc & 4 mùa**
- Bấm nút bảng màu ở thanh trên (hoặc mục "Màu sắc & Mùa" trong sidebar) để chọn 4 tông màu (Ocean, Aurora, Emerald, Sunset) hoặc 4 mùa (Xuân, Hạ, Thu, Đông/Noel).
- Công tắc "Hiệu ứng chuyển động" bật/tắt cánh hoa, nắng, lá rơi, tuyết. Lựa chọn được ghi nhớ cho từng khách.

**Admin**
- Nút "Danh mục" ở tab Dự án: thêm / sửa tên / xóa danh mục. Trong form dự án có nút "+" để tạo danh mục mới và gán ngay.
- Danh sách dự án 8 dự án mỗi trang, có phân trang số.
- Hộp thư: lọc khách liên hệ nhiều lần (trùng SĐT hoặc Email), huy hiệu "×N".
- Mở thư tự chuyển "Đã đọc". Khung phản hồi Email / Zalo / SMS lưu lịch sử trao đổi và tự chuyển "Đã liên hệ".
- Trong form dự án có thêm ô "Kết quả & điểm nổi bật" (mỗi dòng một ý), hiển thị ở trang chi tiết dự án.

**QUAN TRỌNG khi đưa lên host**
1. Giữ nguyên file `js/firebase-config.js` của bạn.
2. Vào Firebase Console, Firestore, Rules, dán lại toàn bộ nội dung `firestore.rules` rồi bấm Publish (có thêm quy tắc cho `categories`). Nếu không, tạo danh mục sẽ báo thiếu quyền.
3. Lần đầu bấm "Danh mục", 4 danh mục mặc định được lưu lên Firestore khi bạn thêm / sửa / xóa.
