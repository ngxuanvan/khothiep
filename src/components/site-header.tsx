"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const navigation = [
  { label: "Trang chủ", href: "/" },
  { label: "Mẫu thiệp", href: "/mau-thiep" },
  { label: "Màn hình LED", href: "/man-hinh-led" },
  { label: "Slide ảnh", href: "/slide-anh-cuoi" },
  { label: "Cách tạo", href: "/#cach-tao" },
  { label: "Tính năng", href: "/#tinh-nang" },
  { label: "Bảng giá", href: "/bang-gia" },
];

export function BrandLogo() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <Image
        src="/brand/khothiep-mark.png"
        alt=""
        width={44}
        height={44}
        className="size-10 object-contain sm:size-11"
        priority
      />
      <span className="font-signature text-[27px] font-semibold leading-none tracking-tight text-[#1c171a]">
        KhoThiệp
      </span>
    </span>
  );
}

type AccountState = "loading" | "anonymous" | "authenticated";

function AccountActions({
  mobile = false,
  onNavigate,
}: {
  mobile?: boolean;
  onNavigate?: () => void;
}) {
  const [accountState, setAccountState] = useState<AccountState>("loading");

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { credentials: "same-origin" })
      .then((response) => response.json())
      .then((session) => {
        if (active) setAccountState(session?.user?.id ? "authenticated" : "anonymous");
      })
      .catch(() => {
        if (active) setAccountState("anonymous");
      });
    return () => {
      active = false;
    };
  }, []);

  if (accountState === "loading") {
    return <div aria-hidden="true" className={mobile ? "h-24" : "hidden h-11 w-[194px] xl:block"} />;
  }

  if (mobile) {
    return (
      <div className="mt-2 grid grid-cols-2 gap-2 border-t border-black/[0.07] pt-3">
        <Link
          href={accountState === "authenticated" ? "/tai-khoan" : "/dang-nhap"}
          onClick={onNavigate}
          className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-black/10 bg-white px-4 text-sm font-semibold text-[#1c171a]"
        >
          {accountState === "authenticated" ? "Tài khoản" : "Đăng nhập"}
        </Link>
        <Link
          href={accountState === "authenticated" ? "/dashboard" : "/dang-ky"}
          onClick={onNavigate}
          className="inline-flex min-h-11 items-center justify-center rounded-2xl bg-brand-contrast px-4 text-sm font-semibold text-white"
        >
          {accountState === "authenticated" ? "Quản lý thiệp" : "Đăng ký"}
        </Link>
      </div>
    );
  }

  return (
    <div className="hidden items-center gap-1.5 xl:flex">
      <Link
        href={accountState === "authenticated" ? "/tai-khoan" : "/dang-nhap"}
        className="inline-flex h-11 items-center rounded-full px-4 text-sm font-semibold text-[#1c171a]/75 transition-colors hover:bg-black/[0.04] hover:text-[#1c171a]"
      >
        {accountState === "authenticated" ? "Tài khoản" : "Đăng nhập"}
      </Link>
      <Link
        href={accountState === "authenticated" ? "/dashboard" : "/dang-ky"}
        className="inline-flex h-11 items-center rounded-full bg-[#1c171a] px-5 text-sm font-semibold text-white transition-colors hover:bg-black"
      >
        {accountState === "authenticated" ? "Quản lý thiệp" : "Đăng ký"}
      </Link>
    </div>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const prefersReducedMotion = useReducedMotion();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [hoveredHref, setHoveredHref] = useState<string | null>(null);
  const [activeHash, setActiveHash] = useState<string>("");

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 16);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Track visible homepage sections so the sliding indicator glides automatically on scroll
  useEffect(() => {
    if (pathname !== "/") return;

    const sectionIds = ["tinh-nang", "cach-tao"];
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);

        if (visible.length > 0) {
          setActiveHash(`/#${visible[0].target.id}`);
        } else if (window.scrollY < 260) {
          setActiveHash("");
        }
      },
      { rootMargin: "-30% 0px -45% 0px", threshold: [0.1, 0.35, 0.6] },
    );

    elements.forEach((el) => observer.observe(el));

    const handleTopReset = () => {
      if (window.scrollY < 200) {
        setActiveHash("");
      }
    };
    window.addEventListener("scroll", handleTopReset, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", handleTopReset);
    };
  }, [pathname]);

  const currentHref =
    pathname.startsWith("/mau-thiep") ||
    pathname.startsWith("/xem-truoc") ||
    pathname.startsWith("/tao-thiep") ||
    pathname.startsWith("/ban-nhap")
      ? "/mau-thiep"
      : pathname.startsWith("/man-hinh-led") || pathname.startsWith("/tao-man-hinh-led") || pathname.startsWith("/dashboard/man-hinh-led")
      ? "/man-hinh-led"
      : pathname === "/bang-gia"
      ? "/bang-gia"
      : activeHash && pathname === "/"
        ? activeHash
        : "/";

  const indicatorHref = hoveredHref ?? currentHref;

  return (
    <header
      className="fixed inset-x-0 top-0 z-50 px-3 pt-3.5 sm:px-6 sm:pt-4 lg:px-8"
      role="banner"
      aria-label="Thanh điều hướng chính"
    >
      <div className="mx-auto max-w-7xl">
        {/* Glass Pill Shell: transparent without outer border at top, reveals glass pill when scrolled */}
        <div
          className={`relative flex h-16 items-center justify-between gap-4 rounded-full border px-3 pl-4 transition-all duration-300 sm:h-[68px] sm:px-4 sm:pl-5 ${
            scrolled
              ? "border-white/80 bg-white/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_16px_38px_-14px_rgba(28,23,26,0.22)] ring-1 ring-[#1c171a]/[0.08] backdrop-blur-2xl backdrop-saturate-150"
              : "border-transparent bg-transparent shadow-none ring-0"
          }`}
        >
          {/* Left: Brand */}
          <Link
            href="/"
            aria-label="KhoThiệp — Trang chủ"
            className="shrink-0 transition-transform duration-200 hover:scale-[1.02]"
            onClick={() => {
              setActiveHash("");
              setMobileOpen(false);
            }}
          >
            <BrandLogo />
          </Link>

          {/* Center: Glass Pill Nav with Sliding Indicator */}
          <nav
            aria-label="Điều hướng chính"
            onMouseLeave={() => setHoveredHref(null)}
            className="hidden items-center gap-1 rounded-full border border-black/[0.05] bg-[#1c171a]/[0.035] p-1.5 backdrop-blur-md xl:flex"
          >
            {navigation.map((item) => {
              const isHighlighted = indicatorHref === item.href;
              const isCurrent = currentHref === item.href;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isCurrent ? "page" : undefined}
                  onMouseEnter={() => setHoveredHref(item.href)}
                  onClick={() => {
                    setActiveHash(item.href.startsWith("/#") ? item.href : "");
                  }}
                  className={`relative rounded-full px-3 py-2 text-[14px] whitespace-nowrap transition-colors duration-200 xl:px-3 xl:text-[14px] ${
                    isHighlighted
                      ? "font-semibold text-brand"
                      : "font-medium text-[#1c171a]/75 hover:text-[#1c171a]"
                  }`}
                >
                  {isHighlighted && (
                    <motion.span
                      layoutId="glass-pill-sliding-indicator"
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 420, damping: 32, mass: 0.8 }
                      }
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full bg-white shadow-[0_2px_10px_-2px_rgba(28,23,26,0.12),0_0_0_1px_rgba(230,92,112,0.2)]"
                    >
                      <span className="absolute inset-x-4 -bottom-px h-[2px] rounded-full bg-gradient-to-r from-transparent via-brand to-transparent opacity-80" />
                    </motion.span>
                  )}
                  <span className="relative z-10">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right: Secondary link + Pill CTA + Mobile menu button */}
          <div className="flex shrink-0 items-center gap-2">
            <AccountActions />

            <Link
              href="/mau-thiep"
              aria-label="Chọn mẫu thiệp"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-brand-contrast px-5 text-[14.5px] font-semibold whitespace-nowrap text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_8px_18px_-8px_rgba(230,92,112,0.65)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-contrast-hover hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_12px_22px_-8px_rgba(230,92,112,0.72)] active:translate-y-0 active:scale-[0.97] max-[430px]:size-11 max-[430px]:justify-center max-[430px]:px-0 sm:px-6"
            >
              <span className="max-[430px]:sr-only">Chọn mẫu</span>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M5 12h14m-6-6 6 6-6 6"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? "Đóng menu" : "Mở menu"}
              aria-expanded={mobileOpen}
              aria-controls="mobile-glass-drawer"
              className="flex size-11 items-center justify-center rounded-full text-[#1c171a] transition-colors hover:bg-black/[0.05] xl:hidden"
            >
              {mobileOpen ? (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M6 6l12 12M18 6 6 18"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              ) : (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M4 7h16M4 12h16M4 17h16"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Floating Glass Mobile Drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.nav
              id="mobile-glass-drawer"
              aria-label="Điều hướng trên điện thoại"
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="mt-2 rounded-3xl border border-white/80 bg-white/85 p-2 shadow-[0_20px_44px_-16px_rgba(28,23,26,0.22)] ring-1 ring-[#1c171a]/[0.07] backdrop-blur-2xl xl:hidden"
            >
              <ul className="flex flex-col gap-1">
                {navigation.map((item) => {
                  const isCurrent = currentHref === item.href;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => {
                          setActiveHash(item.href.startsWith("/#") ? item.href : "");
                          setMobileOpen(false);
                        }}
                        className={`flex min-h-11 items-center justify-between rounded-2xl px-4 text-sm font-medium transition-colors ${
                          isCurrent
                            ? "bg-[#fff1f2] font-semibold text-brand"
                            : "text-[#1c171a] hover:bg-black/[0.04]"
                        }`}
                      >
                        <span>{item.label}</span>
                        {isCurrent && (
                          <span className="size-1.5 rounded-full bg-brand" aria-hidden="true" />
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <AccountActions mobile onNavigate={() => setMobileOpen(false)} />
            </motion.nav>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
