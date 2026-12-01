# KhoThiệp — Product Context

## Product

KhoThiệp là nền tảng tạo thiệp cưới trực tuyến dành cho các cặp đôi Việt Nam. Sản phẩm giúp người dùng chọn mẫu, nhập thông tin lễ cưới, xem trước trực tiếp và chuẩn bị một thiệp có thể chia sẻ mà không cần kiến thức thiết kế hay lập trình.

## Primary users

- Cô dâu, chú rể và người thân đang chuẩn bị đám cưới tại Việt Nam.
- Người dùng chủ yếu thao tác trên điện thoại, có mức độ thành thạo công nghệ khác nhau.
- Người dùng cần hoàn thành thiệp nhanh, nhưng vẫn muốn nội dung đúng phong tục và có cảm giác cá nhân.

## Core jobs

1. Tìm và đánh giá một mẫu thiệp phù hợp.
2. Điền thông tin hai bên gia đình, nghi lễ, thời gian, địa điểm và lời mời.
3. Xem ngay thay đổi trên thiệp trước khi xuất bản.
4. Lưu bản nháp an toàn để có thể quay lại hoàn thiện.
5. Trong các giai đoạn sau, xuất bản và chia sẻ thiệp, nhận RSVP và lời chúc.

## Brand personality

- Hiện đại, tinh tế và ấm áp.
- Rõ ràng, dễ dùng, tôn trọng ngôn ngữ và phong tục cưới Việt Nam.
- Hình ảnh thanh lịch nhưng không xa cách; thao tác quen thuộc với người dùng phổ thông.

## Experience principles

- Tiếng Việt là ngôn ngữ mặc định trong toàn bộ trải nghiệm khách hàng.
- Mobile-first, nút bấm đủ lớn, biểu mẫu chia thành các bước ngắn và dễ hiểu.
- Phản hồi trực tiếp: thay đổi trong biểu mẫu phải xuất hiện ngay trên bản xem trước.
- Không làm người dùng mất dữ liệu: bản nháp được lưu cục bộ, trạng thái lưu phải minh bạch và lỗi dữ liệu không được làm ứng dụng sập.
- Không tạo cảm giác đã mua hoặc đã xuất bản khi thanh toán và quyền truy cập thương mại chưa được triển khai.
- Các lựa chọn Basic/Premium ở giai đoạn nghiên cứu chỉ cho phép trải nghiệm chỉnh sửa cục bộ.

## Accessibility baseline

- Ưu tiên HTML ngữ nghĩa, nhãn biểu mẫu rõ ràng và điều hướng bằng bàn phím.
- Trạng thái focus phải dễ nhận biết; màu chữ và nút đạt tương phản đọc được.
- Tôn trọng `prefers-reduced-motion` và tránh chuyển động gây cản trở thao tác.
- Thông báo lỗi gắn với đúng trường và không chỉ dựa vào màu sắc.

## Anti-references

- Không sao chép giao diện, nội dung hoặc tài sản của Invio.click hay InviteYou.
- Không dùng giao diện SaaS chung chung, thuật ngữ tiếng Anh không cần thiết hoặc luồng chỉnh sửa quá kỹ thuật.
- Không lạm dụng trang trí, hiệu ứng hoặc hộp thoại làm gián đoạn việc điền thiệp.
- Không đưa tài khoản ngân hàng thật, dữ liệu nhạy cảm hoặc trạng thái thanh toán giả vào bản nháp và bản thử nghiệm.

## Current delivery constraints

- Giữ nguyên Next.js, TypeScript, React, Tailwind CSS và Framer Motion hiện có.
- Tái sử dụng ba mẫu thiệp và renderer hiện hữu bằng một mô hình dữ liệu tách biệt, không xây lại dự án.
- Sprint 3 chỉ gồm editor, live preview và local drafts; không database, authentication, payment, upload, AI hay deploy.
