# KhoThiệp trên VPS dùng chung hạ tầng

Đây là runbook đề xuất, **chưa cài đặt hoặc kiểm thử trên VPS**. Không sửa
Tradon, Nginx, PostgreSQL, SSH hoặc firewall trong thay đổi source này. Không có
migration/schema mới. Không gọi đây là production ready khi CI xanh.

## 1. Phạm vi và baseline

Branch ban đầu dựa trên head Sprint 9 `969db72`. Sau review và sửa hai blocker,
PR #7 đã squash-merge tại `007c24b`. Main mới được merge thông thường vào branch
PR #8, giữ nguyên lịch sử và các regression tests bảo mật. Diff so với main chỉ
còn phần self-hosted; không force push hoặc bỏ review. Chưa deploy VPS.

Giữ nguyên Next.js 16, Auth.js v5 database sessions, Prisma 6 và các policy media,
OTP, RSVP, lời chúc. Node mặc định của repo là 24; CI kiểm tra thêm Node 22. Trước
triển khai chọn bản vá Node còn được hỗ trợ đã chạy CI, đường dẫn binary cố định
riêng cho KhoThiệp; không thay Node/PM2 của Tradon hoặc sửa symlink hệ thống.

## 2. PostgreSQL và ngăn chọn nhầm database

| Mục | Giá trị được phép cho cluster riêng trên VPS |
| --- | --- |
| `DEPLOYMENT_MODE` | `self-hosted`, khai báo rõ ràng |
| `SELF_HOSTED_DB_PROFILE` | `khothiep-16-5433`, khai báo ở cả runtime và operator migration |
| `DATABASE_URL` | `khothiep_prod`, role `khothiep_app` |
| `DIRECT_DATABASE_URL` | `khothiep_prod`, role `khothiep_migrate` |
| `DIRECT_URL` | Alias; đặt cùng lúc phải giống hệt `DIRECT_DATABASE_URL` |
| Host/port | Chính xác `127.0.0.1:5433`, port phải có trong URL |
| TLS | `sslmode=require&sslaccept=strict`; không chấp nhận invalid cert |
| Pool | `connection_limit` bắt buộc, 1–10; khởi điểm runtime 5, migration 1 |

URL minh họa không có credential thật nằm trong `.env.example`. Không copy
runtime URL local vào production. URL production phải có mật khẩu đã percent
encode đúng. Không cho query override host/user/db/options, query trùng, schema
ngoài public, `pgbouncer=true` ở profile VPS hoặc migration. `pool_timeout` 1–60,
`connect_timeout` 1–30, `statement_cache_size` 0–1000 nếu khai báo.

Trên VPS này, PostgreSQL **16/main của Tradon dùng port 5432**. KhoThiệp dùng
cluster **16/khothiep trên port 5433**, với data directory, HBA, certificate và
dịch vụ riêng. Giữ nguyên cấu hình và quyền của Tradon. Next.js vẫn bind
`127.0.0.1:3100`. Profile `khothiep-16-5433` từ chối port 5432, port bị bỏ trống
và mọi endpoint khác. Các cấu hình self-hosted cũ tiếp tục dùng 5432 khi biến
profile không được đặt. Giá trị trống, không nhận diện được hoặc đặt profile
ngoài `DEPLOYMENT_MODE=self-hosted` đều bị từ chối.

Prisma 6 native connector khác libpq: chỉ hỗ trợ sslmode disable/prefer/require.
`verify-ca`/`verify-full` có thể fallback về prefer, nên bị từ chối. `sslaccept`
mặc định accept_invalid_certs nên production phải đặt strict rõ ràng. CA riêng
dùng `sslcert`; không nhận `sslrootcert` vì native engine được đối chiếu không
parse tham số đó. Đây là siết chính sách hiện có, không bỏ TLS cho loopback.

Khi mode vắng mặt hoặc `managed`, loopback vẫn bị chặn và TLS vẫn bắt buộc.
Danh tính DB/role production cũng cố định như trên. Provider bắt buộc dùng DB
hoặc role khác cần review policy riêng, không có biến tùy ý đổi sang Tradon/dev.
Mã readiness `DATABASE_URL_TLS` nay bao gồm cả lỗi tên DB, role và pool, không
chỉ TLS. Runtime Prisma được tạo lười: trước lần truy cập delegate/raw query/
transaction/connect đầu tiên, URL production phải qua policy. Build không cần
kết nối DB, không có bypass theo pha build.

### Provisioning cần được phê duyệt riêng

- DBA tạo **database mới** `khothiep_prod`, owner `khothiep_migrate`. Hai role
  mới không superuser/createdb/createrole/replication/bypassrls. Không dùng lại
  `tradon_app`, `postgres` hoặc role development.
- Runtime role chỉ CONNECT, USAGE schema public, SELECT/INSERT/UPDATE/DELETE
  các bảng ứng dụng và USAGE/SELECT sequences; không DDL/TRUNCATE hoặc membership
  sang migration role. Default privileges phải do chính migration owner đặt cho
  bảng/sequences tương lai. Không cấp runtime quyền đọc database Tradon.
- Trong cluster KhoThiệp, thu hồi CONNECT/TEMP của PUBLIC trên DB ứng dụng.
  HBA riêng chỉ cho hai role KhoThiệp vào đúng DB qua TLS ở IPv4 loopback và
  dành socket quản trị cho operator của cluster. Kiểm tra từ chối non-TLS,
  role hoặc database sai trước khi mở app. Giữ nguyên HBA/ACL của Tradon.
- Dùng server certificate riêng của cluster với SAN IP `127.0.0.1`. Giữ private
  key của CA ngoài VPS, giới hạn server private key cho owner cluster và đưa
  CA công khai vào URL Prisma qua `sslcert`. Kiểm tra strict TLS trước migration
  và khi xoay chứng chỉ. Giữ nguyên certificate của Tradon.
- Một Prisma singleton/pool mỗi process, không có pooler bổ sung bắt buộc. Tính
  budget tổng cả Tradon + KhoThiệp + migration/backup/admin trước khi bật service;
  không thay `max_connections` hoặc thêm PgBouncer trong bước source này.

### Migration có kiểm chứng danh tính

`node scripts/production-migrate.mjs --check` chỉ kiểm tra URL, **không kết nối**,
không đọc DB, không chứng minh DB thực sự tồn tại. Node không tự đọc `.env.local`;
operator phải nạp file môi trường riêng qua công cụ quản trị an toàn. Không in
environment hoặc đưa URL vào argv/history. `--check` vẫn offline khi cờ approval
được đặt.

Nạp cùng profile `khothiep-16-5433` trong môi trường operator. `--check` trả
`databaseConnectivityVerified=false` và `identityVerified=false`. Đây là kết
quả kiểm tra cấu hình, chưa xác nhận kết nối tới cluster 5433.

Chỉ sau phê duyệt migration cụ thể + backup/restore drill: wrapper `--apply` cần
`PRODUCTION_MIGRATION_APPROVED=true`. Trước `prisma migrate deploy`, nó kết nối
read-only bằng migration role để đối chiếu current_database/current_user/
session_user, owner DB, flags đặc quyền, TLS phiên hiện tại, server IP/port,
primary/read-write. Với profile cluster riêng, IP/port thực tế phải là
`127.0.0.1:5433`. Sai/lỗi đều dừng, chỉ trả mã lỗi đã lọc. Không in raw lỗi
Prisma. Không tự tạo DB, không shadow DB, không reset/db push/seed.

DB privileges, schema ownership và migrations vẫn cần DBA review trước lần
apply đầu tiên. Preflight và subprocess là hai kết nối; giữ endpoint loopback
và credential file ổn định trong suốt cửa sổ migration. Không cấp migration
credential cho process web. Prisma schema tiếp tục chỉ đọc `DATABASE_URL`; wrapper
truyền direct URL vào đúng một subprocess. Không dùng `npx prisma migrate deploy`
trực tiếp để vượt wrapper.

## 3. Trusted Nginx và địa chỉ client

Next.js Web Request không cung cấp socket peer IP đáng tin cậy cho route này.
Vì thế không giả vờ kiểm tra CIDR proxy từ X-Forwarded-For. Trust boundary gồm:

1. Next.js **chỉ** lắng nghe `127.0.0.1:3100`; không mở public port 3100.
2. `DEPLOYMENT_MODE=self-hosted`, `TRUSTED_PROXY=nginx` và hop secret ngẫu nhiên
   riêng tối thiểu 32 byte base64url, 43–128 ký tự; khác AUTH_SECRET/OTP secret.
3. Nginx ghi đè `X-KhoThiep-Client-IP` bằng `$remote_addr` và
   `X-KhoThiep-Proxy-Token` bằng secret chỉ có ở server. App so sánh constant-time;
   không nhận secret từ browser/client JS, không gửi lại trong response.
4. OTP/RSVP/wishes bỏ qua X-Forwarded-For/X-Real-IP/CF/Vercel headers ở mode này.
   Thiếu token hoặc IP hợp lệ trả 403 trước khi tạo bucket; không gom tất cả vào
   bucket `unknown` khi cấu hình Nginx sai.

IPv4/IPv6 được validate, IPv6 canonical hóa, IPv4-mapped IPv6 quy về IPv4. Header
list, port, zone ID, token trùng hoặc token sai bị từ chối. Không đổi ngưỡng rate
limit/purpose/HMAC/TTL của các API. Bucket dùng địa chỉ mạng, không phải danh tính
cá nhân: người dùng chung NAT vẫn chung IP; nhiều IPv6 thực sự khác nhau vẫn có
thể tạo nhiều bucket. Rate limit theo email/challenge hiện có vẫn giữ nguyên.

Host cùng máy đã bị chiếm/root có thể đọc secret/giả proxy; đây không phải cách
cách ly ứng dụng độc hại trên cùng kernel. Runtime user/file permissions riêng
bắt buộc. Không log request headers hoặc hop secret.

### Server block mẫu — chưa cài đặt

Chỉ thêm vhost riêng sau backup và xác nhận; không đổi default/global vhost,
domain/cert của Tradon. Thay `app.example.com` bằng canonical domain sau phê duyệt.
Không chạy đoạn ví dụ này tự động. Cần kiểm tra config Nginx thực tế, kể cả
`real_ip_header`, `set_real_ip_from`, access/error logs và proxy caching kế thừa;
nếu `$remote_addr` đã bị rewrite từ nguồn không tin cậy thì phải dừng.

```nginx
server {
    listen 443 ssl;
    server_name app.example.com;
    ssl_certificate /etc/letsencrypt/live/app.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/app.example.com/privkey.pem;
    client_max_body_size 21m;
    # Tạm tắt access log cho tới khi có format không IP/query/cookie/token.
    access_log off;

    location / {
        proxy_pass http://127.0.0.1:3100;
        proxy_http_version 1.1;
        proxy_set_header Host app.example.com;
        proxy_set_header X-Forwarded-Host app.example.com;
        proxy_set_header X-Forwarded-Proto https;
        proxy_set_header X-Forwarded-For "";
        proxy_set_header X-Real-IP "";
        proxy_set_header CF-Connecting-IP "";
        proxy_set_header X-Vercel-Forwarded-For "";
        proxy_set_header X-KhoThiep-Client-IP $remote_addr;
        # File ngoài repo, root-only, chứa duy nhất proxy_set_header
        # X-KhoThiep-Proxy-Token "<giá trị giống NGINX_PROXY_SECRET>";
        include /etc/nginx/khothiep-private/proxy-token.conf;
        proxy_cache off;
        proxy_buffering off;
        proxy_read_timeout 60s;
    }
}
```

Nginx phải có quyền đọc snippet ở master; thư mục 0700/file 0600, ngoài web root.
`nginx -T` in secret: không chạy rồi paste nguyên output vào chat/log. Proxy clear
headers trên chỉ áp dụng vhost KhoThiệp. Body 21 MiB là khởi điểm cho audio 20 MiB
và multipart overhead; app vẫn giữ sniffing/giới hạn body riêng. Không cache API,
HTML hoặc media công khai ở proxy/CDN trước khi kiểm chứng thu hồi unpublish.
Các response media có `private, no-store`; không alias trực tiếp R2/local key.

Nếu thêm Cloudflare trước Nginx sau này, **không bật ngay real-IP trust rộng**:
review allowlist IP nguồn/IPv6/ingress Cloudflare và chống truy cập bypass trước,
rồi kiểm thử lại. Nếu không, mọi khách có thể chung IP Cloudflare hoặc spoof IP.

## 4. Systemd và healthcheck

Mô hình dự kiến: user `khothiep` không login, release riêng
`/srv/khothiep/releases/<release-id>`, symlink `/srv/khothiep/current`, cấu hình
`/etc/khothiep/runtime.env` root:root 0600. Không đọc hoặc dùng chung `/var/www/tradon`,
PM2, env, media, DB hoặc Docker volume. Build trước ở môi trường tương đương,
không build ngốn RAM đồng thời với peak Tradon. Không copy `.env.local`, `.data`,
backup hoặc dữ liệu khách vào artifact. Không cài Node global cho cả hai dự án.

Ví dụ unit tham khảo, binary và paths cần kiểm tra trước khi dùng:

```ini
[Unit]
Description=KhoThiep Next.js
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=khothiep
Group=khothiep
WorkingDirectory=/srv/khothiep/current
Environment=NODE_ENV=production
Environment=PORT=3100
EnvironmentFile=/etc/khothiep/runtime.env
ExecStart=/opt/khothiep-node/bin/node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3100
ExecStartPost=/opt/khothiep-node/bin/node scripts/healthcheck.mjs
Restart=on-failure
RestartSec=5
TimeoutStartSec=90
UMask=0077
NoNewPrivileges=true
PrivateTmp=true
ProtectHome=true
ProtectSystem=strict
ReadWritePaths=/srv/khothiep/current/.next/cache
MemoryHigh=1G
MemoryMax=1536M

[Install]
WantedBy=multi-user.target
```

Tạo `.next/cache` trước, quyền chỉ user KhoThiệp; release/source còn lại read-only
với runtime. Resource limit là đề xuất, cần thử thực tế tải upload/Sharp/SSR và
quan sát Tradon trước khi chốt. Không có ExecStartPre migration, không start/reload
Tradon/Nginx trong unit. Dừng/rollback chỉ service KhoThiệp sau phê duyệt.

`GET /api/health` force-dynamic trả `{status:"ok"}`, Cache-Control no-store, không
đọc DB/provider/config/session. `scripts/healthcheck.mjs` gọi loopback 3100, tối
đa 20 lần/2s timeout + 1s backoff; chỉ log boolean. Đây là **liveness**, không
phải DB/readiness. `scripts/production-readiness.mjs` chỉ kiểm tra cấu hình,
luôn `productionVerified=false`. Chưa có kiểm thử unit systemd/Nginx thật.

## 5. Auth, R2, email và secrets

- Giữ nguyên Auth.js database sessions/Prisma Adapter, cookie Secure/HttpOnly/
  SameSite và account linking hiện có. `AUTH_URL=https://<canonical-domain>`;
  Google origin là origin này, callback thêm `/api/auth/callback/google`.
  `AUTH_TRUST_HOST=true` chỉ sau khi ingress Host/proxy đã khóa và kiểm thử.
  Không nới state/PKCE/CSRF. Không sửa UI hoặc luồng Google/OTP trong PR này.
- Resend vẫn yêu cầu verified sender domain thật và kiểm tra domain live trước
  gửi; Mailpit bị chặn production. Không dùng địa chỉ test làm đường tắt.
- R2 private bucket/account key server-only, policy ownership trước mỗi lần đọc;
  không đổi sang public bucket/presigned URL làm mất thu hồi ngay. Local storage
  development vẫn hoạt động; không chuyển provider trên DB có asset local trước
  copy/hash/đối chiếu manifest được duyệt.
- Runtime env không có DIRECT_URL/DIRECT_DATABASE_URL, migration approval hoặc
  credential của Tradon; không NEXT_PUBLIC_ secret. Operator env 0600 riêng cho
  migration, không shell `set -x`, không dump process env hoặc raw config.
- Không log OTP, email, session, request body, private key, storage key, raw DB
  error hoặc URL query OAuth. Review journald/Nginx/error tracking redaction thật
  trước mở public; không bật debug Auth.js.

## 6. Backup, rollback và chốt trước triển khai

Không đụng file backup/database restore test Tradon hiện có. Trước thay đổi hạ
tầng tương lai phải có backup Tradon mới, checksum và kết quả restore được chủ
dự án duyệt; backup chỉ trên cùng VPS chưa đủ. KhoThiệp cần backup DB + manifest
media + bản sao object mã hóa ngoài VPS, retention/RPO/RTO được phê duyệt riêng.
Không tự tạo bucket hoặc xóa backup cũ.

Backup KhoThiệp phải chọn rõ cluster 5433 và database `khothiep_prod` với
credential backup riêng. Kiểm tra danh tính đích trước khi dump, lưu archive
và checksum tách khỏi backup Tradon, rồi diễn tập restore vào môi trường mới
được cách ly. Giữ lịch backup và rollback của Tradon độc lập.

Release rollback: giữ release trước, chỉ đổi service/symlink KhoThiệp khi được
duyệt; schema additive tương thích ngược. Không down-migrate hoặc restore đè DB.
Review migration từng lần, restore sang DB cách ly nếu cần, không reset dữ liệu.

Chưa xác minh bằng credentials thật: PostgreSQL VPS/TLS/ACL/pool, Nginx spoofing
qua TCP thật, systemd sandbox/quota/cache, R2, Resend, Google OAuth/HTTPS và restore
KhoThiệp. Những chốt bảo mật/dependency advisory còn mở của Sprint 9 vẫn áp dụng.
Các test hiện tại dùng URL giả, Prisma factory giả hoặc migration dependencies
injectable; không có production migration và không kết nối VPS.

### Kết quả kiểm tra source ngày 05/12/2026

- 95/95 tests đạt sau đồng bộ main; lint, TypeScript, production build và diff check đạt trên
  Node 24.22.1 local. CI chạy lại cùng bộ kiểm tra cho Node 22 và 24 trên PR.
- Production server thử nghiệm chỉ bind Mac loopback 3100, health HTTP 200 và
  no-store; script healthcheck trả alive=true. Request OTP thiếu/sai hop token
  trả 403/INVALID_REQUEST dù có header forwarded giả. Fixture cố ý dùng DB URL
  bị policy chặn; không bật kết nối DB, không gửi email và đã dừng server test.
- Audit hiện tại: bốn package high (`prisma`, `@prisma/config`, `deepmerge-ts`,
  `effect`) và một low (`minimatch`); không sửa lockfile/dependencies trong PR này.
  Cần xử lý/đánh giá advisory riêng trước phát hành, không coi audit là clean.
- Không kiểm thử UI/authentication thật hoặc Nginx/systemd/PostgreSQL trên VPS
  trong nhiệm vụ source này; không thay thế deployment acceptance test.

## 7. Tài liệu chính thức

- [Next.js self-hosting](https://nextjs.org/docs/app/guides/self-hosting)
- [Nginx proxy_set_header](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_set_header)
- [PostgreSQL 16 SSL](https://www.postgresql.org/docs/16/libpq-ssl.html)
- [Prisma 6 PostgreSQL TLS/pooling](https://www.prisma.io/docs/orm/v6/overview/databases/postgresql)
- [Prisma 6 native URL parser](https://github.com/prisma/prisma-engines/blob/6.19.0/quaint/src/connector/postgres/url.rs)
- [Auth.js deployment](https://authjs.dev/getting-started/deployment)
