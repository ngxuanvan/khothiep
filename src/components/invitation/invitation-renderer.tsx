import Image from "next/image";
import type { ReactNode } from "react";
import { Countdown } from "@/components/invitation/countdown";
import { DemoRsvp, DemoWishForm } from "@/components/invitation/demo-interactions";
import type {
  InvitationData,
  InvitationSection,
  WeddingTemplate,
} from "@/lib/templates";
import type { SafeMediaAsset } from "@/lib/media-assets";
import styles from "./invitation-renderer.module.css";

interface InvitationRendererProps {
  template: WeddingTemplate;
  invitationData: InvitationData;
  mode?: "demo" | "editor" | "published";
  mediaAssets?: SafeMediaAsset[];
  rsvpForm?: ReactNode;
  wishForm?: ReactNode;
  wishesEnabled?: boolean;
  rsvpEnabled?: boolean;
}

function coverDetails(template: WeddingTemplate, data: InvitationData, mediaAssets: SafeMediaAsset[] = []) {
  const cover = mediaAssets.find((asset) => asset.kind === "COVER");
  return cover
    ? { src: cover.url, alt: `Ảnh bìa lễ cưới của ${data.groom} và ${data.bride}`, uploaded: true }
    : { src: template.thumbnail, alt: template.thumbnailAlt, uploaded: false };
}

function formatEventDate(date: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return date;

  const [, year, month, day] = match;
  const value = new Date(`${year}-${month}-${day}T12:00:00+07:00`);
  const weekday = new Intl.DateTimeFormat("vi-VN", {
    weekday: "long",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(value);

  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}, ${day}/${month}/${year}`;
}

function FloralSprig({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 180 260"
      aria-hidden="true"
      className={flip ? styles.floralSprigFlip : styles.floralSprig}
    >
      <path d="M28 244C91 183 82 92 148 22" fill="none" stroke="currentColor" strokeWidth="3" />
      <path d="M78 174C37 167 20 142 23 113 57 116 79 137 78 174Z" fill="currentColor" opacity=".22" />
      <path d="M100 128c38-4 58-27 61-57-34 1-57 20-61 57Z" fill="currentColor" opacity=".34" />
      <path d="M119 84c-25-11-34-31-29-51 22 6 35 25 29 51Z" fill="currentColor" opacity=".2" />
      <circle cx="145" cy="24" r="14" fill="currentColor" opacity=".28" />
      <circle cx="132" cy="34" r="12" fill="currentColor" opacity=".22" />
      <circle cx="151" cy="40" r="11" fill="currentColor" opacity=".34" />
    </svg>
  );
}

function MinimalHero({ template, invitationData: data, mediaAssets }: InvitationRendererProps) {
  const cover = coverDetails(template, data, mediaAssets);
  return (
    <header className={styles.minimalHero}>
      <div className={styles.minimalHeroCopy}>
        <p>{data.ceremony}</p>
        <h1>
          {data.groom}
          <span>&amp;</span>
          {data.bride}
        </h1>
        <div className={styles.minimalDate}>
          <strong>{data.dateLabel}</strong>
          <span>{data.lunarDate}</span>
        </div>
      </div>
      <div className={styles.minimalHeroImage}>
        <Image
          src={cover.src}
          alt={cover.alt}
          fill
          unoptimized={cover.uploaded}
          loading="eager"
          sizes="(max-width: 768px) 100vw, 58vw"
          className={styles.coverImage}
        />
      </div>
    </header>
  );
}

function FloralHero({ template, invitationData: data, mediaAssets }: InvitationRendererProps) {
  const cover = coverDetails(template, data, mediaAssets);
  return (
    <header className={styles.floralHero}>
      <FloralSprig />
      <FloralSprig flip />
      <div className={styles.floralHeroImage}>
        <Image
          src={cover.src}
          alt={cover.alt}
          fill
          unoptimized={cover.uploaded}
          loading="eager"
          sizes="(max-width: 768px) 86vw, 440px"
          className={styles.coverImage}
        />
      </div>
      <div className={styles.floralHeroCopy}>
        <p>{data.ceremony}</p>
        <h1>
          {data.groom} <span>&amp;</span> {data.bride}
        </h1>
        <strong>{data.dateLabel}</strong>
        <small>{data.lunarDate}</small>
      </div>
    </header>
  );
}

function TraditionalHero({ template, invitationData: data, mediaAssets }: InvitationRendererProps) {
  const cover = coverDetails(template, data, mediaAssets);
  return (
    <header className={styles.traditionalHero}>
      <div className={styles.traditionalFamilyLine}>
        <span>{data.groomFamily.label}</span>
        <strong>Hỷ</strong>
        <span>{data.brideFamily.label}</span>
      </div>
      <div className={styles.traditionalHeroGrid}>
        <div className={styles.traditionalHeroCopy}>
          <p>{data.ceremony}</p>
          <h1>
            {data.groom}
            <span>&amp;</span>
            {data.bride}
          </h1>
          <div>
            <strong>{data.dateLabel}</strong>
            <small>{data.lunarDate}</small>
          </div>
        </div>
        <div className={styles.traditionalHeroImage}>
          <Image
            src={cover.src}
            alt={cover.alt}
            fill
            unoptimized={cover.uploaded}
            loading="eager"
            sizes="(max-width: 768px) 100vw, 50vw"
            className={styles.coverImage}
          />
        </div>
      </div>
    </header>
  );
}

function DemoNotice({ mode }: Pick<InvitationRendererProps, "mode">) {
  if (mode === "published") return null;
  return (
    <aside className={styles.demoNotice} aria-label="Thông báo bản demo">
      {mode === "editor"
        ? "Bản chỉnh sửa cục bộ. RSVP, lời chúc và QR chỉ minh họa, chưa ghi nhận dữ liệu hoặc giao dịch thật."
        : "Đây là thiệp mẫu với dữ liệu minh họa. RSVP, lời chúc và QR không ghi nhận giao dịch thật."}
    </aside>
  );
}

function InvitationMessage({ invitationData: data }: InvitationRendererProps) {
  return (
    <section className={`${styles.section} ${styles.invitationMessage}`}>
      <p className={styles.sectionKicker}>Trân trọng kính mời</p>
      <h2>Ngày vui của chúng mình</h2>
      <blockquote>{data.invitationMessage}</blockquote>
      <p>
        Sự hiện diện của bạn là niềm vui và là món quà quý giá dành cho {data.groom} &amp; {data.bride}.
      </p>
    </section>
  );
}

function FamiliesSection({ invitationData }: InvitationRendererProps) {
  const { brideFamily, groomFamily } = invitationData;
  const families = [groomFamily, brideFamily];

  return (
    <section className={`${styles.section} ${styles.familiesSection}`}>
      <h2>Hai bên gia đình</h2>
      <div className={styles.familyGrid}>
        {families.map((family) => (
          <div key={family.label}>
            <p>{family.label}</p>
            {family.father && <strong>{family.father}</strong>}
            {family.mother && <strong>{family.mother}</strong>}
            {family.location && <span>{family.location}</span>}
          </div>
        ))}
      </div>
    </section>
  );
}

function EventsSection({ invitationData }: InvitationRendererProps) {
  return (
    <section className={`${styles.section} ${styles.eventsSection}`}>
      <h2>Lịch trình ngày cưới</h2>
      <div className={styles.eventList}>
        {invitationData.events.map((event, index) => (
          <article key={`${event.name}-${event.time}-${index}`}>
            <div>
              <p>{formatEventDate(event.date)}</p>
              <strong>{event.time}</strong>
            </div>
            <div>
              <h3>{event.name}</h3>
              <p>{event.venue}</p>
              <span>{event.address}</span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function CountdownSection({ invitationData }: InvitationRendererProps) {
  return (
    <section className={`${styles.section} ${styles.countdownSection}`}>
      <p className={styles.sectionKicker}>Hẹn gặp bạn trong</p>
      <h2>Khoảnh khắc đáng nhớ</h2>
      <Countdown target={invitationData.dateISO} />
    </section>
  );
}

function GallerySection({ invitationData, mediaAssets = [] }: InvitationRendererProps) {
  const uploadedImages = mediaAssets
    .filter((asset) => asset.kind !== "AUDIO")
    .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt));
  const gallery = uploadedImages.length > 0
    ? uploadedImages.map((asset, index) => ({
        id: asset.id,
        src: asset.url,
        alt: `Ảnh cưới ${index + 1}`,
        caption: undefined,
        uploaded: true,
      }))
    : invitationData.gallery.map((image, index) => ({ ...image, id: `${image.src}-${index}`, uploaded: false }));
  return (
    <section className={`${styles.section} ${styles.gallerySection}`}>
      <div className={styles.galleryHeading}>
        <h2>Chuyện chúng mình</h2>
        <p>Một vài khoảnh khắc trong hành trình đi đến ngày hôm nay.</p>
      </div>
      <div className={styles.galleryGrid}>
        {gallery.map((image) => (
          <figure key={image.id}>
            <Image
              src={image.src}
              alt={image.alt}
              fill
              unoptimized={image.uploaded}
              sizes="(max-width: 768px) 100vw, 50vw"
              className={styles.coverImage}
            />
            {image.caption && <figcaption>{image.caption}</figcaption>}
          </figure>
        ))}
      </div>
    </section>
  );
}

function MusicPlayer({ mediaAssets = [] }: Pick<InvitationRendererProps, "mediaAssets">) {
  const audio = mediaAssets.find((asset) => asset.kind === "AUDIO" && asset.enabled);
  if (!audio) return null;
  return (
    <aside className={styles.musicPlayer} aria-label="Nhạc nền thiệp cưới">
      <div>
        <strong>Nhạc nền</strong>
        <span>Chỉ phát khi bạn chủ động nhấn</span>
      </div>
      <audio controls preload="metadata" src={audio.url}>Trình duyệt của bạn không hỗ trợ phát nhạc.</audio>
    </aside>
  );
}

function MapSection({ invitationData }: InvitationRendererProps) {
  const event = invitationData.events.at(-1);
  if (!event) return null;

  const mapQuery = encodeURIComponent(`${event.venue}, ${event.address}`);

  return (
    <section className={`${styles.section} ${styles.mapSection}`}>
      <div className={styles.mapIllustration} aria-hidden="true">
        <span className={styles.mapRoadOne} />
        <span className={styles.mapRoadTwo} />
        <span className={styles.mapPin}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="4" fill="currentColor" />
          </svg>
        </span>
      </div>
      <div className={styles.mapCopy}>
        <p className={styles.sectionKicker}>Địa điểm tổ chức</p>
        <h2>{event.venue}</h2>
        <p>{event.address}</p>
        <a
          href={`https://www.google.com/maps/search/?api=1&query=${mapQuery}`}
          target="_blank"
          rel="noreferrer"
        >
          Mở chỉ đường
        </a>
      </div>
    </section>
  );
}

function RsvpSection({ invitationData: data, mode, rsvpForm }: InvitationRendererProps) {
  return (
    <section className={`${styles.section} ${styles.interactionSection}`}>
      <div>
        <p className={styles.sectionKicker}>Phản hồi trước ngày cưới</p>
        <h2>Bạn sẽ đến chung vui chứ?</h2>
        <p>
          {mode === "published"
            ? `Xác nhận giúp ${data.groom} và ${data.bride} chuẩn bị đón tiếp bạn chu đáo hơn.`
            : `Phản hồi mẫu giúp ${data.groom} và ${data.bride} hình dung trải nghiệm RSVP. Dữ liệu không được lưu.`}
        </p>
      </div>
      {mode === "published" ? rsvpForm : <DemoRsvp />}
    </section>
  );
}

function WishesSection({ invitationData, mode, wishForm, wishesEnabled = true }: InvitationRendererProps) {
  if (mode === "published" && !wishesEnabled) return null;
  return (
    <section className={`${styles.section} ${styles.wishesSection}`}>
      <div className={styles.wishIntro}>
        <p className={styles.sectionKicker}>Sổ lời chúc</p>
        <h2>Đôi lời thương mến</h2>
      </div>
      <div className={styles.wishList}>
        {invitationData.wishes.map((wish) => (
          <blockquote key={`${wish.name}-${wish.message}`}>
            <p>“{wish.message}”</p>
            <cite>{wish.name}</cite>
          </blockquote>
        ))}
      </div>
      {mode === "published" ? (wishesEnabled ? wishForm : null) : <DemoWishForm />}
    </section>
  );
}

function DemoQr() {
  const cells = [
    [0, 0, 7, 7],
    [22, 0, 7, 7],
    [0, 22, 7, 7],
    [10, 2, 2, 2],
    [14, 1, 3, 2],
    [9, 7, 4, 3],
    [15, 6, 2, 5],
    [19, 9, 3, 3],
    [7, 13, 3, 4],
    [12, 12, 5, 2],
    [18, 14, 4, 3],
    [10, 18, 2, 5],
    [14, 17, 3, 3],
    [20, 20, 5, 2],
    [8, 25, 4, 3],
    [15, 23, 2, 5],
    [24, 12, 3, 4],
  ];

  return (
    <svg viewBox="0 0 29 29" role="img" aria-label="Mã QR ngân hàng minh họa, không thể giao dịch">
      <rect width="29" height="29" fill="#fff" />
      {cells.map(([x, y, width, height], index) => (
        <rect key={index} x={x} y={y} width={width} height={height} fill="currentColor" />
      ))}
      <rect x="2" y="2" width="3" height="3" fill="#fff" />
      <rect x="24" y="2" width="3" height="3" fill="#fff" />
      <rect x="2" y="24" width="3" height="3" fill="#fff" />
    </svg>
  );
}

function GiftSection({ invitationData }: InvitationRendererProps) {
  const bank = invitationData.bank;
  if (!bank) return null;

  return (
    <section className={`${styles.section} ${styles.giftSection}`}>
      <div>
        <p className={styles.sectionKicker}>Hộp mừng cưới</p>
        <h2>Gửi lời chúc từ xa</h2>
        <p>
          QR dưới đây chỉ để minh họa bố cục. Đây không phải mã thanh toán và không thể thực hiện giao dịch.
        </p>
        <dl>
          <div>
            <dt>Ngân hàng</dt>
            <dd>{bank.bankName}</dd>
          </div>
          <div>
            <dt>Chủ tài khoản</dt>
            <dd>{bank.accountName}</dd>
          </div>
          <div>
            <dt>Số tài khoản demo</dt>
            <dd>{bank.accountNumber}</dd>
          </div>
        </dl>
      </div>
      <div className={styles.qrCard}>
        <DemoQr />
        <strong>QR minh họa</strong>
        <span>Không dùng để chuyển khoản</span>
      </div>
    </section>
  );
}

function InvitationFooter({ invitationData: data, mode }: InvitationRendererProps) {
  return (
    <footer className={styles.invitationFooter}>
      <p>Cảm ơn bạn đã dành thời gian cho ngày vui của chúng mình.</p>
      <strong>
        {data.groom} &amp; {data.bride}
      </strong>
      <span>{mode === "published" ? "Thiệp cưới được tạo bởi KhoThiệp" : "Thiệp mẫu được tạo bởi KhoThiệp"}</span>
    </footer>
  );
}

export function InvitationRenderer({
  template,
  invitationData,
  mode = "demo",
  mediaAssets = [],
  rsvpForm,
  wishForm,
  wishesEnabled = true,
  rsvpEnabled = true,
}: InvitationRendererProps) {
  const sections = new Set<InvitationSection>(template.availableSections);
  const has = (section: InvitationSection) => sections.has(section);

  const sectionComponents = {
    invitation: has("invitation") ? <InvitationMessage template={template} invitationData={invitationData} /> : null,
    families: has("families") ? <FamiliesSection template={template} invitationData={invitationData} /> : null,
    events: has("events") ? <EventsSection template={template} invitationData={invitationData} /> : null,
    countdown: has("countdown") ? <CountdownSection template={template} invitationData={invitationData} /> : null,
    gallery: has("gallery") ? <GallerySection template={template} invitationData={invitationData} mediaAssets={mediaAssets} /> : null,
    map: has("map") ? <MapSection template={template} invitationData={invitationData} /> : null,
    rsvp: has("rsvp") && (mode !== "published" || rsvpEnabled) ? <RsvpSection template={template} invitationData={invitationData} mode={mode} rsvpForm={rsvpForm} /> : null,
    wishes: has("wishes") ? <WishesSection template={template} invitationData={invitationData} mode={mode} wishForm={wishForm} wishesEnabled={wishesEnabled} /> : null,
    gift: has("gift") ? <GiftSection template={template} invitationData={invitationData} /> : null,
  };

  if (template.slug === "hoa-hong-ngot-ngao") {
    return (
      <main id="noi-dung-chinh" className={`${styles.renderer} ${styles.floralTheme}`}>
        <FloralHero template={template} invitationData={invitationData} mediaAssets={mediaAssets} />
        <DemoNotice mode={mode} />
        <MusicPlayer mediaAssets={mediaAssets} />
        {sectionComponents.invitation}
        {sectionComponents.gallery}
        {sectionComponents.countdown}
        {sectionComponents.families}
        <div className={styles.floralSplit}>
          {sectionComponents.events}
          {sectionComponents.map}
        </div>
        {sectionComponents.rsvp}
        {sectionComponents.wishes}
        <InvitationFooter template={template} invitationData={invitationData} mode={mode} />
      </main>
    );
  }

  if (template.slug === "do-son-truyen-thong") {
    return (
      <main id="noi-dung-chinh" className={`${styles.renderer} ${styles.traditionalTheme}`}>
        <TraditionalHero template={template} invitationData={invitationData} mediaAssets={mediaAssets} />
        <DemoNotice mode={mode} />
        <MusicPlayer mediaAssets={mediaAssets} />
        {sectionComponents.families}
        {sectionComponents.invitation}
        {sectionComponents.events}
        {sectionComponents.countdown}
        {sectionComponents.gallery}
        {sectionComponents.map}
        {sectionComponents.gift}
        {sectionComponents.rsvp}
        {sectionComponents.wishes}
        <InvitationFooter template={template} invitationData={invitationData} mode={mode} />
      </main>
    );
  }

  return (
    <main id="noi-dung-chinh" className={`${styles.renderer} ${styles.minimalTheme}`}>
      <MinimalHero template={template} invitationData={invitationData} mediaAssets={mediaAssets} />
      <DemoNotice mode={mode} />
      <MusicPlayer mediaAssets={mediaAssets} />
      {sectionComponents.invitation}
      {sectionComponents.countdown}
      {sectionComponents.gallery}
      <div className={styles.minimalSplit}>
        {sectionComponents.families}
        {sectionComponents.events}
      </div>
      {sectionComponents.rsvp}
      {sectionComponents.wishes}
      <InvitationFooter template={template} invitationData={invitationData} mode={mode} />
    </main>
  );
}
