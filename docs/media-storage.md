# Kiến trúc lưu trữ media KhoThiệp

## Quyết định cho Sprint 5

- PostgreSQL chỉ lưu metadata, quyền sở hữu và quan hệ với `WeddingProject`.
- File nhị phân không nằm trong PostgreSQL hoặc JSONB.
- Local development dùng `.data/media`, nằm ngoài Git và chỉ hoạt động khi `NODE_ENV` khác `production`.
- Production upload bị từ chối cho đến khi có object storage credentials.
- Ảnh và nhạc riêng tư được đọc qua API có kiểm tra session + ownership. Thiệp công khai sẽ cần một delivery policy riêng ở Sprint xuất bản.

## So sánh lựa chọn production

### Cloudflare R2 — đề xuất ưu tiên

- Có API tương thích S3, thuận lợi để dùng chung một adapter với AWS SDK.
- Hỗ trợ presigned `PUT`/`GET`, phù hợp cho direct upload khi chuyển sang production.
- Có thể giới hạn token theo bucket; credentials chỉ ở server.
- Cần thêm bucket, lifecycle, CORS, checksum và quy trình quét/kiểm tra sau upload trước khi công khai asset.

Tài liệu: https://developers.cloudflare.com/r2/get-started/s3/ và https://developers.cloudflare.com/r2/api/s3/presigned-urls/

### Amazon S3

- Chuẩn tham chiếu, IAM và presigned URL trưởng thành.
- Phù hợp nếu hạ tầng tương lai đã dùng AWS.
- Cấu hình IAM, region, CDN và chi phí vận hành thường nhiều bước hơn cho MVP nhỏ.

Tài liệu: https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html

### Vercel Blob

- Tích hợp nhanh với Next.js/Vercel, hỗ trợ private store và client upload.
- Local callback của client upload cần URL công khai/tunnel, nên không phù hợp bằng local filesystem cho vòng phát triển hiện tại.
- Tạo phụ thuộc nền tảng lớn hơn so với adapter S3-compatible.

Tài liệu: https://vercel.com/docs/vercel-blob/client-upload

## Hướng production dự kiến

1. Thêm `R2StorageProvider` sau cùng interface với local provider.
2. Server xác thực user, project ownership, entitlement và tạo object key ngẫu nhiên.
3. Server cấp presigned URL thời hạn ngắn cho đúng content type/kích thước dự kiến.
4. Client upload trực tiếp; server xác nhận object bằng `HEAD`, kiểm tra checksum và cập nhật metadata.
5. Ảnh cần đi qua pipeline decode/resize/strip metadata trước khi được đánh dấu sẵn sàng.
6. Asset riêng tư dùng signed delivery; asset của thiệp đã xuất bản dùng policy/CDN tách biệt.
7. Lifecycle dọn orphan và asset đã xóa; audit log cho các thao tác media quan trọng.

## Giới hạn MVP local

- Ảnh: JPEG/PNG/WebP, tối đa 8 MB/tệp, tối đa 12 ảnh/project; ảnh được đổi sang WebP tối đa 2400 × 2400.
- Nhạc: MP3/WAV/Ogg, tối đa 20 MB; một tệp/project.
- Tổng media thử nghiệm: 100 MB/project. Entitlement theo gói sẽ thay giới hạn cố định này ở Sprint thương mại.
- Không tự động phát nhạc; người dùng/khách phải chủ động tương tác.
