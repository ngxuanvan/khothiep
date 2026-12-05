# Sprint 9 — Production Infrastructure Readiness

**Trạng thái: chuẩn bị hạ tầng, chưa được xác nhận production ready.** Chưa có
R2/email/HTTPS/backup restore thật được kiểm thử; không deploy, không tạo dịch vụ
bên ngoài, không chạy migration production. Local tiếp tục dùng `khothiep_dev`,
Mailpit và `.data/media`; không sửa `.env.local` hoặc xóa dữ liệu có sẵn.

## 1. Sprint 8

PR #6 được review ở head `2cb6d9fb01dc910f64609493fd4b9062515f460d`, CI xanh và
chạy lại 65 test/lint/TypeScript/build/diff check trước squash merge. Main nhận
commit `02dbfa4`; branch Sprint 9 tạo từ main đã đồng bộ. Migration slideshow chỉ
thêm hai bảng. Không có schema migration mới trong Sprint 9.

## 2. R2 adapter và mô hình quyền

`MediaStorageProvider` hỗ trợ local/R2 qua cùng write/read/delete và inventory.
AWS SDK S3 v3 được pin phiên bản; không đổi Next.js/Auth.js/Prisma hoặc nâng major.
Endpoint R2 sinh từ account ID 32 ký tự hex; không nhận endpoint tùy ý từ client.
Credentials lấy server environment, không dùng AWS credential chain ngầm.

Write dùng UUID key, `If-None-Match: *`, metadata MIME theo extension đã chuẩn hóa,
`private, no-store`, không ACL/public URL. Các route upload hiện có tiếp tục kiểm
tra session/owner, giới hạn body, sniff chữ ký và giải mã ảnh bằng Sharp thành
WebP tối đa 2400 px. Audio chỉ sniff chữ ký, chưa có transcoding/quét mã độc sâu.
R2 read giới hạn cả Content-Length và stream thực tế ở 20 MiB, kiểm tra MIME,
timeout và đóng stream lỗi. Không lưu binary/base64 trong PostgreSQL.

Bucket phải private: tắt public `r2.dev`, không gắn public custom domain, key chỉ
có quyền cần thiết trên bucket riêng của môi trường. Adapter không tự tạo bucket,
không thay bucket policy và không thể chứng minh bucket private khi chưa có tài
khoản thật. Đây là bước operator bắt buộc phải kiểm tra bằng request ẩn danh.

### Delivery

- Thiệp/slideshow: URL ứng dụng chứa asset ID, không phải R2 key. API kiểm tra
  owner hoặc trạng thái published/unexpired, đúng project và asset được phép đọc
  trước mỗi request, rồi gọi R2 bằng SigV4 server-side. Tắt nhạc/ẩn thiệp thu hồi
  request mới. Các header no-store/Range hiện có được giữ nguyên.
- LED hiện tại dùng hiệu ứng procedural, không có binary media riêng. Nếu thêm
  ảnh/video LED, phải có asset relation/ownership và API policy riêng; không biến
  media thiệp thành public chỉ vì một LED project đã publish.
- Chưa trả presigned R2 URL cho browser. URL đó lộ key và có thời gian còn hiệu
  lực sau unpublish, không đáp ứng thu hồi ngay ở request mới. Chỉ cân nhắc cho
  nhu cầu đã duyệt, TTL ngắn và chấp nhận rõ cửa sổ thu hồi; không dùng cho public
  delivery hiện tại. Upload trực tiếp tương lai phải vào quarantine và chỉ tạo
  asset usable sau khi server xác minh nội dung/owner/quota, không tin MIME client.

Mỗi môi trường chỉ chọn một provider. Không bật `MEDIA_STORAGE=r2` trên database
đang chứa local file trước khi có quy trình copy và đối chiếu toàn bộ key, MIME,
size, hash. Không có fallback âm thầm về local trong production. Trước cutover,
giữ nguyên local DB/files và thử bản sao ở staging riêng, không ghi đè object cũ.

### Xóa và orphan

`deleteMediaObject` kiểm tra cả MediaAsset và SlideshowAsset trước khi gọi delete;
DB lỗi thì từ chối xóa. Storage key không được tái sử dụng/gắn lại qua API; upload
luôn sinh UUID mới. Cleanup file cũ xảy ra sau DB commit, lỗi cleanup được ghi
event đã lọc và không được làm mất file mới đã commit.

Inventory phân trang, giới hạn số object, bỏ key ngoài namespace quản lý và
object còn trẻ (<7 ngày mặc định). Kết quả chỉ có số lượng, không key/filename.
**Orphan job chỉ report, không có bulk-delete mode.** Chưa có retention policy
khách hàng được phê duyệt nên không xóa object hàng loạt. Bước sau cần manifest
riêng được bảo vệ, backup, maintenance window chặn writers và kiểm tra lại mọi
tham chiếu ngay trước từng delete; không bật bucket expiry theo tuổi file vì
object vẫn có thể đang được DB sử dụng. Không tự đặt TTL cho media khách hàng.

## 3. PostgreSQL production, pooling và migration

Security update: xem [PostgreSQL security review](security-db-review.md). Production
Prisma 6 bắt buộc sslmode=require&sslaccept=strict, DB/roles riêng và identity
preflight trước migration. --check là offline-policy, không xác minh kết nối thật.

Profile VPS với PostgreSQL/Nginx hiện có được mô tả riêng trong
[Self-hosted VPS](self-hosted-vps.md). Hướng managed bên dưới không còn là lựa
chọn duy nhất. Cả hai profile giữ TLS; production dùng DB `khothiep_prod`, runtime
role `khothiep_app` và migration role `khothiep_migrate`. Wrapper mới còn kiểm tra
danh tính server/role/owner trước khi áp migration. Chưa chạy trên VPS.

Với cluster riêng `16/khothiep`, đặt `SELF_HOSTED_DB_PROFILE=khothiep-16-5433`
cùng `DEPLOYMENT_MODE=self-hosted` ở runtime và operator migration. Cả URL và
danh tính server trong preflight phải khớp `127.0.0.1:5433`. Port 5432 trên VPS
thuộc Tradon. Xem runbook VPS cho TLS, HBA và backup riêng.

Chọn managed PostgreSQL có TLS, backup/PITR và pooler. Runtime và DB nên cùng
region hoặc gần nhau, đo latency trước khi chọn. Chưa tạo database production.

| Biến | Phạm vi |
| --- | --- |
| `DATABASE_URL` | Runtime pooled URL, role ứng dụng ít quyền, TLS theo provider |
| `DIRECT_DATABASE_URL` | CLI migration/backup trực tiếp, role migration riêng, TLS |

Giữ Prisma 6.19.3 và singleton client hiện tại. Không áp dụng hướng dẫn Prisma 7
driver-adapter vào source này. Pooler dùng transaction mode, prepared statements
theo phiên bản/provider. Chỉ thêm `pgbouncer=true` khi provider/phiên bản cần;
không sao chép flag một cách mặc định. Đặt budget tổng kết nối theo số instance,
pooler và connection limit của gói, chừa kết nối cho Auth/admin/maintenance.
Ví dụ khởi điểm serverless không có pooler là `connection_limit=1`, sau đó đo và
điều chỉnh; không coi đây là cấu hình tối ưu đã kiểm chứng.

Không đổi datasource schema chỉ để thêm biến local bắt buộc. Wrapper CLI truyền
DIRECT_DATABASE_URL thành DATABASE_URL cho đúng một subprocess Prisma 6.

```sh
# Chỉ kiểm tra định dạng/config, không kết nối DB và không áp migration:
node scripts/production-migrate.mjs --check
```

Production chỉ dùng `prisma migrate deploy`. `--apply` của wrapper yêu cầu
`PRODUCTION_MIGRATION_APPROVED=true` và direct TLS URL, không in connection string
hoặc raw Prisma output. Chỉ bật cờ sau khi chủ dự án xác nhận migration cụ thể,
backup hoàn tất và staging đã chạy qua. Không có `migrate reset`, `db push`, seed
demo, hoặc lệnh destructive trong wrapper. Không chạy wrapper apply ở Sprint này.

### Backup và restore drill bắt buộc

1. Chốt RPO/RTO và retention với chủ dự án; thiết lập backup mã hóa, quyền tách
   biệt, cảnh báo backup thất bại, và PITR theo khả năng provider.
2. Dùng direct connection. Đặt credentials trong secret manager hoặc PostgreSQL
   service/password file ngoài repo, quyền 0600; không đặt password trong argv/log.
3. `pg_dump` custom format và checksum; kèm migration version, DB version, timestamp
   và manifest media. Lưu bản sao media ở nơi backup riêng, giữ key/hash tương ứng.
4. Tạo DB restore **mới, rỗng và cách ly**, dùng pg_restore không `--clean`; không
   restore đè khothiep_dev hoặc database thật. Không gửi email từ môi trường drill.
5. So sánh row counts/constraints, migration history, ownership, nội dung thiệp,
   slideshow và khả năng đọc media mẫu từ backup; đo thời gian thực tế so với RTO.
   Không đăng nhập bằng session/token đã restore từ production; khóa outbound và
   dùng tài khoản kiểm thử riêng qua quy trình được duyệt.
6. Ghi biên bản rồi mới đánh dấu restore PASS. Sprint này chưa thực hiện drill thật.

Rollback ưu tiên rollback release ứng dụng nếu migration additive còn tương
thích, giữ nguyên schema/dữ liệu. Migration lỗi phải điều tra, sửa tiến hoặc PITR
sang DB mới rồi xác minh trước cutover. Không tự chạy down migration/drop table,
không dùng migrate resolve để che lỗi, không đổi DB URL âm thầm.

## 4. Email, domain, HTTPS và proxy

Mailpit chỉ HTTP loopback ngoài production. Không dùng tài khoản/domain thử nghiệm
Resend để gửi OTP production. Cấu hình `EMAIL_PROVIDER=resend`, API key server,
EMAIL_FROM thuộc domain đã xác minh, RESEND_DOMAIN_ID và RESEND_DOMAIN_VERIFIED.
Flag verified chỉ là chốt cấu hình: trước mỗi email production, server còn GET
domain từ Resend và yêu cầu status verified, exact sender domain, sending enabled.
Lỗi/missing permission/network đều fail closed trước POST /emails. Key đọc domain
có thể đặt riêng ở RESEND_DOMAIN_VERIFY_API_KEY; nếu không, key gửi phải có quyền
đọc domain. Không in response provider, OTP hoặc người nhận ra log.

Chưa có domain: không tạo/mua thay người dùng. Sau khi chọn domain và hosting:

1. Cấu hình apex/www theo hướng dẫn DNS của hosting, chọn một canonical HTTPS
   origin và redirect alias ở edge. Không bịa record DNS/IP khi chưa chọn hosting.
2. Xác minh DNS và cấp TLS hợp lệ; nếu qua Cloudflare dùng Full (strict), không
   Flexible. Origin cần khóa sau proxy (Tunnel hoặc custom AOP/mTLS/firewall).
3. Đặt AUTH_URL bằng canonical HTTPS origin, không path/query/userinfo. Google
   Authorized JavaScript origin là origin đó; redirect URI là cùng origin cộng
   `/api/auth/callback/google`. Local vẫn dùng 127.0.0.1:3000 và client local riêng.
4. Consent screen/domain/test users/production publishing của Google theo tài
   khoản thực tế; không chia sẻ secrets qua chat. Kiểm tra login/logout/login lại
   và database session trên HTTPS thật trước phát hành.
5. Đặt AUTH_SECRET và AUTH_OTP_SECRET ngẫu nhiên >=32 byte, riêng biệt giữa các
   môi trường và khác nhau. Secure/HttpOnly/SameSite=Lax cookie production được giữ.
6. Chỉ bật TRUSTED_PROXY=vercel/cloudflare sau khi ingress thực sự khóa và proxy
   ghi đè header. App không tin x-forwarded-for tùy ý trong production; missing
   trusted IP dùng unknown, làm giới hạn chặt hơn chứ không bỏ giới hạn.
7. Preserve public Host ở reverse proxy; CSRF production so sánh Origin và Host
   với AUTH_URL, không lấy x-forwarded-host làm authority. Không mở CORS wildcard,
   không cho credentialed cross-origin uploads. Auth.js trust host chỉ dùng trên
   ingress đã kiểm soát; không coi AUTH_TRUST_HOST là cơ chế xác thực proxy.
   Self-host có thể cần AUTH_TRUST_HOST=true sau khi khóa ingress; Vercel có cơ
   chế suy ra trustHost từ môi trường nền tảng. Không bật để bỏ qua một lỗi host
   khi chưa xác minh cấu hình proxy.

## 5. Security review và dependency audit

- Sửa open redirect dạng protocol-relative/backslash, chỉ trả về origin được
  phép. Không đổi session strategy hoặc thêm dangerous account linking.
- Rate limit API tài khoản chuyển từ Map per-process sang PostgreSQL; giữ nguyên
  ngưỡng, hash key bằng HMAC. OTP/public/slideshow đã dùng persistent buckets.
- Security headers: nosniff, DENY framing, no-referrer, hạn chế browser permissions,
  CSP object-src/base-uri/frame-ancestors; HSTS chỉ production, chưa preload hoặc
  includeSubDomains. Đây là CSP nền, **chưa phải** nonce-based script-src hoàn chỉnh.
- Secret manager theo môi trường, bucket-scoped credentials, DB runtime role
  không DDL, key rotation có kế hoạch. Không export biến server bằng NEXT_PUBLIC_.
- Audit tại thời điểm thực hiện: hai advisory high ảnh hưởng bốn package
  (`prisma`, `@prisma/config`, `deepmerge-ts`, `effect`), xuất hiện cả audit full
  và omit-dev. Không coi chúng là đã được xử lý chỉ vì thuộc nhánh CLI/config.
  Upstream Prisma 6 pin deepmerge-ts 7.1.5/effect 3.21.0; npm đề xuất Prisma 7
  major. Không chạy audit fix --force hoặc override deepmerge-ts 8 chưa kiểm chứng.
  Cần đánh giá bản vá/backport hoặc migration Prisma riêng trước phát hành.

## 6. Lifecycle và monitoring

`infrastructure-maintenance.mjs` mặc định dry-run. Chỉ OTP challenge/AuthRateLimit/
PublicRateLimit đã hết hạn hơn 24h mới đủ điều kiện. Apply metadata còn cần
RETENTION_POLICY_APPROVED=true; không đụng User/Account/Session/project/media.
Mỗi lần apply metadata chỉ xử lý tối đa 500 row mỗi bảng, recheck cutoff khi xóa,
để tránh transaction dọn lịch sử không giới hạn.
Chưa bật cron hoặc apply trên dữ liệu có sẵn. Test apply chỉ dùng UUID test riêng.

```sh
node --env-file=.env.local --experimental-strip-types scripts/infrastructure-maintenance.mjs --dry-run
node --env-file=.env.local --experimental-strip-types scripts/infrastructure-maintenance.mjs --inventory-media
node --env-file=.env.local --experimental-strip-types scripts/production-readiness.mjs
```

Inventory local/R2 và maintenance chỉ in số lượng. Readiness chỉ in tên config
còn thiếu, luôn ghi productionVerified=false vì chưa thay cho kiểm thử dịch vụ.
Không log private storage key, signed URL, file, email, OTP, token hay query body.
Ứng dụng có event allowlist cho storage/email/auth/request failure; Auth.js debug
tắt và logger error bỏ raw adapter errors. Next instrumentation chỉ gửi event cố
định, không serialize error/request/context. Log của hosting/reverse proxy và
framework vẫn cần audit/redaction độc lập, tắt query strings/cookies ở log drain.

Đề xuất nối log vào error tracking/OTel sau khi có tài khoản được duyệt: scrub
request/headers/body/breadcrumbs/user, không session replay trên editor/OTP;
metrics chỉ route template + operation/outcome, tránh label user/project/asset ID.
Cảnh báo upload failures, p95 latency, 5xx, pool timeout, R2 timeout, email delivery
failure và backup age. Theo dõi quota, CPU/RAM và long-running slideshow bằng
synthetic, không thu ảnh/nhạc hoặc nội dung khách hàng.

## 7. Hosting và các chốt chưa đạt

Proxy media hiện đọc buffer giới hạn 20 MiB; chưa có direct-upload quarantine
hoặc streaming R2 range end-to-end. Chọn Node hosting/ingress có dung lượng, RAM,
timeout phù hợp và thử file tối đa trước phát hành. Không mặc định upload 20 MiB
hoạt động trên Vercel: giới hạn mặc định request 4.5 MB; Public Beta 20 MiB từ
20/11/2026 cần opt-in/Performance 4 GB, và multipart overhead làm file 20 MiB vượt
request 20 MiB. Buffered response limits cũng phải kiểm chứng. Không tự bật beta,
đổi gói hoặc đổi kiến trúc upload trong Sprint này.

Chưa xác nhận: R2 thật/private bucket enforcement, Resend/domain thật, production
database/pooling/load, HTTPS/cookies/Google callback thật, restore DB+media, hosting
payload limits và dependency remediation. Đây là các release blockers; CI xanh
không đồng nghĩa production ready.

## 8. Kết quả kiểm thử Sprint 9

- 76/76 unit/integration tests đạt, không skip. Test SDK dùng S3 HTTP server riêng
  trên loopback: SigV4, private metadata, chống overwrite, đọc/list/xóa, giới hạn
  stream và no-delete khi DB reference lookup lỗi/còn tham chiếu.
- Resend mock kiểm tra missing/pending/wrong sender domain không POST email;
  chỉ domain verified/sending enabled mới được gửi. Không gửi Resend thật.
- Lint, TypeScript, Prisma generate, production build và diff check đạt. Không
  thay schema, không chạy migration local hoặc production trong Sprint 9.
- HTTP + PostgreSQL local đạt các luồng slideshow và media thiệp cũ, ownership,
  CSRF, revision race, publish/expiry/unpublish, disabled audio và Range.
- `test-production-infra-local.mjs` xác nhận tham chiếu cả hai bảng media chặn
  xóa file thật và byte không đổi. Retention apply chỉ thử trên sáu UUID mới của
  suite, expired được dọn và active được giữ; không apply trên metadata có sẵn.
- Inventory local lúc có fixture: 6 object, 6 được tham chiếu, không candidate,
  applied=false. Dry-run metadata chỉ đếm, không xóa dữ liệu tồn tại trước test.
- Chromium đăng nhập OTP qua Mailpit, upload/thay/xóa media, drag/order/crop,
  save/reload, năm tỉ lệ, fullscreen, mobile 390 px, 409 giữ nội dung, fallback/
  retry, SPA cleanup và LED demo cũ đều đạt. Terminal không có HTTP 500 hoặc
  TypeError/Prisma exception ngoài dự kiến trong suite.
- Theo yêu cầu bổ sung, bỏ riêng mục Tính năng khỏi header desktop/mobile; giữ
  nguyên section trang chủ. Đã kiểm tra 1440 px/390 px không tràn ngang, không
  pageerror; không thay bố cục/thương hiệu các phần khác.
- Chỉ dọn test-owned users/rows/files, đối chiếu ID trước/sau trên 10 model đạt.
  AGENTS.md/.agents được đối chiếu hash nguyên trạng, không đưa vào commit.
- Audit vẫn báo bốn package high/hai advisory nêu trên; không đánh dấu security
  audit clean. Production config check fail closed đúng dự kiến với local env;
  direct production migration config còn thiếu, applied=false.

## 9. Nguồn chính thức được đối chiếu

- [Cloudflare AWS SDK v3](https://developers.cloudflare.com/r2/examples/aws/aws-sdk-js-v3/)
- [R2 S3 compatibility/conditional writes](https://developers.cloudflare.com/r2/api/s3/api/)
- [R2 presigned URL semantics](https://developers.cloudflare.com/r2/api/s3/presigned-urls/)
- [Prisma v6 connection management](https://www.prisma.io/docs/orm/v6/prisma-client/setup-and-configuration/databases-connections)
- [Resend domain API](https://resend.com/docs/api-reference/domains/get-domain)
- [Auth.js deployment](https://authjs.dev/getting-started/deployment)
- [Vercel request headers](https://vercel.com/docs/headers/request-headers)
- [Cloudflare origin protection](https://developers.cloudflare.com/fundamentals/security/protect-your-origin-server/)
- [Vercel 20 MiB beta announcement](https://vercel.com/changelog/vercel-functions-now-support-request-bodies-up-to-20mib)
- [Buffered response limit](https://vercel.com/docs/errors/function_response_payload_too_large)
- [DeepmergeTS advisory](https://github.com/advisories/GHSA-ggr8-5vv4-36mx)
- [Effect advisory](https://github.com/advisories/GHSA-7589-6fvf-x4pw)
