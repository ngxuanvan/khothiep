import Image from "next/image";
import { Countdown } from "@/components/invitation/countdown";
import { DemoRsvp, DemoWishForm } from "@/components/invitation/demo-interactions";
import type { InvitationSection, WeddingTemplate } from "@/lib/templates";
import styles from "./invitation-renderer.module.css";

interface InvitationRendererProps {
  template: WeddingTemplate;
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

function MinimalHero({ template }: InvitationRendererProps) {
  const data = template.previewData;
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
          src={template.thumbnail}
          alt={template.thumbnailAlt}
          fill
          loading="eager"
          sizes="(max-width: 768px) 100vw, 58vw"
          className={styles.coverImage}
        />
      </div>
    </header>
  );
}

function FloralHero({ template }: InvitationRendererProps) {
  const data = template.previewData;
  return (
    <header className={styles.floralHero}>
      <FloralSprig />
      <FloralSprig flip />
      <div className={styles.floralHeroImage}>
        <Image
          src={template.thumbnail}
          alt={template.thumbnailAlt}
          fill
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

function TraditionalHero({ template }: InvitationRendererProps) {
  const data = template.previewData;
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
            src={template.thumbnail}
            alt={template.thumbnailAlt}
            fill
            loading="eager"
            sizes="(max-width: 768px) 100vw, 50vw"
            className={styles.coverImage}
          />
        </div>
      </div>
    </header>
  );
}

function DemoNotice() {
  return (
    <aside className={styles.demoNotice} aria-label="Thông báo bản demo">
      Đây là thiệp mẫu với dữ liệu minh họa. RSVP, lời chúc và QR không ghi nhận giao dịch thật.
    </aside>
  );
}

function InvitationMessage({ template }: InvitationRendererProps) {
  const data = template.previewData;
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

function FamiliesSection({ template }: InvitationRendererProps) {
  const { brideFamily, groomFamily } = template.previewData;
  const families = [groomFamily, brideFamily];

  return (
    <section className={`${styles.section} ${styles.familiesSection}`}>
      <h2>Hai bên gia đình</h2>
      <div className={styles.familyGrid}>
        {families.map((family) => (
          <div key={family.label}>
            <p>{family.label}</p>
            <strong>{family.father}</strong>
            <strong>{family.mother}</strong>
            <span>{family.location}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function EventsSection({ template }: InvitationRendererProps) {
  return (
    <section className={`${styles.section} ${styles.eventsSection}`}>
      <h2>Lịch trình ngày cưới</h2>
      <div className={styles.eventList}>
        {template.previewData.events.map((event) => (
          <article key={`${event.name}-${event.time}`}>
            <div>
              <p>{event.date}</p>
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

function CountdownSection({ template }: InvitationRendererProps) {
  return (
    <section className={`${styles.section} ${styles.countdownSection}`}>
      <p className={styles.sectionKicker}>Hẹn gặp bạn trong</p>
      <h2>Khoảnh khắc đáng nhớ</h2>
      <Countdown target={template.previewData.dateISO} />
    </section>
  );
}

function GallerySection({ template }: InvitationRendererProps) {
  return (
    <section className={`${styles.section} ${styles.gallerySection}`}>
      <div className={styles.galleryHeading}>
        <h2>Chuyện chúng mình</h2>
        <p>Một vài khoảnh khắc trong hành trình đi đến ngày hôm nay.</p>
      </div>
      <div className={styles.galleryGrid}>
        {template.previewData.gallery.map((image, index) => (
          <figure key={`${image.src}-${index}`}>
            <Image
              src={image.src}
              alt={image.alt}
              fill
              sizes="(max-width: 768px) 100vw, 50vw"
              className={styles.coverImage}
            />
          </figure>
        ))}
      </div>
    </section>
  );
}

function MapSection({ template }: InvitationRendererProps) {
  const event = template.previewData.events.at(-1);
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

function RsvpSection({ template }: InvitationRendererProps) {
  const data = template.previewData;
  return (
    <section className={`${styles.section} ${styles.interactionSection}`}>
      <div>
        <p className={styles.sectionKicker}>Phản hồi trước ngày cưới</p>
        <h2>Bạn sẽ đến chung vui chứ?</h2>
        <p>
          Phản hồi mẫu giúp {data.groom} và {data.bride} hình dung trải nghiệm RSVP. Dữ liệu không được lưu.
        </p>
      </div>
      <DemoRsvp />
    </section>
  );
}

function WishesSection({ template }: InvitationRendererProps) {
  return (
    <section className={`${styles.section} ${styles.wishesSection}`}>
      <div className={styles.wishIntro}>
        <p className={styles.sectionKicker}>Sổ lời chúc</p>
        <h2>Đôi lời thương mến</h2>
      </div>
      <div className={styles.wishList}>
        {template.previewData.wishes.map((wish) => (
          <blockquote key={`${wish.name}-${wish.message}`}>
            <p>“{wish.message}”</p>
            <cite>{wish.name}</cite>
          </blockquote>
        ))}
      </div>
      <DemoWishForm />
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

function GiftSection({ template }: InvitationRendererProps) {
  const bank = template.previewData.bank;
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

function InvitationFooter({ template }: InvitationRendererProps) {
  const data = template.previewData;
  return (
    <footer className={styles.invitationFooter}>
      <p>Cảm ơn bạn đã dành thời gian cho ngày vui của chúng mình.</p>
      <strong>
        {data.groom} &amp; {data.bride}
      </strong>
      <span>Thiệp mẫu được tạo bởi KhoThiệp</span>
    </footer>
  );
}

export function InvitationRenderer({ template }: InvitationRendererProps) {
  const sections = new Set<InvitationSection>(template.availableSections);
  const has = (section: InvitationSection) => sections.has(section);

  const sectionComponents = {
    invitation: has("invitation") ? <InvitationMessage template={template} /> : null,
    families: has("families") ? <FamiliesSection template={template} /> : null,
    events: has("events") ? <EventsSection template={template} /> : null,
    countdown: has("countdown") ? <CountdownSection template={template} /> : null,
    gallery: has("gallery") ? <GallerySection template={template} /> : null,
    map: has("map") ? <MapSection template={template} /> : null,
    rsvp: has("rsvp") ? <RsvpSection template={template} /> : null,
    wishes: has("wishes") ? <WishesSection template={template} /> : null,
    gift: has("gift") ? <GiftSection template={template} /> : null,
  };

  if (template.slug === "hoa-hong-ngot-ngao") {
    return (
      <main id="noi-dung-chinh" className={`${styles.renderer} ${styles.floralTheme}`}>
        <FloralHero template={template} />
        <DemoNotice />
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
        <InvitationFooter template={template} />
      </main>
    );
  }

  if (template.slug === "do-son-truyen-thong") {
    return (
      <main id="noi-dung-chinh" className={`${styles.renderer} ${styles.traditionalTheme}`}>
        <TraditionalHero template={template} />
        <DemoNotice />
        {sectionComponents.families}
        {sectionComponents.invitation}
        {sectionComponents.events}
        {sectionComponents.countdown}
        {sectionComponents.gallery}
        {sectionComponents.map}
        {sectionComponents.gift}
        {sectionComponents.rsvp}
        {sectionComponents.wishes}
        <InvitationFooter template={template} />
      </main>
    );
  }

  return (
    <main id="noi-dung-chinh" className={`${styles.renderer} ${styles.minimalTheme}`}>
      <MinimalHero template={template} />
      <DemoNotice />
      {sectionComponents.invitation}
      {sectionComponents.countdown}
      {sectionComponents.gallery}
      <div className={styles.minimalSplit}>
        {sectionComponents.families}
        {sectionComponents.events}
      </div>
      {sectionComponents.rsvp}
      {sectionComponents.wishes}
      <InvitationFooter template={template} />
    </main>
  );
}
