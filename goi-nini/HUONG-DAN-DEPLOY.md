# HƯỚNG DẪN DEPLOY PROXY "GỌI NINI" (Google Apps Script)

Proxy này là "người trung gian" giữ khóa Groq: trang web chỉ nói chuyện với
proxy, không bao giờ thấy khóa. Làm đúng từng bước, mất khoảng 5 phút.
Cách làm giống hệt lần deploy resolver Shopee trước đây.

> ⚠️ QUAN TRỌNG NHẤT: Khóa Groq chỉ dán vào Apps Script ở Bước 4.
> TUYỆT ĐỐI không gửi khóa qua chat, không ghi khóa vào file mã.

---

## Bước 1 — Tạo project mới

1. Mở trình duyệt, vào địa chỉ: **script.google.com**
2. Đăng nhập bằng tài khoản Google của anh (tài khoản đã dùng cho resolver Shopee).
3. Bấm nút **Dự án mới** (New project) ở góc trên bên trái.

## Bước 2 — Dán mã proxy

1. Trong khung soạn thảo, bấm chọn tất cả (Ctrl+A) rồi xóa đoạn mã mẫu có sẵn.
2. Mở file **proxy-apps-script.js** (Muse gửi kèm), sao chép TOÀN BỘ nội dung.
3. Dán vào khung soạn thảo (Ctrl+V).
4. Bấm biểu tượng **Lưu** (hình đĩa mềm) hoặc Ctrl+S.
5. Đặt tên dự án, ví dụ: `Goi Nini Proxy` rồi bấm **Đổi tên**.

## Bước 3 — (Không cần làm gì thêm trong mã)

Mã đã hoàn chỉnh. Không sửa gì trong mã cả — khóa KHÔNG nằm trong mã.

## Bước 4 — Dán khóa Groq vào Script Properties

1. Ở cột bên trái, bấm biểu tượng **Cài đặt dự án** (hình bánh răng ⚙️).
2. Kéo xuống mục **Thuộc tính tập lệnh** (Script Properties).
3. Bấm **Thêm thuộc tính tập lệnh** (Add script property).
4. Ô "Thuộc tính" (Property) gõ đúng: `GROQ_API_KEY`
5. Ô "Giá trị" (Value): dán khóa Groq của anh vào (khóa anh đã tạo ở groq.com).
6. Bấm **Lưu**.

## Bước 5 — Deploy thành Web app

1. Bấm nút **Triển khai** (Deploy) ở góc trên bên phải → chọn **Lượt triển khai mới** (New deployment).
2. Bấm biểu tượng bánh răng ⚙️ cạnh chữ "Chọn loại" → chọn **Ứng dụng web** (Web app).
3. Điền 2 mục bắt buộc:
   - **Thực thi dưới danh nghĩa** (Execute as): chọn **Tôi** (Me).
   - **Ai có quyền truy cập** (Who has access): chọn **Bất kỳ ai** (Anyone).
4. Bấm **Triển khai** (Deploy).
5. Lần đầu Google sẽ hỏi cấp quyền: bấm **Ủy quyền truy cập** (Authorize access)
   → chọn tài khoản của anh → nếu hiện cảnh báo "chưa được xác minh" thì bấm
   **Nâng cao** (Advanced) → **Đi tới Goi Nini Proxy** → **Cho phép** (Allow).
   (Đây là script của chính anh nên cứ cho phép.)

## Bước 6 — Chép URL và gửi cho Muse

1. Sau khi triển khai xong, màn hình hiện **URL ứng dụng web** có dạng:
   `https://script.google.com/macros/s/AKfyc.../exec`
2. Bấm nút sao chép, rồi **dán URL đó vào chat gửi cho Muse**.
   (URL này gửi qua chat được — nó không phải khóa bí mật.)
3. Muse sẽ điền URL vào trang thử "Gọi Nini" và kiểm tra gọi thật.

## Nếu sau này cần cập nhật mã proxy

1. Sửa mã trong trình soạn thảo → Lưu.
2. Bấm **Triển khai** → **Quản lý các lượt triển khai** → bấm biểu tượng bút chì
   ở bản đang chạy → mục "Phiên bản" chọn **Phiên bản mới** → **Triển khai**.
   URL /exec giữ nguyên, không phải gửi lại.
