# Sprint 6: xuất bản, RSVP và sổ lời chúc

## Phạm vi

- Chủ thiệp quản lý tại `/dashboard/[id]`: xuất bản, tạm ẩn, xuất bản lại, sao chép link, thời hạn theo giờ Việt Nam, SEO và công tắc RSVP/sổ lời chúc.
- Khách mở `/thiep/[slug]` không cần đăng nhập. Ba theme dùng chung `InvitationRenderer`, tách chế độ demo/editor/published.
- Hai migration additive: publishing/RSVP/wishes và cột `rsvpEnabled`. Không reset, không seed lại dữ liệu hiện hữu.
- Authentication, payment và storage production không được mở rộng trong Sprint này.

## Chính sách dữ liệu

- Slug `thiep-` + 20 ký tự hex ngẫu nhiên (80 bit), kiểm tra trước truy vấn, unique index và retry khi collision. Public URL không chứa ID project.
- Hết hạn được tính tại thời điểm mỗi request; không cần cron mới để chặn truy cập. Dashboard hiển thị EXPIRED kể cả khi trạng thái vật lý vẫn là PUBLISHED.
- RSVP giữ một bản ghi hiện tại cho mỗi project/browser token. Gửi lại cập nhật cùng bản ghi; không gộp theo tên. Token được HMAC trước khi lưu. Xóa storage hoặc đổi thiết bị có thể tạo phản hồi khác.
- Tổng phản hồi = số bản ghi; khách tham dự = tổng số người ATTENDING; khách từ chối = số phản hồi DECLINED (mỗi phản hồi đại diện một khách có tên, không đếm người đi cùng chưa tham dự).
- Lời chúc mới/chỉnh sửa luôn PENDING. Chỉ APPROVED được công khai; HIDDEN không hiển thị. Tắt sổ ẩn cả danh sách, form và chặn API gửi; bật lại không thay đổi trạng thái duyệt.
- Khóa dòng project trong transaction khi ghi tương tác, kiểm tra lại trạng thái/thời hạn/công tắc để tránh race với unpublish/settings.
- Public rate limit lưu PostgreSQL: RSVP 8/IP/15 phút, wishes 5/IP/15 phút; thêm ngân sách từng project 200 RSVP/phút và 100 wishes/phút. IP được HMAC, không lưu rõ. Upsert tăng đếm nguyên tử.
- Deployment tương lai phải có proxy ghi đè header IP đáng tin và chính sách dọn bucket `expiresAt`; chưa có lịch dọn tự động.
- Public media xác minh asset thuộc đúng thiệp PUBLISHED còn hiệu lực và asset đang bật. `Cache-Control: private, no-store, max-age=0`, `nosniff`, hỗ trợ Range. Không chuyển qua image-optimization cache của Next.js. Byte đã tải về thiết bị khách không thể thu hồi.
- Không trả storage key, hash token hay danh sách RSVP ra public. Prisma không log query errors có thể chứa input người dùng.

## Kiểm thử tự động

- `npm test`: unit tests OTP/session policy, draft integrity, media validation, same-origin/body limit, ownership/revision và publishing/calendar/slug/RSVP/wish schemas/statistics.
- `scripts/test-publishing-local.mjs`: HTTP thật + PostgreSQL, kiểm tra response body và trạng thái DB, ownership, duplicate update, moderation, toggle, rate limit concurrent, expiry, revocation, collision unique index và cả ba theme.
- `scripts/test-publishing-browser.mjs`: Playwright CLI, đăng nhập OTP thật qua Mailpit, tạo draft trong editor, đồng bộ, upload ảnh/WAV tự tạo, xuất bản, browser context ẩn danh, RSVP/wish/moderation/toggle/unpublish/republish, desktop 1440px và mobile 390px, ảnh lazy-load được decode, không có lỗi console ngoài dự kiến.
- Artifacts và thông tin session fixture ở `.playwright-cli/` đã được Git ignore. Media test ở `.data/` đã được ignore. Không ghi OTP/session token vào báo cáo.

## Chạy lại local

Chỉ dùng PostgreSQL `khothiep_dev` trên loopback và Email provider Mailpit. Không chạy trên production. Khởi động Next.js với `npm run dev -- --hostname 127.0.0.1 --port 3000` và Mailpit bằng `npm run mailpit`.

Trong terminal khác, nạp môi trường mà không in secrets:

```sh
set -a
source .env.local
set +a
node --experimental-strip-types scripts/test-publishing-local.mjs --prepare
node --experimental-strip-types scripts/test-publishing-local.mjs --api
node_modules/.bin/playwright-cli -s=sprint6 open http://127.0.0.1:3000
node scripts/test-publishing-browser.mjs login
node scripts/test-publishing-browser.mjs create
node scripts/test-publishing-browser.mjs flow
node_modules/.bin/playwright-cli -s=sprint6 close
node --experimental-strip-types scripts/test-publishing-local.mjs --cleanup
```

Không chạy hai bộ test này đồng thời; nếu chạy lại API suite nhiều lần trong một phút có thể chạm rate limit owner thật. Cleanup chỉ chọn ID của tài khoản fixture `sprint6-…@example.test`, xác nhận các ID User/Account/Session/WeddingProject/MediaAsset có trước vẫn nguyên vẹn.

## Giới hạn

- Media storage vẫn chỉ local. R2/S3 production chưa cấu hình và không được tự bật.
- Không payment/entitlement, domain, deploy hoặc code LED/slide.
- Browser regression thực hiện với Chromium trên máy local; chưa chứng nhận Safari/iOS hoặc thiết bị thật.
- Nội dung công khai và media đã tải về không thể xóa khỏi máy khách bằng unpublish.
- Danh sách dashboard chưa có phân trang; cần bổ sung khi lượng RSVP/lời chúc thực tế lớn.
