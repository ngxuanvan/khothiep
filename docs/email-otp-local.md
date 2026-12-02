# Kiểm thử Email OTP trên localhost

Mailpit giữ toàn bộ email trong máy local, không cần domain và không gửi email ra Internet. Provider này bị khóa khi `NODE_ENV=production` và chỉ chấp nhận URL HTTP loopback.

## 1. Cài Mailpit trên macOS

```bash
brew install mailpit
```

## 2. Cấu hình `.env.local`

```env
EMAIL_PROVIDER=mailpit
MAILPIT_URL=http://127.0.0.1:8025
```

Giữ nguyên `DATABASE_URL`, `AUTH_SECRET`, `AUTH_OTP_SECRET` và cấu hình Google OAuth hiện có. Không commit `.env.local`.

## 3. Khởi động local

Terminal thứ nhất:

```bash
npm run mailpit
```

Terminal thứ hai:

```bash
npm run dev -- --hostname 127.0.0.1 --port 3000
```

Mở các địa chỉ:

- KhoThiệp: <http://127.0.0.1:3000/dang-nhap>
- Hộp thư Mailpit: <http://127.0.0.1:8025>

Nhập một email bất kỳ trên trang KhoThiệp. Email không rời khỏi máy; mở thư mới nhất trong Mailpit để xem mã 6 số rồi nhập mã vào KhoThiệp.

Nhấn `Ctrl+C` trong từng terminal để dừng Next.js và Mailpit. Cấu hình này không tạo service tự khởi động cùng macOS.

## 4. Kiểm thử tự động local

Khi Next.js và Mailpit đang chạy:

```bash
npm run test:otp-local
```

Lệnh tạo một User test, xác minh OTP, kiểm tra database session, replay và đăng xuất; sau đó dọn đúng User/rate-limit/challenge do test tạo.

Hai lệnh sau dùng Google User local hiện có và không tạo Account thứ hai:

```bash
npm run test:otp-link-google
npm run test:otp-login-linked
```

Lệnh đầu bật Email OTP cho Google User đang có session. Lệnh sau xác nhận đăng nhập Email OTP trả về cùng User ID và giữ nguyên WeddingProject.

## Tùy chọn Resend trước khi mua domain

Nếu tài khoản Resend cho phép gửi thử tới email chủ tài khoản, có thể dùng `onboarding@resend.dev` cùng API key local. Chế độ thử này chỉ phù hợp với email của chủ tài khoản và không thay thế domain đã xác minh. Không commit API key.

Để kiểm thử trạng thái giao nhận mà không cần đọc OTP, Resend có các địa chỉ mô phỏng như `delivered@resend.dev`; chúng không phải hộp thư để người dùng lấy mã đăng nhập.
