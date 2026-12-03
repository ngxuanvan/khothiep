# Sprint 7: màn hình LED đám cưới

## Baseline và phạm vi

Sprint 6, PR #4, đã squash-merge thành `78c8a2d53aea8ad3c816ecedd0dac4b794048d41` sau khi review CI, migration, ownership/public media và chạy lại 47 test, lint, TypeScript, build. Sprint 7 nằm trên branch riêng `feat/sprint-7-wedding-led`.

Giữ nguyên Auth.js database sessions, InvitationRenderer, thiệp/RSVP/lời chúc và storage. Header chỉ thêm mục Màn hình LED, thu gọn khoảng cách điều hướng để vừa màn desktop. Không thêm package, payment, slideshow, MP4 hoặc deploy.

## Ranh giới kiến trúc

```text
WeddingProject (tùy chọn, thuộc cùng owner)
    └─ thao tác import rõ ràng → snapshot PresentationDocument
PresentationProject + revision
    ├─ editor / dashboard được bảo vệ bởi Auth.js + ownerId
    └─ publish → public projection → PresentationPlayer
                                   └─ PresentationStage (fit tỉ lệ)
                                      └─ LedPresentationRenderer
                                         ├─ StarBackgroundEngine (Canvas)
                                         ├─ CSS silk
                                         └─ StaticFallback
```

- `presentation-document.ts`: registry ba mẫu, palette cho từng mẫu, schema Zod và snapshot mapping. Bản mới không ghi tên/ngày demo vào tài khoản.
- `presentation-service.ts`: authorization, import, save theo baseRevision, publish/unpublish, public projection tối thiểu. Mỗi lần đọc public đều kiểm tra trạng thái/thời hạn/schema/version.
- `led-background-engine.ts`: lifecycle start/pause/restart/resize/destroy. Không cập nhật React mỗi frame; particle array cố định; chỉ một RAF đang chờ, DPR tối đa 1.5, clamp delta khi quay lại tab.
- Stage dùng ResizeObserver và style imperative để giữ tỉ lệ, không lưu kích thước mỗi frame vào React state. Có resize listener dự phòng khi thiếu ResizeObserver.
- Player xử lý F/Space/R/Escape, Fullscreen API, focus, tự ẩn controls, visibility và reduced motion. Input trong editor không bị phím tắt của preview chiếm dụng. Không có audio autoplay hoặc track nhạc trong MVP LED.

## Ba mẫu nguyên bản

1. Dải Ngân Hà Dịu: glow xanh tím chuyển động chậm, trường sao dày vừa, tên Lora serif cân giữa, ampersand nghiêng.
2. Lụa Hỷ Việt: bốn lớp nếp lụa CSS transform/opacity, đỏ son/đỏ rượu, Georgia serif, chữ hỷ và khung ngày trang trọng, bố cục hai họ cân xứng.
3. Đêm Sao Tĩnh Lặng: ít sao, sao băng thưa, tên sans-serif xếp dòng và căn trái, ngày ở góc dưới, tương phản bạc/hổ phách trên nền tối.

Không tải hoặc sao chép code, CSS, timeline hay asset của đối thủ. Các nền là code-native, không dùng ảnh tĩnh thay cho animation. Poster CSS tĩnh chỉ dành cho thư viện/fallback/reduced motion.

## Dữ liệu và migration

Migration `20261203120000_wedding_led` chỉ tạo enum PresentationStatus, bảng PresentationProject, unique index publicSlug, index owner/updatedAt và hai foreign key. Không sửa dữ liệu cũ, reset, seed lại hoặc xóa bảng.

Model chứa owner/sourceWeddingProjectId tùy chọn, title, templateKey/version, aspectRatio, status, content JSONB/version, revision, publicSlug, timestamps và thời hạn. Xóa thiệp nguồn đặt liên kết về null, không cascade xóa LED; nội dung snapshot vẫn độc lập. Không cần WeddingProject hoặc mua gói thiệp để tạo LED.

Nhập từ thiệp chỉ sao chép tên, nghi lễ, ngày, chuỗi âm lịch, bố mẹ hai họ và lời nhắn. Không copy RSVP, lời chúc hoặc ngân hàng. Không tự tính âm lịch; người dùng có thể nhập/sửa dòng âm lịch. Khi cập nhật lại, giữ palette/cỡ chữ/tốc độ LED. API xác minh quyền sở hữu thiệp nguồn trước khi đọc.

Lưu bản nháp bằng nút rõ ràng, không autosave. Khóa input trong khi save/import, không làm mất chữ nhập do response chậm. Có beforeunload và xác nhận trước điều hướng nội bộ khi còn sửa chưa lưu. Khi conflict, giữ nội dung đang nhập và yêu cầu tải lại sau khi tự sao lưu.

## Routes

- `/man-hinh-led`: giới thiệu và thư viện.
- `/man-hinh-led/mau/[templateSlug]`: preview chạy thật.
- `/tao-man-hinh-led/[templateSlug]?project=…`: editor trong tài khoản.
- `/dashboard/man-hinh-led`: nhiều thiết kế, mở lại/chỉnh sửa.
- `/trinh-chieu/led/[publicSlug]`: player công khai không có header/footer.
- `/api/presentations`, `/api/presentations/[id]`, `/api/presentations/source`: API private.
- `/api/public/presentations/[slug]`: GET-only, projection template/aspectRatio/content, không owner/project/source IDs hoặc revision.

Public slug ngẫu nhiên 96 bit, unique constraint và retry collision, không dùng ID nội bộ. Public page/API đều noindex và không cache dữ liệu public qua request. Unpublish thu hồi request mới; không thể xóa nội dung đã tải vào browser đang mở. Player nạp snapshot một lần, không polling hoặc tự thay nội dung giữa buổi tiệc.

API mutations xác minh same-origin/session/owner, bounded JSON, strict schema và revision. Rate limit PostgreSQL dùng HMAC owner key: tạo 10/phút, cập nhật 60/phút. Không nhận HTML/font URL/script từ client. Màu chỉ chọn trong palette registry. Không log dữ liệu cá nhân.

## Kiểm chứng thực tế

- Unit: tổng 53 test, gồm schema/calendar/palette, trạng thái, snapshot sâu độc lập, engine lifecycle, một RAF, pause/resume/restart/destroy và DPR cap.
- API HTTP + PostgreSQL thật: tạo nhiều thiết kế độc lập, invalid data không ghi DB, 401/404 ownership, cross-owner source import bị chặn, explicit snapshot refresh, năm tỉ lệ, revision conflict không ghi đè, publish/ẩn/expiry/republish, projection response body và CSRF.
- Playwright CLI, Chromium thật: đăng nhập Email OTP qua Mailpit; tạo/sửa/lưu/reload; import và thay đổi thiệp gốc để xác nhận không live-bind; explicit refresh; 15 tổ hợp template–ratio; fullscreen và F/Space/R/Escape; context ẩn danh; unpublish page/API 404; reduced motion; Canvas-unavailable fallback; desktop 1440px, public fullscreen 1920×1080, mobile 390px; không console error/overflow ngoài dự kiến.
- Visibility browser test phát sự kiện với `document.hidden` được mô phỏng; unit/lifecycle xác nhận pause/destroy. Chưa thay thế được việc thử nền/foreground trên TV thật.
- Kiểm tra thực tế năm lần đổi Canvas → CSS trong editor: tối đa một RAF LED, không còn RAF LED sau unmount. Guard điều hướng được kiểm tra bằng cách hủy confirm và xác nhận nội dung chưa lưu còn nguyên.
- Bộ test tạo tài khoản/thiệp/LED riêng. Cleanup chỉ xóa fixture tự tạo và so sánh toàn bộ ID dữ liệu User/Account/Session/WeddingProject/MediaAsset/RSVP/Wishes/Presentation có trước.

## Đo hiệu năng local

Chromium development build, fullscreen 1920×1080, warm-up 2 giây + mẫu liên tục 10 giây/theme; có HMR và instrumentation của automation. FPS đo nhịp requestAnimationFrame, không phải chứng nhận frame được phát ra bộ xử lý LED.

| Mẫu | FPS | P95 frame ms | Main-thread bận | CPU browser* | JS heap trước → sau (MB) | DOM node delta |
|---|---:|---:|---:|---:|---:|---:|
| Ngân Hà Dịu | 60.1 | 16.8 | 4.5% | 43.1% | 20.3 → 20.1 | 0 |
| Lụa Hỷ Việt | 60.0 | 16.8 | 4.7% | 45.5% | 18.1 → 18.6 | 0 |
| Đêm Sao | 60.1 | 16.7 | 4.0% | 44.6% | 19.7 → 19.2 | 0 |

*CPU tính từ delta CPU time của các process trong browser kiểm thử, 100% tương đương một logical CPU core; không phải phần trăm CPU toàn máy. Canvas draw trung bình lần lượt 0.15ms và 0.06ms/frame. CDP listener delta theo mẫu là +2/+2/0 (gồm runtime dev/browser), không suy ra leak từ số này. Kiểm tra RAF cleanup riêng đạt; các mẫu heap ngắn và GC không đủ chứng nhận chạy nhiều giờ.

Chưa đo/certify 4K, màn LED/TV vật lý, Safari/iOS, multi-screen sync hoặc soak nhiều giờ. Cần rehearsal trên thiết bị nhà hàng. Trang đã tải xong có thể tiếp tục animation cục bộ khi mất mạng; chưa có cache offline/đóng gói offline đảm bảo reload không cần mạng.

## Chạy lại

Chỉ dùng loopback `khothiep_dev`, Next.js `127.0.0.1:3000` và Mailpit local. Không dùng credentials production. Không in OTP hoặc session token.

```sh
# Terminal riêng: npm run dev -- --hostname 127.0.0.1 --port 3000
# Terminal riêng: npm run mailpit
set -a
source .env.local
set +a
node --experimental-strip-types scripts/test-led-local.mjs --prepare
node --experimental-strip-types scripts/test-led-local.mjs --api
node_modules/.bin/playwright-cli -s=led open http://127.0.0.1:3000/man-hinh-led
node scripts/test-led-browser.mjs login
node scripts/test-led-browser.mjs flow
node scripts/test-led-browser.mjs guard
node scripts/test-led-browser.mjs lifecycle
node scripts/test-led-browser.mjs performance
node_modules/.bin/playwright-cli -s=led close
node --experimental-strip-types scripts/test-led-local.mjs --cleanup
npm test
npm run lint
npx tsc --noEmit
npm run build
git diff --check
```

Không chạy song song các browser suite. Nếu cố ý chạy lại nhiều lần, rate limit owner vẫn áp dụng. Artifacts/session fixture trong `.playwright-cli/` được Git ignore. API/browser suite local không nằm trong CI vốn không có PostgreSQL/Mailpit.
