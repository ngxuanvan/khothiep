export const TEMPLATE_TIERS = ["FREE", "BASIC", "PREMIUM"] as const;

export type TemplateTier = (typeof TEMPLATE_TIERS)[number];

export const TEMPLATE_CATEGORIES = [
  "MINIMALIST",
  "FLORAL",
  "TRADITIONAL_VIETNAMESE",
  "MODERN",
  "LUXURY",
  "VINTAGE",
] as const;

export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number];

export const INVITATION_SECTIONS = [
  "hero",
  "families",
  "invitation",
  "events",
  "countdown",
  "gallery",
  "map",
  "rsvp",
  "wishes",
  "gift",
] as const;

export type InvitationSection = (typeof INVITATION_SECTIONS)[number];

export const tierDetails: Record<
  TemplateTier,
  { label: string; price: string; description: string }
> = {
  FREE: {
    label: "Free",
    price: "0đ",
    description: "Dùng mẫu miễn phí cho một thiệp cưới.",
  },
  BASIC: {
    label: "Basic",
    price: "99.000đ",
    description: "Gói Basic áp dụng cho một thiệp cưới.",
  },
  PREMIUM: {
    label: "Premium",
    price: "199.000đ",
    description: "Gói Premium áp dụng cho một thiệp cưới.",
  },
};

export const categoryLabels: Record<TemplateCategory, string> = {
  MINIMALIST: "Tối giản",
  FLORAL: "Hoa lá lãng mạn",
  TRADITIONAL_VIETNAMESE: "Truyền thống Việt Nam",
  MODERN: "Hiện đại",
  LUXURY: "Sang trọng",
  VINTAGE: "Cổ điển",
};

export const sectionLabels: Record<InvitationSection, string> = {
  hero: "Trang mở đầu",
  families: "Thông tin hai gia đình",
  invitation: "Lời mời",
  events: "Lịch trình nghi lễ",
  countdown: "Đếm ngược ngày cưới",
  gallery: "Album ảnh cưới",
  map: "Bản đồ chỉ đường",
  rsvp: "Xác nhận tham dự",
  wishes: "Sổ lời chúc",
  gift: "Hộp mừng cưới minh họa",
};

export interface InvitationFamily {
  label: string;
  father: string;
  mother: string;
  location: string;
}

export interface InvitationEvent {
  name: string;
  date: string;
  time: string;
  venue: string;
  address: string;
}

export interface InvitationGalleryItem {
  src: string;
  alt: string;
  caption?: string;
}

export interface InvitationWish {
  name: string;
  message: string;
}

export interface InvitationData {
  bride: string;
  groom: string;
  ceremony: string;
  dateISO: string;
  dateLabel: string;
  lunarDate: string;
  invitationMessage: string;
  brideFamily: InvitationFamily;
  groomFamily: InvitationFamily;
  events: InvitationEvent[];
  gallery: InvitationGalleryItem[];
  wishes: InvitationWish[];
  bank?: {
    bankName: string;
    accountName: string;
    accountNumber: string;
  };
}

export interface WeddingTemplate {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: TemplateCategory;
  tier: TemplateTier;
  thumbnail: string;
  thumbnailAlt: string;
  featured: boolean;
  createdAt: string;
  availableSections: InvitationSection[];
  highlights: string[];
}

interface WeddingTemplateRecord extends WeddingTemplate {
  demoData: InvitationData;
}

const sharedGallery: InvitationGalleryItem[] = [
  {
    src: "/images/cuoi-hien-dai.webp",
    alt: "Cặp đôi trong trang phục cưới tại không gian kiến trúc hiện đại",
  },
  {
    src: "/images/co-dau-ao-dai.webp",
    alt: "Cô dâu Việt Nam trong áo dài trắng thanh lịch",
  },
  {
    src: "/images/cuoi-nha-co.webp",
    alt: "Cặp đôi Việt Nam trong trang phục cưới trước ngôi nhà gỗ",
  },
  {
    src: "/images/thiep-giay.webp",
    alt: "Bộ thiệp cưới giấy màu kem trên bàn gỗ",
  },
];

const templateRecords: WeddingTemplateRecord[] = [
  {
    id: "tpl-minimal-love",
    slug: "tinh-yeu-toi-gian",
    name: "Tình Yêu Tối Giản",
    description:
      "Khoảng trắng rộng, chữ rõ và bố cục gọn gàng dành cho cặp đôi yêu vẻ đẹp hiện đại, thanh lịch.",
    category: "MINIMALIST",
    tier: "FREE",
    thumbnail: "/images/cuoi-hien-dai.webp",
    thumbnailAlt: "Mẫu thiệp Tình Yêu Tối Giản với cặp đôi trong không gian hiện đại",
    featured: true,
    createdAt: "2026-11-12T08:00:00+07:00",
    availableSections: [
      "hero",
      "families",
      "invitation",
      "events",
      "countdown",
      "gallery",
      "rsvp",
      "wishes",
    ],
    highlights: [
      "Bố cục editorial tối giản",
      "Tối ưu tốc độ và màn hình điện thoại",
      "RSVP và sổ lời chúc demo",
    ],
    demoData: {
      bride: "Thảo Vy",
      groom: "Gia Huy",
      ceremony: "Lễ Thành Hôn",
      dateISO: "2027-01-08T18:00:00+07:00",
      dateLabel: "08 · 01 · 2027",
      lunarDate: "01 tháng Chạp năm Bính Ngọ",
      invitationMessage:
        "Chúng mình trân trọng mời bạn đến chung vui trong ngày hai hành trình trở thành một.",
      brideFamily: {
        label: "Nhà gái",
        father: "Ông Nguyễn Minh An",
        mother: "Bà Trần Thu Hà",
        location: "Thành phố Hồ Chí Minh",
      },
      groomFamily: {
        label: "Nhà trai",
        father: "Ông Lê Quốc Hưng",
        mother: "Bà Phạm Ngọc Lan",
        location: "Thành phố Hồ Chí Minh",
      },
      events: [
        {
          name: "Lễ Thành Hôn",
          date: "2027-01-08",
          time: "18:00",
          venue: "Không gian Tiệc cưới KhoThiệp",
          address: "Quận 1, Thành phố Hồ Chí Minh",
        },
      ],
      gallery: [sharedGallery[1], sharedGallery[2], sharedGallery[3]],
      wishes: [
        {
          name: "Minh Anh",
          message: "Chúc hai bạn luôn dịu dàng với nhau trong mọi ngày sau này.",
        },
        {
          name: "Tuấn & Mai",
          message: "Mong hành trình mới của hai bạn luôn đầy ắp niềm vui.",
        },
      ],
    },
  },
  {
    id: "tpl-sweet-rose",
    slug: "hoa-hong-ngot-ngao",
    name: "Hoa Hồng Ngọt Ngào",
    description:
      "Tông hồng phấn, đường nét hoa lá mềm và nhịp chuyển nhẹ tạo nên một lời mời lãng mạn nhưng không cầu kỳ.",
    category: "FLORAL",
    tier: "BASIC",
    thumbnail: "/images/thiep-giay.webp",
    thumbnailAlt: "Mẫu thiệp Hoa Hồng Ngọt Ngào với bộ thiệp giấy màu kem và hồng",
    featured: true,
    createdAt: "2026-11-20T08:00:00+07:00",
    availableSections: [
      "hero",
      "families",
      "invitation",
      "events",
      "countdown",
      "gallery",
      "map",
      "rsvp",
      "wishes",
    ],
    highlights: [
      "Họa tiết hoa hồng vẽ riêng",
      "Album ảnh bố cục mềm mại",
      "Bản đồ, RSVP và lời chúc demo",
    ],
    demoData: {
      bride: "Lan Phương",
      groom: "Đức Anh",
      ceremony: "Lễ Vu Quy & Tiệc Cưới",
      dateISO: "2027-02-14T17:30:00+07:00",
      dateLabel: "14 · 02 · 2027",
      lunarDate: "09 tháng Giêng năm Đinh Mùi",
      invitationMessage:
        "Giữa muôn vàn điều đẹp đẽ, chúng mình biết ơn vì có nhau và có bạn trong ngày vui này.",
      brideFamily: {
        label: "Nhà gái",
        father: "Ông Trần Văn Nam",
        mother: "Bà Nguyễn Hồng Hạnh",
        location: "Hà Nội",
      },
      groomFamily: {
        label: "Nhà trai",
        father: "Ông Phạm Đức Thành",
        mother: "Bà Lê Thanh Mai",
        location: "Hà Nội",
      },
      events: [
        {
          name: "Lễ Vu Quy",
          date: "2027-02-14",
          time: "09:00",
          venue: "Tư gia Nhà Gái",
          address: "Quận Hoàn Kiếm, Hà Nội",
        },
        {
          name: "Tiệc Cưới",
          date: "2027-02-14",
          time: "17:30",
          venue: "Sảnh Hoa Hồng KhoThiệp",
          address: "Quận Ba Đình, Hà Nội",
        },
      ],
      gallery: [sharedGallery[1], sharedGallery[0], sharedGallery[2]],
      wishes: [
        {
          name: "Hà My",
          message: "Chúc tình yêu của hai bạn luôn ngọt ngào như ngày đầu gặp gỡ.",
        },
        {
          name: "Gia đình cô Hương",
          message: "Chúc hai con trăm năm hạnh phúc, gia đình luôn đầy tiếng cười.",
        },
      ],
    },
  },
  {
    id: "tpl-vermilion-tradition",
    slug: "do-son-truyen-thong",
    name: "Đỏ Son Truyền Thống",
    description:
      "Sắc đỏ son và ánh kim trang trọng, tôn vinh nghi lễ gia tiên, Vu Quy, Tân Hôn và Thành Hôn của người Việt.",
    category: "TRADITIONAL_VIETNAMESE",
    tier: "PREMIUM",
    thumbnail: "/images/cuoi-nha-co.webp",
    thumbnailAlt: "Mẫu thiệp Đỏ Son Truyền Thống với cặp đôi Việt Nam trước nhà gỗ",
    featured: true,
    createdAt: "2026-11-28T08:00:00+07:00",
    availableSections: [
      "hero",
      "families",
      "invitation",
      "events",
      "countdown",
      "gallery",
      "map",
      "rsvp",
      "wishes",
      "gift",
    ],
    highlights: [
      "Bố cục nghi lễ Việt cân xứng",
      "Sắc đỏ son và chi tiết ánh kim",
      "Đầy đủ bản đồ, RSVP, lời chúc và QR demo",
    ],
    demoData: {
      bride: "Bảo Ngọc",
      groom: "Minh Khôi",
      ceremony: "Lễ Vu Quy & Thành Hôn",
      dateISO: "2026-12-20T11:00:00+07:00",
      dateLabel: "20 · 12 · 2026",
      lunarDate: "12 tháng Mười Một năm Bính Ngọ",
      invitationMessage:
        "Hai gia đình trân trọng kính mời quý thân hữu đến dự lễ thành hôn của hai con chúng tôi.",
      brideFamily: {
        label: "Nhà gái",
        father: "Ông Vũ Văn Bình",
        mother: "Bà Nguyễn Thị Hòa",
        location: "Thành phố Hồ Chí Minh",
      },
      groomFamily: {
        label: "Nhà trai",
        father: "Ông Trần Minh Đức",
        mother: "Bà Lê Ngọc Ánh",
        location: "Thành phố Hồ Chí Minh",
      },
      events: [
        {
          name: "Lễ Vu Quy",
          date: "2026-12-20",
          time: "08:00",
          venue: "Tư gia Nhà Gái",
          address: "Quận 3, Thành phố Hồ Chí Minh",
        },
        {
          name: "Lễ Thành Hôn",
          date: "2026-12-20",
          time: "11:00",
          venue: "Sảnh Trống Đồng KhoThiệp",
          address: "Quận 1, Thành phố Hồ Chí Minh",
        },
      ],
      gallery: [sharedGallery[1], sharedGallery[3], sharedGallery[0]],
      wishes: [
        {
          name: "Gia đình bác Minh",
          message: "Chúc hai cháu trăm năm hòa hợp, sớm đón nhiều niềm vui mới.",
        },
        {
          name: "Nhóm bạn đại học",
          message: "Mừng cho hai bạn đã tìm thấy mái nhà trong nhau.",
        },
      ],
      bank: {
        bankName: "Ngân hàng Demo",
        accountName: "MINH KHOI",
        accountNumber: "0000 0000 0000",
      },
    },
  },
];

export const weddingTemplates: WeddingTemplate[] = templateRecords.map((record) => ({
  id: record.id,
  slug: record.slug,
  name: record.name,
  description: record.description,
  category: record.category,
  tier: record.tier,
  thumbnail: record.thumbnail,
  thumbnailAlt: record.thumbnailAlt,
  featured: record.featured,
  createdAt: record.createdAt,
  availableSections: [...record.availableSections],
  highlights: [...record.highlights],
}));

const demoInvitationDataBySlug = new Map(
  templateRecords.map((template) => [template.slug, template.demoData]),
);

export function cloneInvitationData(data: InvitationData): InvitationData {
  return {
    ...data,
    brideFamily: { ...data.brideFamily },
    groomFamily: { ...data.groomFamily },
    events: data.events.map((event) => ({ ...event })),
    gallery: data.gallery.map((image) => ({ ...image })),
    wishes: data.wishes.map((wish) => ({ ...wish })),
    bank: data.bank ? { ...data.bank } : undefined,
  };
}

export function getDemoInvitationData(slug: string) {
  const data = demoInvitationDataBySlug.get(slug);
  return data ? cloneInvitationData(data) : undefined;
}

export function getTemplateBySlug(slug: string) {
  return weddingTemplates.find((template) => template.slug === slug);
}

export function getRelatedTemplates(template: WeddingTemplate, limit = 2) {
  return weddingTemplates
    .filter((item) => item.slug !== template.slug)
    .sort((a, b) => {
      const aSameCategory = a.category === template.category ? 1 : 0;
      const bSameCategory = b.category === template.category ? 1 : 0;
      return bSameCategory - aSameCategory;
    })
    .slice(0, limit);
}

const tierRank: Record<TemplateTier, number> = {
  FREE: 0,
  BASIC: 1,
  PREMIUM: 2,
};

export function canAccessTemplate(accountTier: TemplateTier, templateTier: TemplateTier) {
  return tierRank[accountTier] >= tierRank[templateTier];
}
