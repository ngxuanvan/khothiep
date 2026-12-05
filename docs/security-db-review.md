# Security review: PostgreSQL production và dependency audit

## Phạm vi bản sửa PR #7

Tách phần bảo vệ dùng chung từ commit self-hosted `441e491`. Không đưa profile
loopback, trusted Nginx, health endpoint, systemd hoặc thay đổi UI vào PR #7.
PR #7 tiếp tục từ chối loopback; profile VPS sẽ được review riêng ở PR #8.
Không thay Prisma schema, dependencies, database hoặc cấu hình VPS.

Đoạn trên ghi nhận phạm vi khi PR #7 merge. PR #8 sau đó bổ sung profile VPS rõ
ràng, tiếp tục dùng cùng TLS/DB identity guard và giữ toàn bộ regression tests.

Prisma 6 native connector chỉ nhận `sslmode=require` để bắt buộc TLS; các mode
libpq verify-ca/verify-full không được dùng thay thế vì có thể về prefer.
`sslaccept=strict` phải khai báo rõ, không dựa vào default accept_invalid_certs.
CA riêng dùng `sslcert`. Runtime Prisma được khởi tạo lười, validate production
URL trước delegate/raw SQL/connect/transaction; build vẫn offline. Maintenance
phải dùng cùng policy trước khi dựng client.

Database production cố định `khothiep_prod`; runtime `khothiep_app`, migration
`khothiep_migrate`. Reject Tradon/dev, role sai, URL aliases mâu thuẫn, query
override host/user/options, TLS yếu hoặc params trùng. Runtime role không được
dùng thay migration role. Wrapper apply vẫn chỉ gọi prisma migrate deploy.

Migration `--check` chỉ offline-policy, output luôn
databaseConnectivityVerified=false, identityVerified=false, applied=false.
Approval flag không thay identity check: trước apply, connection phải đúng DB,
current/session role, DB owner, không đặc quyền quản trị, TLS đang dùng, primary
và read-write. Lookup lỗi/mismatch đều không gọi migration. Không có migration
production được thực thi trong lần sửa này.

## Regression tests

`tests/production-database.test.mjs` kiểm tra URL/purpose và no-write khi identity
sai bằng dependencies giả. Native Prisma engine kết nối socket loopback chỉ
hiểu PostgreSQL TLS preamble/startup, không có SQL/authentication hoặc database.

- Server trả N cho TLS request: không có PostgreSQL plaintext startup.
- Server có certificate test không được tin cậy: client báo TLS error P1011.
- CA/leaf certificate riêng sinh trong thư mục test: client chỉ đi tiếp startup
  trong TLS khi explicit CA đúng. Không đặt accept_invalid_certs làm workaround.
- Private key test chỉ sinh tạm, không log/commit; thư mục fixture riêng được dọn.

## Dependency audit ngày 05/12/2026

Audit có bốn mục high và một low; omit-dev vẫn có bốn high. Đây là **ba advisory
gốc**, không phải bốn lỗ hổng high độc lập. Không gọi audit clean.

| Advisory | Chuỗi dependency | Điều kiện ảnh hưởng | Bản vá |
| --- | --- | --- | --- |
| GHSA-ggr8-5vv4-36mx | prisma 6.19.3 → @prisma/config 6.19.3 → deepmerge-ts 7.1.5 | Hai object graph có cycle cùng path được merge, gây stack exhaustion | 8.0.0; chưa có bản 7.x được advisory xác nhận đã vá |
| GHSA-7589-6fvf-x4pw | prisma → @prisma/config → effect 3.21.0 | Decode input không tin cậy qua TemplateLiteral chứa nhiều String span, gây ReDoS | 3.22.1 |
| GHSA-3924-r96c-gp9w | eslint-config-next → typescript-eslint → typescript-estree → minimatch 11.0.9 | Matcher cache nhận proto-like key gây sai weighting/retention | 11.0.10 |

### Đánh giá khả năng tác động hiện tại

Không chỉ dựa vào thiếu import trực tiếp:

1. `npm ls --all` xác nhận deepmerge/effect đi qua Prisma CLI config loader;
   không có consumer ứng dụng thứ hai trong dependency tree hiện tại. Prisma
   CLI vẫn có thể được cài trong production do peer dependency của client, nên
   không loại bỏ cảnh báo bằng cách gọi chúng là dev-only.
2. Đối chiếu code @prisma/config/dist/index.js: deepmerge được truyền làm merger
   cho c12 khi nạp prisma.config.ts/js từ filesystem. Loader đặt rcFile=false,
   giget=false, extend=false, packageJson=false, dotenv=false. Input ở đường gọi
   này là cấu hình source do operator kiểm soát; không có API ghi file config,
   không tải remote config, không merge JSON/media/RSVP/OTP từ khách vào loader.
   Cycle yêu cầu JS object graph; JSON thuần không tạo được cycle theo advisory.
3. Config decoder dùng Schema.Struct/String/Literal/Union/declare; không xây
   Schema.TemplateLiteral có nhiều wildcard từ request. Không có đường chạy
   Prisma CLI/config loader từ API nhận body, email, media hoặc query của khách.
   Prisma runtime dùng @prisma/client với datasource URL server-only; adapter
   không nhận path module/config do khách chỉ định.
4. Production server NFT traces được kiểm tra: không có file effect/deepmerge-ts/
   @prisma/config. Đây là bằng chứng bổ sung cho call-site review, không được
   dùng độc lập để khẳng định không thể khai thác.
5. minimatch 11.0.9 nằm trong ESLint/TypeScript parser, không phải matcher nhận
   request web. Input là source/pattern của build/lint được quản trị; không cho
   khách chọn glob/config lint từ ứng dụng.

Kết luận trong phạm vi source hiện tại: chưa xác định đường khai thác từ HTTP
request tới các sink bị advisory; rủi ro công cụ còn tồn tại với input cấu hình/
source không tin cậy. Không còn blocker runtime nghiêm trọng chưa đánh giá để
ngăn merge bản sửa an toàn này. Kết luận **không** đồng nghĩa đã vá dependency
hoặc cho phép deploy production. Nếu thêm config động, chạy CLI từ request,
Effect schemas mới hoặc glob do khách nhập, phải mở lại review trước merge.

### Bản vá tương thích và giới hạn

- Registry hiện có Prisma 6 mới nhất 6.19.3; @prisma/config pin deepmerge-ts 7.1.5
  và effect 3.21.0. Npm audit đề xuất Prisma 7.10.1 là major, không áp dụng.
- deepmerge-ts 7.1.6 vẫn thuộc range affected <8.0.0. Không override lên 8.x
  chỉ để làm audit xanh khi chưa kiểm chứng API/config loader.
- effect 3.22.1 và minimatch 11.0.10 là ứng viên trong cùng major. Cần PR dependency
  riêng kiểm thử Prisma generate/validate/config loader/CLI và lint/build trên
  Node 22/24; không nới pin hoặc override vội trong PR chỉ xử lý hai blocker DB.
- Trước production: chốt remediation/backport hoặc risk acceptance bằng văn bản,
  artifact/runtime user không có quyền sửa source/config, không tự động thực thi
  code từ PR không tin cậy với secrets, tách migration operator khỏi web process.
  Không ghi rằng npm ci --omit=dev tự loại bỏ được các package high.

## Nguồn đối chiếu

- https://www.prisma.io/docs/orm/v6/overview/databases/postgresql#configuring-an-ssl-connection
- https://github.com/advisories/GHSA-ggr8-5vv4-36mx
- https://github.com/advisories/GHSA-7589-6fvf-x4pw
- https://github.com/advisories/GHSA-3924-r96c-gp9w
