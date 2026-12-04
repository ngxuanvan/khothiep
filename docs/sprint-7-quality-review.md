# Review chất lượng Sprint 7 — 04/12/2026

## Phạm vi và bảo toàn

Review PR #5 trên `feat/sprint-7-wedding-led`. Không đổi Auth.js, database sessions, thiệp cưới, schema/migration, dependencies hoặc triển khai production. `AGENTS.md` và `.agents/skills` của người dùng được giữ ngoài commit. Test sử dụng hai tài khoản tổng hợp `led-test-…@example.test` và các project riêng, không dùng thiệp khách hàng.

Áp dụng frontend-design, web-design-guidelines, vercel-react-best-practices và playwright-cli đang có trong repository. Giữ thương hiệu, bảng màu và ba hướng thiết kế đã duyệt.

## A. UI/UX từng mẫu

| Mẫu | Đánh giá thực tế | Điểm cần lưu ý |
|---|---|---|
| Dải Ngân Hà Dịu | Lora có bộ ký tự tiếng Việt, cặp tên cân giữa, màu tím dịu và trường sao/chuyển động chậm. | Bản trước review bị sát mép trên/dưới ở 21:9 khi tên đầy đủ, hai họ và ngày âm cùng hiển thị. Đã có safe frame và fit. |
| Lụa Hỷ Việt | Bố cục hai họ rõ, sắc son/vàng ấm, chữ hỷ và khung ngày trang trọng. Nếp lụa có animation thật, không đổi bộ nhận diện. | Nhiều nội dung làm chữ nhỏ; nên dùng tên gọi ngắn và lời nhắn gọn. Không tự đổi màu của theme. |
| Đêm Sao Tĩnh Lặng | Tương phản tốt, tên sans lớn căn trái, sao băng thưa. Ngày vẫn ở phía dưới bên phải trên màn ngang. | Ngày chuyển vào flow để không chồng nội dung dài. Màn dọc có thứ tự đọc riêng. |

Browser đã kiểm tra 30 tổ hợp: ba mẫu × năm tỷ lệ × nội dung thông thường/nội dung ở giới hạn tối đa (tên 100 ký tự, gia đình 120, lời nhắn 400, cỡ chữ 140%). Đo text range và các khối: không vượt safe frame, không chồng khối. Các tên tiếng Việt có dấu được xem bằng screenshot thực tế. Vùng an toàn tối thiểu 8% là theo stage kỹ thuật số; không bảo đảm màn nhà hàng crop lớn hơn hoặc được cấu hình sai tỷ lệ.

Mobile editor 390×844: không tràn ngang; control nhập liệu/button đang bật cao ít nhất 44px. Giữ bố cục hiện tại. UI giải thích lần lưu đầu, tự lưu, khôi phục, xung đột, link công khai và giới hạn tên dài. Nội dung quá dài được thu nhỏ, không tự cắt/xóa; không thể hứa dễ đọc ở mọi khoảng cách/LED pixel pitch.

## B. Các lỗi/rủi ro đã xử lý

- Safe frame + đo fit khi nội dung/font/viewport thay đổi; không đo layout mỗi frame. Cleanup ResizeObserver và font listener.
- Ngày của Đêm Sao nằm trong flow, tránh đè lên lời nhắn/hai họ khi dữ liệu dài.
- Controls tự ẩn cả khi public link mới mở, chưa có tương tác pointer; vẫn giữ controls khi người dùng keyboard đang focus nút.
- Mutation LED ghi và đọc acknowledgement trong cùng transaction, giữ row lock đến khi lấy đúng revision vừa ghi. Hai request cùng revision: một thành công, một 409; database và response của request thắng trùng nhau.
- Request editor có timeout 15 giây gồm cả đọc body. Abort khi unmount; response muộn không thay URL trang người dùng đã chuyển đến.

Vị trí review (đã sửa):

```text
src/components/presentation/presentation.module.css:13 - [P1] safe frame và nội dung dài ở 21:9
src/components/presentation/led-presentation-renderer.tsx:50 - [P1] fit theo content/font/resize, cleanup observer
src/components/presentation/presentation-player.tsx:29 - [P2] auto-hide khi vừa mở link
src/components/presentation/presentation-editor.tsx:100 - [P1] autosave acknowledgement và edit trong request
src/components/presentation/presentation-editor.tsx:86 - [P1] timeout/abort, response muộn sau điều hướng
src/lib/presentation-service.ts:52 - [P1] transaction giữ đúng revision được xác nhận
```

## C. Autosave và khôi phục

- Tạo lần đầu qua nút Lưu vào tài khoản, tránh tự POST lại sau phản hồi không xác định và vô tình tạo nhiều thiết kế. Sau đó debounce 2 giây; nút Lưu thủ công được giữ.
- Chỉ một mutation đang chờ. Người dùng vẫn gõ được trong autosave; edit phát sinh sau request không bị đánh dấu đã lưu và được gửi với revision mới ở lượt sau.
- Hiển thị đang lưu/đã lưu/lỗi. Khi 409 hoặc mạng lỗi, dừng tự lưu; không rebase hoặc ghi đè âm thầm. Có Thử lưu lại, Tải bản dự phòng và Lưu thành thiết kế mới khi conflict.
- sessionStorage có version, key theo tài khoản/project và tách theo tab; không chứa credentials. Chỉ xóa bản dự phòng của lượt được server xác nhận khi không còn edit mới. Reload hiện lựa chọn khôi phục, không ghi đè server trước khi kiểm tra revision.
- Parser dự phòng cho phép nội dung đang nhập dở/chưa hợp lệ để sửa trong UI; API vẫn dùng write schema nghiêm ngặt. Bản JSON hỏng được giữ nguyên để tải về, không tự xóa.
- sessionStorage bị chặn/đầy: báo rõ, vẫn giữ state trong trang và vẫn có thể lưu server hoặc tải JSON. Đây không phải backup bền vững sau khi đóng tab/mất thiết bị. File dự phòng có thể chứa thông tin hai họ; không chia sẻ công khai.
- Thời hạn trình chiếu không thuộc autosave; chỉ áp dụng bằng thao tác xuất bản rõ ràng. Lưu thiết kế đã published cập nhật nội dung cho lần mở link tiếp theo; player đang mở giữ snapshot.

## D. Kiểm thử chức năng đã chạy

- Email OTP thật qua Mailpit trong development, bằng tài khoản test riêng.
- API HTTP + PostgreSQL thật: create/save/import/snapshot/owner/401/404/CSRF/revision race/publish/unpublish/expiry/projection; assert cả DB và nội dung response.
- Browser Chromium: lưu/reload, 15 template–ratio, public ẩn danh, F/Space/R/Escape, fullscreen, auto-hide từ lúc mở, reduced motion, Canvas-unavailable fallback, mobile.
- Autosave: debounce, gõ trong request chậm, lưu thủ công không đua autosave, hai tab, lưu bản sao, mạng lỗi, mất response sau khi server đã ghi, reload/khôi phục, title trống/nội dung chưa hợp lệ, quota, storage không khả dụng, tải JSON và giữ JSON hỏng. Có đối chiếu PostgreSQL thật.
- Điều hướng thật qua confirm trong lúc autosave: sau response muộn vẫn ở dashboard và bản dự phòng chưa xác nhận vẫn còn.
- Guard: hủy rời trang giữ nguyên chữ chưa lưu. Năm lần Canvas→CSS unmount: tối đa một RAF LED, không còn RAF LED sau unmount.
- `npm test`: 58/58. Lint, TypeScript, production build và diff check đạt trước lượt soak production. Không báo Google OAuth đăng nhập mới PASS: không thực hiện đăng nhập Google trong nhiệm vụ này.

API private được thử ở development. Probe dùng cookie development trên production HTTP local nhận 401 do `auth-session.ts` dùng `__Secure-authjs.session-token` và Secure ở production. Không hạ bảo mật cookie để chạy test; runtime production local trong bài soak chỉ phục vụ các public player tổng hợp.

## E. Phương pháp đo chạy dài

Apple M5, RAM 16 GiB, 10 logical cores; Chromium headless 158, viewport/fullscreen 1920×1080, DPR 1. Ba mẫu chạy đồng thời trong ba browser riêng. Bản `next build` + `next start` chỉ bind `127.0.0.1:3000`. Không thay source/rebuild/restart runtime trong lượt production này.

Mỗi mẫu warm-up 2 giây, rồi tối thiểu 30 phút thật. Bounded histogram cho frame time; mẫu điểm heap/DOM/listeners và delta CPU process lấy khoảng 32 giây/lần. FPS là nhịp rAF của browser, không phải phép đo scanout của bộ xử lý màn LED. CPU 100% tương đương một logical core của các process trong browser đó, không phải phần trăm CPU toàn máy. JS heap không phải tổng RAM/browser/GPU.

Không sử dụng delta TaskDuration giữa các CDP session được mở lại vì counter không cùng kỳ đo. Lượt development bị HMR khởi tạo lại Canvas ở phút 17 đã bị loại, không tính là đạt 30 phút.

**Lượt production hoàn tất:** 16:55:02–17:25:48 ngày 04/12/2026, Asia/Ho_Chi_Minh. Mỗi mẫu chạy liên tục ít nhất 30 phút trước khi bắt đầu thao tác vận hành. Kiểm tra hash xác nhận source LED không đổi trong lượt đo. Không reload, không tab ẩn ngoài ý muốn, không lỗi runtime.

| Mẫu | Liên tục trước thao tác | FPS trung bình | Khoảng FPS theo mẫu ~32s | P95 frame cao nhất (ms) | CPU trung bình (% một lõi) | JS heap đầu → cuối (MiB) |
|---|---:|---:|---:|---:|---:|---:|
| Ngân Hà Dịu | 30m35s | 59.91 | 58.60–60.04 | 16.8 | 24.63 | 5.79 → 4.55 |
| Lụa Hỷ Việt | 30m38s | 59.90 | 58.58–60.03 | 16.8 | 22.48 | 6.33 → 4.28 |
| Đêm Sao Tĩnh Lặng | 30m40s | 59.91 | 58.67–60.03 | 16.8 | 22.93 | 5.88 → 4.62 |

DOM nodes đầu/cuối: 132→125, 137→121, 131→113. Listener mỗi browser: 369→359; các điểm đo sau warm-up ổn định, không tăng dần. Heap không có xu hướng tăng trong cửa sổ này, nhưng không suy ra không thể có leak khi chạy nhiều giờ hoặc trong GPU/native memory. Một số khoảng đo giảm FPS xuống ~58.6; không tuyên bố mọi frame đều 60 FPS. P95 là percentile theo khoảng đo, không phải frame tệ nhất tuyệt đối.

Sau continuous run đã thử offline 5 giây, 20 lượt resize/mẫu, fullscreen exit/reenter, mô phỏng document.hidden/visibilitychange và reduced motion. Có hậu kiểm riêng kiểm tra frame Canvas/CSS currentTime, pause thực sự, stage bounds/tỷ lệ và auto-hide trên production local. Không gọi chế độ mô phỏng visibility là kiểm thử TV background thực tế.

## F. CI và ranh giới xác nhận

CI chạy unit/lint/TypeScript/build. Browser/API/soak yêu cầu local PostgreSQL và Mailpit, không nằm trong CI hiện tại. Không có workflow deploy. Trạng thái CI mới nhất được hiển thị trực tiếp trên PR #5.

## G. Chưa xác nhận

- TV/LED vật lý, bộ xử lý/overscan của nhà hàng, 4K, Safari/iOS, pixel pitch/khoảng cách đọc và chạy nhiều giờ.
- Cold reload khi mất mạng: chưa có offline package/service worker. Sau khi đã tải xong, nội dung/animation không cần fetch định kỳ.
- Unpublish/expiry thu hồi request mới; không xóa nội dung đã tải trong browser đang mở.
- Không có tự gộp phiên bản hoặc sửa tay từng field khi conflict. Bản sao mới/JSON dự phòng là đường lui an toàn hiện tại.
- Khả năng đọc xa cần rehearsal với nội dung tên thật trên thiết bị sự kiện. Tên/nhắn quá dài vẫn làm chữ nhỏ dù không bị crop.
- Lần POST tạo mới chưa có idempotency key: nếu mất xác nhận lần lưu đầu, kiểm tra dashboard trước khi chủ động tạo lại. Không tự retry POST.

## H. Chạy lại

Xem các bước chuẩn bị fixture/browser/soak trong `sprint-7-wedding-led.md`. Chỉ chạy trên `khothiep_dev` loopback; không in token/OTP hoặc dùng dữ liệu khách hàng. Đã cleanup sau khi đóng toàn bộ browser test: chỉ xóa fixture có ID và marker đã ghi nhận, đối chiếu toàn bộ ID dữ liệu có trước thành công. Không mất User, Account, Session, WeddingProject, MediaAsset, RSVP, lời chúc hoặc LED của người dùng.

Đề xuất merge vào main cho phạm vi MVP khi CI của commit review đạt. Rehearsal thiết bị sự kiện và các giới hạn trên vẫn cần xử lý trước khi cam kết vận hành trên TV/LED cụ thể. Không tự merge hoặc deploy trong nhiệm vụ review này.
