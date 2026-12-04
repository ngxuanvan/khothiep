# Sprint 8 — Slide ảnh cưới độc lập

## Phạm vi và kiến trúc

Slide ảnh hoạt động độc lập với thiệp cưới: chỉ cần tài khoản, không cần
`WeddingProject` hoặc giao dịch mua hàng. Auth.js và database sessions giữ nguyên.
`PresentationStage` được dùng chung để bố trí năm tỉ lệ; slideshow có renderer,
timeline, player và media ownership riêng. LED và `InvitationRenderer` giữ nguyên.

| Route | Chức năng |
| --- | --- |
| `/slide-anh-cuoi` | Thư viện ba mẫu |
| `/slide-anh-cuoi/mau/[templateSlug]` | Demo nguyên bản với ảnh SVG minh họa |
| `/tao-slide-anh-cuoi/[templateSlug]?project=…` | Editor có kiểm tra chủ sở hữu |
| `/dashboard/slide-anh-cuoi` | Danh sách thiết kế của tài khoản |
| `/trinh-chieu/slide/[publicSlug]` | Player công khai cho thiết kế đã xuất bản |
| `/api/slideshows` | Liệt kê/tạo thiết kế thuộc tài khoản |
| `/api/slideshows/[id]` | Đọc/lưu/xuất bản/tạm ẩn, optimistic revision |
| `/api/slideshows/[id]/media` | Upload ảnh hoặc một track |
| `/api/slideshows/[id]/media/[assetId]` | Xóa media có revision |
| `/api/slideshows/[id]/media/[assetId]/content` | Media riêng tư của chủ sở hữu |
| `/api/public/slideshows/[slug]` | Projection công khai tối thiểu |
| `/api/public/slideshows/[slug]/media/[assetId]` | Media được tham chiếu trong thiết kế công khai |

### Ba mẫu

- **Ký Ức Trắng:** khung sáng màu ngà, typography serif, chuyển mờ.
- **Khung Phim Tình Yêu:** nền tối, bố cục điện ảnh, tên và chú thích góc dưới,
  chuyển ngang.
- **Vườn Hồng Chung Đôi:** khung vòm màu hồng, serif nghiêng, chuyển zoom nhẹ và
  chuyển động ảnh bằng CSS. Giảm chuyển động sẽ tắt hiệu ứng trang trí.

Các mẫu, CSS và SVG minh họa được viết riêng. Thiết kế mới bắt đầu với nội dung
trống; dữ liệu demo chỉ dùng ở trang xem mẫu. Không đưa nhạc/ảnh bên thứ ba vào Git.

## Dữ liệu

Migration additive `20261204180000_wedding_slideshow` tạo `SlideshowProject` và
`SlideshowAsset`; chỉ bổ sung relations trên `User`. Không đổi cấu trúc hoặc
chuyển dữ liệu `MediaAsset`, `WeddingProject`, `PresentationProject`.

- `SlideshowProject`: owner, title, template, tỉ lệ, JSONB document có version,
  revision, trạng thái, public slug ngẫu nhiên, thời hạn và timestamps.
- `SlideshowAsset`: owner, slideshow, loại ảnh/nhạc, private storage key,
  filename, MIME thực tế, byte size, kích thước ảnh và timestamp.
- Document: tên cặp đôi/lời nhắn tùy chọn, ảnh bìa, loop; mỗi slide có asset ID,
  thời lượng, transition, crop/focal point, caption và thứ tự. Nhạc có asset ID,
  bật/tắt, loop và volume.
- Không lưu binary/base64 trong PostgreSQL hoặc JSONB.

## Editor và an toàn lưu dữ liệu

Lưu thủ công, cảnh báo khi rời trang còn thay đổi, khóa mutation đồng thời trên
client. Upload nhiều ảnh tuần tự sử dụng revision mới nhất. Server cập nhật
revision trong transaction, kiểm tra owner và revision; tab cũ nhận 409. Nội dung
đang nhập được giữ lại và có thể tải JSON dự phòng, không tự ghi đè server.
JSON dự phòng chứa tham chiếu asset, không chứa file ảnh/nhạc.

Có kéo thả bằng tay nắm và nút lên/xuống cho keyboard/mobile; chọn ảnh bìa làm
ảnh mở đầu/chạy lại, thay/xóa ảnh, crop cover/contain và focal point, caption,
thời lượng 2–60 giây, Fade/Slide/Zoom. Tối đa 40 ảnh và 200 MB tổng media mỗi
thiết kế trong MVP; đây là giới hạn thử nghiệm, chưa phải entitlement thương mại.

## Player và hiệu năng

- `TimelineEngine` dùng `performance.now()`; không tích lũy thời gian bằng timer.
- Một RAF cập nhật transform/opacity qua refs. React chỉ đổi state khi đổi scene,
  buffering hoặc người dùng thao tác; thời gian còn lại được cập nhật mỗi giây.
- `PreloadQueue` chỉ giữ tối đa ba entry (ảnh hiện tại, ảnh trước đang chuyển,
  ảnh kế tiếp; sau chuyển cảnh có thể chuẩn bị hai ảnh tiếp). Không tải toàn album.
- Fetch có AbortController, giải mã trước khi đổi ảnh, revoke blob URL và bỏ
  tham chiếu ảnh khi loại khỏi queue/unmount. Không tạo ImageBitmap.
- Tối đa hai layer. Ảnh hiện tại được giữ khi ảnh tiếp lỗi; có retry và fallback
  tĩnh hiển thị tên cặp đôi. Timeline dừng trong lúc buffering/tab ẩn.
- Một HTMLAudioElement, không phát trước tương tác; volume/loop, tạm dừng,
  thay nguồn sẽ dừng track cũ, unmount sẽ pause/xóa src/load để giải phóng.
- Fullscreen, restart, previous/next, loop, còn thời gian, tự ẩn controls;
  phím F/Space/R/←/→/Escape, bỏ qua khi đang nhập form.
- Reduced motion chuyển ảnh tĩnh và tắt animation trang trí.

## Media và bảo mật

Ảnh JPEG/PNG/WebP được kiểm tra chữ ký, giải mã bằng Sharp với giới hạn pixels,
xoay theo metadata, resize tối đa 2400 px và chuẩn hóa WebP. Giới hạn ảnh 8 MB,
nhạc 20 MB. MP3/WAV/Ogg được nhận diện chữ ký; không coi đó là bộ quét mã độc hoặc
xác minh đầy đủ codec. Các codec không được trình duyệt hỗ trợ có thông báo lỗi.

Mutation dùng session phía server, same-origin, body limit và rate limit dùng
PostgreSQL theo tài khoản. Storage key sinh phía server, không lấy từ client.
Mỗi asset phải cùng owner và slideshow; document không được tham chiếu project khác.
Đầu ra public không có owner ID, project ID, storage key hoặc filename riêng tư.
Tên/caption được React escape và schema chặn markup/ký tự điều khiển.

Upload/thay media yêu cầu tạm ẩn thiết kế, tránh vô tình công khai file mới.
Draft/unpublished/expired không được đọc public. Tắt nhạc loại asset audio khỏi
projection và thu hồi public audio; chủ sở hữu vẫn đọc được. Media private và
public đều `private, no-store`, có `nosniff`; audio hỗ trợ byte/suffix Range.
Tạm ẩn thu hồi quyền ở request mới; không thể thu hồi byte mà người xem đã tải
vào RAM hoặc lưu xuống máy trước đó.

`MediaStorage` local hiện có được tái sử dụng, không nới guard production.
Production chưa có R2/S3 provider; upload/đọc file local trong production tiếp tục
bị từ chối. Object cũ được xóa sau commit; nếu filesystem lỗi có thể còn orphan
object, cần job đối soát trước khi vận hành thương mại, không xóa object mới đã commit.

## Kiểm thử có thể chạy lại

Yêu cầu Node theo `.nvmrc`, dependencies đã cài, PostgreSQL `khothiep_dev` trên
loopback và `.env.local` riêng. Không dùng production URL. Các script tự chặn DB
khác và ghi fixture/token vào `.playwright-cli` đã Git ignore; không commit artifact.

```sh
npm test
npm run lint
npx tsc --noEmit
npm run build
git diff --check
```

API/browser dùng dev server tại `http://127.0.0.1:3000`, Mailpit local cho OTP:

```sh
node --env-file=.env.local --experimental-strip-types scripts/test-slideshow-local.mjs --prepare
node --env-file=.env.local --experimental-strip-types scripts/test-slideshow-local.mjs --api
node --env-file=.env.local --experimental-strip-types scripts/test-slideshow-local.mjs --soak-fixtures
```

Browser scripts `test-slideshow-browser.mjs`, `test-slideshow-extra.mjs` và
`test-slideshow-formats.mjs` dùng Chromium thật qua Playwright CLI. Các file nhạc
MP3/Ogg synthetic được tạo bằng FFmpeg local từ WAV fixture trước test formats;
không cần hoặc cài FFmpeg vào ứng dụng. Xóa ảnh/nhạc trong browser cần xác nhận
dialog native, không tự động xác nhận dialog của người dùng.

```sh
node_modules/.bin/playwright-cli -s=slide open http://127.0.0.1:3000/slide-anh-cuoi
node --env-file=.env.local --experimental-strip-types scripts/test-slideshow-browser.mjs login
node --env-file=.env.local --experimental-strip-types scripts/test-slideshow-browser.mjs flow
node --env-file=.env.local --experimental-strip-types scripts/test-slideshow-browser.mjs delete
node --env-file=.env.local --experimental-strip-types scripts/test-slideshow-extra.mjs
ffmpeg -nostdin -hide_banner -loglevel error -n -i .playwright-cli/slide-files/music.wav -codec:a libmp3lame .playwright-cli/slide-files/music.mp3
ffmpeg -nostdin -hide_banner -loglevel error -n -i .playwright-cli/slide-files/music.wav -codec:a libopus .playwright-cli/slide-files/music.ogg
node --env-file=.env.local --experimental-strip-types scripts/test-slideshow-formats.mjs
node_modules/.bin/playwright-cli -s=slide close
```

Sau khi đóng dev server, build và chạy `npm run start -- --hostname 127.0.0.1
--port 3000`, chạy `node scripts/test-slideshow-soak.mjs`. Bài này bắt buộc tối
thiểu 30 phút thực, ba Chromium process độc lập 1920×1080, mỗi mẫu 40 ảnh,
chuyển cảnh 2 giây, WAV loop có thao tác phát và volume 0. Không rebuild hoặc
sửa source trong lúc chạy. Kết quả ở `.playwright-cli/slide-soak-results.json`.
40 asset mỗi mẫu được tạo từ năm ảnh synthetic 1440×960, không phải album ảnh
khách hàng hoặc bài tải tối đa độ phân giải 2400 px.

**Giới hạn phép đo:** player/renderer chạy production build thật; DB metadata
thật nhưng media synthetic được route.fulfill trong browser test qua HTTP worker
loopback. Điều này giữ nguyên guard production của local storage. Bài soak không
xác nhận production object-storage delivery. Ownership/revocation/cache/Range
được kiểm tra qua API dev thật riêng. FPS là nhịp RAF, không phải tốc độ quét LED.
CPU là tổng CPU process Chromium theo phần trăm một core; RSS cộng các process có
thể tính trùng shared pages, không đồng nghĩa RAM vật lý hoặc GPU memory.

Sau soak, chuyển lại dev server rồi chạy `--api` và `--quota`; `--quota` kiểm tra
40 asset kể cả ảnh đã tháo khỏi document, thất bại không làm đổi revision/DB.
Sau khi cửa sổ một phút của API suite hết, `--limits` tạo 10 thiết kế test và
xác nhận lần thứ 11 bị chặn 429, không chèn thêm row. Không xóa rate counter để
ép kết quả test. Các script có chốt từ chối DB ngoài loopback hoặc production.
Chạy `--cleanup` chỉ dọn tài khoản/rows/files có marker test của chính bài kiểm
tra và đối chiếu toàn bộ ID đã tồn tại trước đó, không xóa tài khoản thật.

## Kết quả chạy dài ngày 04/12/2026

Production-local, 21:45–22:15 giờ Việt Nam. Ba browser đều chạy liên tục hơn
1800 giây, đi qua đủ 40 asset; không có lỗi JavaScript/audio, tối đa hai scene
và ba entry preload. Pause/resume audio, fullscreen/exit và reduced motion cuối
bài đều đạt. Source renderer giữ nguyên trong suốt bài đo, đối chiếu SHA-256.

| Mẫu | Thời gian thực (giây) | Khoảng FPS theo mẫu đo | p95 frame (ms) | JS heap đầu → cuối (MiB) | CPU (% một core) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Ký Ức Trắng | 1816,6 | 59,92–60,03 | 16,7–16,8 | 8,48 → 5,49 | 5,2–7,9 |
| Khung Phim Tình Yêu | 1814,2 | 59,92–60,03 | 16,7–16,8 | 9,17 → 5,26 | 5,9–9,3 |
| Vườn Hồng Chung Đôi | 1811,7 | 59,47–60,03 | 16,7–16,8 | 8,97 → 5,94 | 21,6–32,0 |

JS heap toàn bài nằm khoảng 4,98–9,17 MiB mỗi renderer. RSS tổng các process mỗi
browser dao động 501–712 MiB theo `ps`, có thể cộng trùng shared pages; không coi
đó là phép đo RAM vật lý/GPU. Vườn Hồng dùng CPU cao hơn do zoom liên tục. Chưa
quan sát thấy heap tăng liên tục trong 30 phút, không kết luận không thể có leak
khi chạy nhiều giờ. Hai lần harness lỗi trước đó không được tính là bài đạt:
server fixture bị chặn bởi CLI đồng bộ, và CLI timeout sau khi in JSON. Đã sửa
harness bằng HTTP worker và xử lý chỉ kết quả JSON hoàn chỉnh khi CLI thoát chậm.

Sau bài soak đã chỉnh đồng bộ nhãn Lặp khi editor khởi tạo lại timeline do sửa
album; không đổi TimelineEngine, preload, RAF hoặc audio. Lỗi được tái hiện trên
Chromium trước khi sửa và có browser regression khi đổi thứ tự ảnh.

## Kết quả kiểm thử chức năng

- `npm test`: 65/65, không skip; lint, TypeScript, production build và
  `git diff --check` đều đạt sau bản sửa cuối.
- HTTP + PostgreSQL local: CRUD, chuẩn hóa ảnh, thay/xóa file, crop/thứ tự,
  revision race (một thành công/một 409), ownership/CSRF, publish, thu hồi public
  page/media khi tạm ẩn/hết hạn, audio tắt không được public, Range và media thiệp
  cưới cũ đều đạt; có assertion revision, content và asset rows trong database.
- Quota: 40 asset ảnh, kể cả asset không còn trong document; upload bị chặn
  không thay đổi revision, content hoặc asset rows. Rate limit tạo thiết kế:
  10 thành công, lần 11 trả 429, không chèn thêm row.
- Chromium thật: đăng nhập Email OTP qua Mailpit; upload nhiều ảnh, native drag
  và nút sắp xếp, cover/crop/caption/thời lượng/chuyển cảnh, save/reload, thay/xóa
  ảnh, upload/thay/xóa audio, volume/loop/pause, kiểm tra không autoplay và chỉ một
  track; ba mẫu × năm tỉ lệ, public ẩn danh/fullscreen/phím tắt/reduced motion,
  mobile 390 px và desktop 1440 px không tràn ngang đều đạt.
- JPEG/PNG/WebP đều được upload và chuẩn hóa WebP; WAV/MP3/Ogg Opus được Chromium
  giải mã/phát thật. Codec khác hoặc Safari/iOS chưa được xác nhận.
- Hai tab có 409, giữ nội dung tab cũ và nút export; mất ảnh/mạng có tên cặp đôi
  tĩnh và retry; SPA navigation dừng audio, xóa nguồn và RAF về 0; LED demo cũ
  vẫn chạy canvas. Browser suite được chạy lại sau sửa nhãn Lặp.
- Chỉ dọn test users/rows/files có marker của suite. Đối chiếu ID cả 10 model
  trước/sau, mọi bản ghi đã có trước bài test được bảo toàn. Không reset database.

## Giới hạn và bước tiếp theo

- Chưa có production storage/provider credentials, deploy hoặc offline package.
- Chưa xuất MP4, AI video, payment, tự đồng bộ màn hình hoặc audio transcoding.
- Chưa xác nhận TV/LED 4K, Safari/iOS hoặc chạy nhiều giờ.
- Editor lưu thủ công; JSON dự phòng chưa có quy trình import tự động.
- Cần lifecycle quota theo gói, quét/giải mã audio sâu hơn, orphan-object cleanup
  và theo dõi vận hành trước khi thương mại hóa.
- SlideshowAsset độc lập; chưa chia sẻ thư viện file với WeddingProject để giữ
  ranh giới quyền và không ảnh hưởng media cũ.
