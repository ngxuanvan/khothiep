"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { InvitationRenderer } from "@/components/invitation/invitation-renderer";
import {
  applyPrimaryEventDate,
  createDraft,
  DRAFT_SCHEMA_VERSION,
  DRAFT_STORAGE_KEY,
  DraftStorageIntegrityError,
  loadDrafts,
  parseDraftEnvelope,
  toPersistableInvitationData,
  upsertDraft,
  validateInvitationData,
  type InvitationDraft,
} from "@/lib/invitation-drafts";
import type {
  InvitationData,
  InvitationEvent,
  InvitationFamily,
  WeddingTemplate,
} from "@/lib/templates";

const steps = [
  { short: "Cặp đôi", title: "Cặp đôi & nghi lễ", description: "Thông tin xuất hiện ở phần mở đầu thiệp." },
  { short: "Gia đình", title: "Hai bên gia đình", description: "Có thể để trống các mục chưa muốn công khai." },
  { short: "Sự kiện", title: "Ngày cưới & sự kiện", description: "Thêm các nghi lễ, tiệc cưới và địa điểm tương ứng." },
  { short: "Lời mời", title: "Nội dung lời mời", description: "Viết lời mời và bổ sung ngày âm lịch nếu cần." },
  { short: "Album", title: "Album & tính năng", description: "Chọn ảnh có sẵn và xem các tính năng minh họa." },
  { short: "Kiểm tra", title: "Kiểm tra & lưu nháp", description: "Rà soát thông tin trước khi hoàn tất bản nháp." },
] as const;

const ceremonyOptions = ["Lễ Vu Quy", "Lễ Tân Hôn", "Lễ Thành Hôn", "Tiệc Cưới", "Lễ Vu Quy & Tiệc Cưới", "Lễ Vu Quy & Thành Hôn"];

const galleryOptions = [
  { src: "/images/cuoi-hien-dai.webp", label: "Ảnh cưới phong cách hiện đại", alt: "Cặp đôi trong không gian kiến trúc hiện đại" },
  { src: "/images/co-dau-ao-dai.webp", label: "Cô dâu áo dài trắng", alt: "Cô dâu Việt Nam trong áo dài trắng thanh lịch" },
  { src: "/images/cuoi-nha-co.webp", label: "Ảnh cưới tại nhà cổ", alt: "Cặp đôi Việt Nam trong trang phục cưới trước ngôi nhà gỗ" },
  { src: "/images/thiep-giay.webp", label: "Bộ thiệp cưới giấy", alt: "Bộ thiệp cưới giấy màu kem trên bàn gỗ" },
] as const;

type SaveStatus = "loading" | "editing" | "saving" | "saved" | "error" | "restored";
type ServerSyncStatus = "idle" | "syncing" | "synced" | "error" | "conflict";

interface ServerProjectReference {
  id: string;
  clientDraftId: string | null;
  revision: number;
  createdAt: string;
  updatedAt: string;
}

interface ServerConflictProject {
  revision: number;
  content: InvitationData;
  updatedAt: string;
}

interface InvitationEditorProps {
  template: WeddingTemplate;
  initialData: InvitationData;
  serverProject?: ServerProjectReference;
}

interface FieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
  type?: "text" | "date" | "time";
  placeholder?: string;
  required?: boolean;
  error?: string;
}

function TextField({
  id,
  label,
  value,
  onChange,
  maxLength,
  type = "text",
  placeholder,
  required,
  error,
}: FieldProps) {
  return (
    <label htmlFor={id} className="block">
      <span className="flex items-center justify-between gap-3 text-sm font-semibold text-[#2a2427]">
        <span>
          {label}
          {required && <span className="ml-1 text-brand" aria-hidden="true">*</span>}
        </span>
        {type === "text" && <span className="text-xs font-normal text-[#8a8185]">{value.length}/{maxLength}</span>}
      </span>
      <input
        id={id}
        type={type}
        value={value}
        maxLength={maxLength}
        required={required}
        placeholder={placeholder}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onChange(event.target.value)}
        className={`mt-2 min-h-12 w-full rounded-2xl border bg-white px-4 text-base text-[#1c171a] outline-none transition-[border-color,box-shadow] placeholder:text-[#aaa1a5] focus:border-brand focus:ring-4 focus:ring-brand/10 ${
          error ? "border-red-500" : "border-black/10"
        }`}
      />
      {error && <span id={`${id}-error`} className="mt-1.5 block text-sm text-red-700">{error}</span>}
    </label>
  );
}

function TextAreaField({
  id,
  label,
  value,
  onChange,
  maxLength,
  placeholder,
  error,
}: Omit<FieldProps, "type" | "required">) {
  return (
    <label htmlFor={id} className="block">
      <span className="flex items-center justify-between gap-3 text-sm font-semibold text-[#2a2427]">
        <span>{label}</span>
        <span className="text-xs font-normal text-[#8a8185]">{value.length}/{maxLength}</span>
      </span>
      <textarea
        id={id}
        value={value}
        maxLength={maxLength}
        rows={5}
        placeholder={placeholder}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onChange(event.target.value)}
        className={`mt-2 w-full resize-y rounded-2xl border bg-white px-4 py-3 text-base leading-relaxed text-[#1c171a] outline-none transition-[border-color,box-shadow] placeholder:text-[#aaa1a5] focus:border-brand focus:ring-4 focus:ring-brand/10 ${
          error ? "border-red-500" : "border-black/10"
        }`}
      />
      {error && <span id={`${id}-error`} className="mt-1.5 block text-sm text-red-700">{error}</span>}
    </label>
  );
}

function EditorSection({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section aria-labelledby="editor-step-title">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand">Nội dung thiệp</p>
      <h1 id="editor-step-title" className="mt-2 font-heading text-3xl leading-tight text-[#1c171a]">{title}</h1>
      <p className="mt-2 text-sm leading-relaxed text-[#6c6367]">{description}</p>
      <div className="mt-7 space-y-5">{children}</div>
    </section>
  );
}

function StatusBadge({ status }: { status: SaveStatus }) {
  const copy: Record<SaveStatus, string> = {
    loading: "Đang mở bản nháp…",
    editing: "Có thay đổi chưa lưu",
    saving: "Đang lưu trên máy…",
    saved: "Đã lưu trên máy",
    error: "Chưa thể lưu",
    restored: "Đã khôi phục bản nháp",
  };
  const tone = status === "error" ? "text-red-700 bg-red-50" : status === "saved" || status === "restored" ? "text-emerald-700 bg-emerald-50" : "text-[#6c6367] bg-[#f5f1f2]";

  return <span role="status" className={`inline-flex min-h-8 items-center rounded-full px-3 text-xs font-semibold ${tone}`}>{copy[status]}</span>;
}

function ServerStatusBadge({ status }: { status: ServerSyncStatus }) {
  const copy: Record<ServerSyncStatus, string> = {
    idle: "Tài khoản: chờ đồng bộ",
    syncing: "Tài khoản: đang lưu…",
    synced: "Tài khoản: đã đồng bộ",
    error: "Tài khoản: chưa thể lưu",
    conflict: "Tài khoản: có xung đột",
  };
  const tone = status === "error" || status === "conflict"
    ? "bg-red-50 text-red-700"
    : status === "synced"
      ? "bg-emerald-50 text-emerald-700"
      : "bg-[#f5f1f2] text-[#6c6367]";
  return <span role="status" className={`inline-flex min-h-8 items-center rounded-full px-3 text-xs font-semibold ${tone}`}>{copy[status]}</span>;
}

function storageErrorMessage(error: unknown) {
  if (error instanceof DraftStorageIntegrityError) {
    return "KhoThiệp phát hiện dữ liệu nháp không hợp lệ và đã giữ nguyên dữ liệu đó. Hãy sao lưu hoặc xử lý dữ liệu cũ trước khi lưu tiếp.";
  }
  return "Trình duyệt không thể lưu bản nháp. Bộ nhớ có thể đã đầy hoặc đang bị chặn.";
}

export function InvitationEditor({ template, initialData, serverProject }: InvitationEditorProps) {
  const [data, setData] = useState(initialData);
  const [activeStep, setActiveStep] = useState(0);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [status, setStatus] = useState<SaveStatus>("loading");
  const [notice, setNotice] = useState("");
  const [draftId, setDraftId] = useState("");
  const [createdAt, setCreatedAt] = useState("");
  const [conflictDraft, setConflictDraft] = useState<InvitationDraft | null>(null);
  const [serverSyncStatus, setServerSyncStatus] = useState<ServerSyncStatus>(serverProject ? "synced" : "idle");
  const [serverConflict, setServerConflict] = useState<ServerConflictProject | null>(null);
  const initialized = useRef(false);
  const lastSaved = useRef("");
  const lastSavedAt = useRef("");
  const currentData = useRef(data);
  const previewReturnFocus = useRef<HTMLButtonElement | null>(null);
  const serverRevision = useRef(serverProject?.revision ?? 0);
  const serverConflictRef = useRef<ServerConflictProject | null>(null);
  const serverSyncQueue = useRef<Promise<void>>(Promise.resolve());

  useLayoutEffect(() => {
    currentData.current = data;
  }, [data]);

  const issues = useMemo(() => validateInvitationData(data, activeStep === steps.length - 1), [activeStep, data]);
  const issueByPath = useMemo(() => Object.fromEntries(issues.map((issue) => [issue.path, issue.message])), [issues]);

  useEffect(() => {
    if (initialized.current) return;
    const timer = window.setTimeout(() => {
      if (initialized.current) return;
      initialized.current = true;

      const result = loadDrafts(window.localStorage);
      if (serverProject) {
        const serverDraftId = serverProject.clientDraftId ?? `server-${serverProject.id}`;
        const localMirror = result.drafts.find(
          (draft) => draft.id === serverDraftId && draft.templateSlug === template.slug,
        );
        setDraftId(serverDraftId);
        setCreatedAt(localMirror?.createdAt ?? serverProject.createdAt);
        lastSaved.current = JSON.stringify(initialData);
        lastSavedAt.current = serverProject.updatedAt;

        if (
          localMirror &&
          localMirror.updatedAt > serverProject.updatedAt &&
          JSON.stringify(localMirror.data) !== JSON.stringify(toPersistableInvitationData(initialData))
        ) {
          setConflictDraft({
            ...localMirror,
            data: { ...localMirror.data, wishes: initialData.wishes, bank: initialData.bank },
          });
          setStatus("editing");
          setNotice("Bản nháp trên trình duyệt mới hơn bản trong tài khoản. Hãy chọn phiên bản muốn giữ.");
        } else {
          try {
            const saved = upsertDraft(window.localStorage, {
              id: serverDraftId,
              templateSlug: template.slug,
              data: initialData,
              createdAt: localMirror?.createdAt ?? serverProject.createdAt,
              updatedAt: serverProject.updatedAt,
              schemaVersion: DRAFT_SCHEMA_VERSION,
            });
            lastSavedAt.current = saved.updatedAt;
            setStatus("restored");
          } catch (error) {
            setStatus("error");
            setNotice(storageErrorMessage(error));
          }
        }
        if (result.corrupted) {
          setNotice("Một phần dữ liệu nháp cũ không hợp lệ đã được bỏ qua. Dữ liệu gốc vẫn được giữ nguyên.");
        }
        return;
      }

      const requestedId = new URLSearchParams(window.location.search).get("draft");
      const restored = requestedId
        ? result.drafts.find((draft) => draft.id === requestedId && draft.templateSlug === template.slug)
        : undefined;
      let initializationError = false;

      if (restored) {
        const restoredData = {
          ...restored.data,
          wishes: initialData.wishes,
          bank: initialData.bank,
        };
        setData(restoredData);
        setDraftId(restored.id);
        setCreatedAt(restored.createdAt);
        lastSaved.current = JSON.stringify(restoredData);
        lastSavedAt.current = restored.updatedAt;
        setStatus("restored");
      } else {
        const fresh = createDraft(template.slug, initialData);
        try {
          const saved = upsertDraft(window.localStorage, fresh);
          lastSaved.current = JSON.stringify(initialData);
          lastSavedAt.current = saved.updatedAt;
          setStatus("saved");
        } catch (error) {
          initializationError = true;
          lastSaved.current = "";
          setStatus("error");
          setNotice(storageErrorMessage(error));
        }
        setDraftId(fresh.id);
        setCreatedAt(fresh.createdAt);
        const url = new URL(window.location.href);
        url.searchParams.set("draft", fresh.id);
        window.history.replaceState(null, "", url);
      }

      if (result.corrupted && !initializationError) {
        setNotice("Một phần dữ liệu nháp cũ không hợp lệ đã được bỏ qua. Bản hiện tại vẫn an toàn.");
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, [initialData, serverProject, template.slug]);

  const enqueueServerSync = useCallback((nextData: InvitationData, forcedRevision?: number) => {
    if (!serverProject) return;
    setServerSyncStatus("syncing");
    serverSyncQueue.current = serverSyncQueue.current.then(async () => {
      if (serverConflictRef.current && forcedRevision === undefined) {
        setServerSyncStatus("conflict");
        return;
      }
      const baseRevision = forcedRevision ?? serverRevision.current;
      try {
        const response = await fetch(`/api/projects/${serverProject.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            baseRevision,
            content: toPersistableInvitationData(nextData),
          }),
        });
        const payload = await response.json();
        if (response.status === 409 && payload.project) {
          const conflict: ServerConflictProject = {
            revision: payload.project.revision,
            content: payload.project.content,
            updatedAt: payload.project.updatedAt,
          };
          serverConflictRef.current = conflict;
          setServerConflict(conflict);
          setServerSyncStatus("conflict");
          return;
        }
        if (!response.ok) throw new Error(payload.error || "Không thể đồng bộ thiệp vào tài khoản.");
        serverRevision.current = payload.project.revision;
        setServerSyncStatus("synced");
      } catch (error) {
        setServerSyncStatus("error");
        setNotice(error instanceof Error ? error.message : "Không thể đồng bộ thiệp vào tài khoản.");
      }
    });
  }, [serverProject]);

  const persist = useCallback((
    nextData: InvitationData,
    source: "auto" | "manual" | "conflict",
  ) => {
    if (!draftId || !createdAt) return false;
    if (conflictDraft && source !== "conflict") {
      setStatus("editing");
      setNotice("Hãy chọn phiên bản cần giữ trước khi tiếp tục lưu bản nháp.");
      return false;
    }
    const invalid = validateInvitationData(nextData, false);
    if (invalid.length > 0) {
      setStatus("error");
      setNotice("Vui lòng bỏ ký tự < > hoặc nội dung giống mã HTML trước khi lưu.");
      return false;
    }

    try {
      setStatus("saving");
      const draft: InvitationDraft = {
        id: draftId,
        templateSlug: template.slug,
        data: nextData,
        createdAt,
        updatedAt: new Date().toISOString(),
        schemaVersion: DRAFT_SCHEMA_VERSION,
      };
      const saved = upsertDraft(window.localStorage, draft);
      lastSaved.current = JSON.stringify(nextData);
      lastSavedAt.current = saved.updatedAt;
      setStatus("saved");
      enqueueServerSync(nextData);
      if (source === "manual") setNotice("Bản nháp đã được lưu trong trình duyệt trên thiết bị này.");
      return true;
    } catch (error) {
      setStatus("error");
      setNotice(storageErrorMessage(error));
      return false;
    }
  }, [conflictDraft, createdAt, draftId, enqueueServerSync, template.slug]);

  useEffect(() => {
    if (!draftId || !createdAt || conflictDraft) return;
    const serialized = JSON.stringify(data);
    if (serialized === lastSaved.current) return;
    setStatus("editing");
    const timer = window.setTimeout(() => persist(data, "auto"), 900);
    return () => window.clearTimeout(timer);
  }, [conflictDraft, createdAt, data, draftId, persist]);

  useEffect(() => {
    if (!draftId || !createdAt) return;

    const flushPendingDraft = () => {
      if (JSON.stringify(currentData.current) !== lastSaved.current) {
        persist(currentData.current, "auto");
      }
    };
    const flushWhenHidden = () => {
      if (document.visibilityState === "hidden") flushPendingDraft();
    };

    window.addEventListener("pagehide", flushPendingDraft);
    document.addEventListener("visibilitychange", flushWhenHidden);
    return () => {
      window.removeEventListener("pagehide", flushPendingDraft);
      document.removeEventListener("visibilitychange", flushWhenHidden);
    };
  }, [createdAt, draftId, persist]);

  useEffect(() => {
    if (!draftId) return;

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== DRAFT_STORAGE_KEY || !event.newValue) return;
      const incoming = parseDraftEnvelope(event.newValue).drafts.find(
        (draft) => draft.id === draftId && draft.templateSlug === template.slug,
      );
      if (!incoming || incoming.updatedAt <= lastSavedAt.current) return;

      const incomingData = {
        ...incoming.data,
        wishes: initialData.wishes,
        bank: initialData.bank,
      };
      const hasLocalChanges = JSON.stringify(currentData.current) !== lastSaved.current;

      if (hasLocalChanges) {
        setConflictDraft({ ...incoming, data: incomingData });
        setStatus("editing");
        return;
      }

      setData(incomingData);
      lastSaved.current = JSON.stringify(incomingData);
      lastSavedAt.current = incoming.updatedAt;
      setStatus("restored");
      setNotice("Bản nháp đã được đồng bộ từ một tab khác.");
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [draftId, initialData.bank, initialData.wishes, template.slug]);

  useEffect(() => {
    if (!previewOpen) return;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPreviewOpen(false);
    };
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", closeOnEscape);
      window.requestAnimationFrame(() => previewReturnFocus.current?.focus());
    };
  }, [previewOpen]);

  const openPreview = (event: MouseEvent<HTMLButtonElement>) => {
    previewReturnFocus.current = event.currentTarget;
    setPreviewOpen(true);
  };

  const acceptIncomingDraft = () => {
    if (!conflictDraft) return;
    setData(conflictDraft.data);
    lastSaved.current = JSON.stringify(conflictDraft.data);
    lastSavedAt.current = conflictDraft.updatedAt;
    enqueueServerSync(conflictDraft.data);
    setConflictDraft(null);
    setStatus("restored");
    setNotice("Đã nạp phiên bản mới hơn từ tab khác.");
  };

  const keepCurrentDraft = () => {
    if (!conflictDraft) return;
    setConflictDraft(null);
    if (persist(currentData.current, "conflict")) {
      setNotice("Đã giữ và lưu nội dung của tab hiện tại.");
    }
  };

  const useServerConflictVersion = () => {
    if (!serverConflict || !draftId || !createdAt) return;
    const serverData = {
      ...serverConflict.content,
      wishes: initialData.wishes,
      bank: initialData.bank,
    };
    setData(serverData);
    try {
      const saved = upsertDraft(window.localStorage, {
        id: draftId,
        templateSlug: template.slug,
        data: serverData,
        createdAt,
        updatedAt: serverConflict.updatedAt,
        schemaVersion: DRAFT_SCHEMA_VERSION,
      });
      lastSaved.current = JSON.stringify(serverData);
      lastSavedAt.current = saved.updatedAt;
      serverRevision.current = serverConflict.revision;
      serverConflictRef.current = null;
      setServerConflict(null);
      setServerSyncStatus("synced");
      setStatus("restored");
      setNotice("Đã dùng phiên bản đang lưu trong tài khoản.");
    } catch (error) {
      setStatus("error");
      setNotice(storageErrorMessage(error));
    }
  };

  const keepLocalServerVersion = () => {
    if (!serverConflict) return;
    const baseRevision = serverConflict.revision;
    serverRevision.current = baseRevision;
    serverConflictRef.current = null;
    setServerConflict(null);
    enqueueServerSync(currentData.current, baseRevision);
    setNotice("Đang ghi phiên bản bạn đang chỉnh lên tài khoản.");
  };

  const update = <K extends keyof InvitationData,>(key: K, value: InvitationData[K]) => {
    setData((current) => ({ ...current, [key]: value }));
  };

  const updateFamily = (key: "brideFamily" | "groomFamily", field: keyof InvitationFamily, value: string) => {
    setData((current) => ({ ...current, [key]: { ...current[key], [field]: value } }));
  };

  const updateEvent = (index: number, field: keyof InvitationEvent, value: string) => {
    setData((current) => {
      const events = current.events.map((event, eventIndex) => eventIndex === index ? { ...event, [field]: value } : event);
      return applyPrimaryEventDate(current, events);
    });
  };

  const addEvent = () => {
    setData((current) => {
      const reference = current.events.at(-1);
      const events = [...current.events, { name: "Tiệc Cưới", date: reference?.date ?? "", time: "18:00", venue: "", address: "" }];
      return applyPrimaryEventDate(current, events);
    });
  };

  const removeEvent = (index: number) => {
    setData((current) => applyPrimaryEventDate(current, current.events.filter((_, eventIndex) => eventIndex !== index)));
  };

  const renderStep = () => {
    if (activeStep === 0) {
      return (
        <EditorSection title={steps[0].title} description={steps[0].description}>
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField id="groom" label="Tên chú rể" value={data.groom} onChange={(value) => update("groom", value)} maxLength={100} required error={issueByPath.groom} />
            <TextField id="bride" label="Tên cô dâu" value={data.bride} onChange={(value) => update("bride", value)} maxLength={100} required error={issueByPath.bride} />
          </div>
          <label htmlFor="ceremony" className="block text-sm font-semibold text-[#2a2427]">
            Nghi lễ chính <span className="text-brand" aria-hidden="true">*</span>
            <select id="ceremony" value={data.ceremony} onChange={(event) => update("ceremony", event.target.value)} className="mt-2 min-h-12 w-full rounded-2xl border border-black/10 bg-white px-4 text-base outline-none focus:border-brand focus:ring-4 focus:ring-brand/10">
              {ceremonyOptions.map((option) => <option key={option}>{option}</option>)}
            </select>
          </label>
          <div className="rounded-2xl bg-[#fff1f2] p-4 text-sm leading-relaxed text-[#6c3b43]">Mẹo: tên và nghi lễ được cập nhật ngay ở phần mở đầu của bản xem trước.</div>
        </EditorSection>
      );
    }

    if (activeStep === 1) {
      const familyBlock = (key: "groomFamily" | "brideFamily", title: string) => (
        <fieldset className="rounded-3xl border border-black/[0.08] bg-white p-5">
          <legend className="px-2 font-heading text-lg text-[#1c171a]">{title}</legend>
          <div className="mt-2 space-y-4">
            <TextField id={`${key}-father`} label="Tên cha" value={data[key].father} onChange={(value) => updateFamily(key, "father", value)} maxLength={120} placeholder="Ví dụ: Ông Nguyễn Văn An" />
            <TextField id={`${key}-mother`} label="Tên mẹ" value={data[key].mother} onChange={(value) => updateFamily(key, "mother", value)} maxLength={120} placeholder="Ví dụ: Bà Trần Thu Hà" />
            <TextField id={`${key}-location`} label="Tỉnh / thành phố" value={data[key].location} onChange={(value) => updateFamily(key, "location", value)} maxLength={160} placeholder="Ví dụ: Thành phố Hồ Chí Minh" />
          </div>
        </fieldset>
      );
      return <EditorSection title={steps[1].title} description={steps[1].description}>{familyBlock("groomFamily", "Nhà trai")}{familyBlock("brideFamily", "Nhà gái")}</EditorSection>;
    }

    if (activeStep === 2) {
      return (
        <EditorSection title={steps[2].title} description={steps[2].description}>
          {data.events.map((event, index) => (
            <fieldset key={index} className="rounded-3xl border border-black/[0.08] bg-white p-5">
              <legend className="px-2 font-heading text-lg text-[#1c171a]">Sự kiện {index + 1}</legend>
              <div className="mt-2 space-y-4">
                <TextField id={`event-${index}-name`} label="Tên sự kiện" value={event.name} onChange={(value) => updateEvent(index, "name", value)} maxLength={100} required error={issueByPath[`events.${index}.name`]} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField id={`event-${index}-date`} label="Ngày tổ chức" value={event.date} onChange={(value) => updateEvent(index, "date", value)} maxLength={10} type="date" required error={issueByPath[`events.${index}.date`]} />
                  <TextField id={`event-${index}-time`} label="Giờ bắt đầu" value={event.time} onChange={(value) => updateEvent(index, "time", value)} maxLength={5} type="time" required error={issueByPath[`events.${index}.time`]} />
                </div>
                <TextField id={`event-${index}-venue`} label="Tên địa điểm" value={event.venue} onChange={(value) => updateEvent(index, "venue", value)} maxLength={160} placeholder="Ví dụ: Trung tâm tiệc cưới…" />
                <TextField id={`event-${index}-address`} label="Địa chỉ" value={event.address} onChange={(value) => updateEvent(index, "address", value)} maxLength={220} placeholder="Số nhà, đường, quận/huyện, tỉnh/thành" />
                <button type="button" onClick={() => removeEvent(index)} className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold text-red-700 transition-colors hover:bg-red-50">Xóa sự kiện này</button>
              </div>
            </fieldset>
          ))}
          {issueByPath.events && <p className="text-sm text-red-700" role="alert">{issueByPath.events}</p>}
          <button type="button" onClick={addEvent} disabled={data.events.length >= 12} className="inline-flex min-h-12 w-full items-center justify-center rounded-full border border-dashed border-brand/50 bg-[#fff8f8] px-5 text-sm font-semibold text-brand transition-colors hover:bg-[#fff1f2] disabled:cursor-not-allowed disabled:opacity-50">+ Thêm sự kiện</button>
        </EditorSection>
      );
    }

    if (activeStep === 3) {
      return (
        <EditorSection title={steps[3].title} description={steps[3].description}>
          <TextAreaField id="invitation-message" label="Lời mời" value={data.invitationMessage} onChange={(value) => update("invitationMessage", value)} maxLength={600} placeholder="Viết lời mời dành cho khách của bạn…" error={issueByPath.invitationMessage} />
          <TextField id="lunar-date" label="Ngày âm lịch" value={data.lunarDate} onChange={(value) => update("lunarDate", value)} maxLength={120} placeholder="Ví dụ: 09 tháng Giêng năm Đinh Mùi" error={issueByPath.lunarDate} />
          <p className="rounded-2xl bg-[#f6f3f4] p-4 text-sm leading-relaxed text-[#6c6367]">Ngày dương lịch trên thiệp được đồng bộ từ sự kiện cuối cùng. KhoThiệp chưa tự chuyển đổi âm lịch trong Sprint này.</p>
        </EditorSection>
      );
    }

    if (activeStep === 4) {
      return (
        <EditorSection title={steps[4].title} description={steps[4].description}>
          {data.gallery.map((image, index) => (
            <fieldset key={index} className="rounded-3xl border border-black/[0.08] bg-white p-5">
              <legend className="px-2 font-heading text-lg text-[#1c171a]">Ảnh {index + 1}</legend>
              <label htmlFor={`gallery-${index}`} className="mt-2 block text-sm font-semibold text-[#2a2427]">Chọn ảnh có sẵn
                <select id={`gallery-${index}`} value={image.src} onChange={(event) => {
                  const selected = galleryOptions.find((option) => option.src === event.target.value) ?? galleryOptions[0];
                  update("gallery", data.gallery.map((item, itemIndex) => itemIndex === index ? { ...item, src: selected.src, alt: selected.alt } : item));
                }} className="mt-2 min-h-12 w-full rounded-2xl border border-black/10 bg-white px-4 text-base outline-none focus:border-brand focus:ring-4 focus:ring-brand/10">
                  {galleryOptions.map((option) => <option key={option.src} value={option.src}>{option.label}</option>)}
                </select>
              </label>
              <div className="mt-4"><TextField id={`gallery-${index}-caption`} label="Chú thích ảnh" value={image.caption ?? ""} onChange={(value) => update("gallery", data.gallery.map((item, itemIndex) => itemIndex === index ? { ...item, caption: value } : item))} maxLength={180} placeholder="Một kỷ niệm ngắn…" error={issueByPath[`gallery.${index}.caption`]} /></div>
            </fieldset>
          ))}
          <div className="grid gap-3 sm:grid-cols-3">
            {["RSVP", "Sổ lời chúc", template.availableSections.includes("gift") ? "QR minh họa" : "Bản đồ"].map((feature) => <div key={feature} className="rounded-2xl bg-[#f6f3f4] p-4"><strong className="text-sm text-[#1c171a]">{feature}</strong><p className="mt-1 text-xs leading-relaxed text-[#746b6f]">Chỉ mô phỏng giao diện, chưa lưu hay gửi dữ liệu thật.</p></div>)}
          </div>
        </EditorSection>
      );
    }

    return (
      <EditorSection title={steps[5].title} description={steps[5].description}>
        <div className={`rounded-3xl p-5 ${issues.length === 0 ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-950"}`}>
          <strong className="font-heading text-lg">{issues.length === 0 ? "Bản nháp đã đủ thông tin chính" : `Còn ${issues.length} mục cần kiểm tra`}</strong>
          <p className="mt-2 text-sm leading-relaxed">{issues.length === 0 ? "Bạn có thể lưu lại và tiếp tục khi KhoThiệp bổ sung xuất bản ở giai đoạn sau." : "Bản nháp vẫn có thể lưu. Hãy hoàn thiện các mục dưới đây trước khi xuất bản trong tương lai."}</p>
          {issues.length > 0 && <ul className="mt-4 space-y-2 text-sm">{issues.map((issue) => <li key={`${issue.path}-${issue.message}`}>• {issue.message}</li>)}</ul>}
        </div>
        <dl className="grid gap-3 rounded-3xl border border-black/[0.08] bg-white p-5 text-sm sm:grid-cols-2">
          <div><dt className="text-[#7a7276]">Cặp đôi</dt><dd className="mt-1 font-semibold text-[#1c171a]">{data.groom || "Chưa nhập"} &amp; {data.bride || "Chưa nhập"}</dd></div>
          <div><dt className="text-[#7a7276]">Nghi lễ</dt><dd className="mt-1 font-semibold text-[#1c171a]">{data.ceremony}</dd></div>
          <div><dt className="text-[#7a7276]">Số sự kiện</dt><dd className="mt-1 font-semibold text-[#1c171a]">{data.events.length}</dd></div>
          <div><dt className="text-[#7a7276]">Mẫu thiệp</dt><dd className="mt-1 font-semibold text-[#1c171a]">{template.name}</dd></div>
        </dl>
        <div className="rounded-2xl border border-brand/20 bg-[#fff8f8] p-4 text-sm leading-relaxed text-[#6c3b43]">Đây là trải nghiệm chỉnh sửa local cho cả gói {template.tier}. Chưa có thanh toán, cấp quyền thương mại hoặc xuất bản công khai.</div>
      </EditorSection>
    );
  };

  return (
    <main id="noi-dung-chinh" className="bg-[#f7f3f4] pt-28 sm:pt-32">
      <div className="mx-auto max-w-[1600px] px-3 pb-10 sm:px-6 lg:px-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-black/[0.06] bg-white p-4 shadow-[0_16px_44px_-30px_rgba(28,23,26,0.4)] sm:px-5">
          <div className="min-w-0">
            <Link href={`/mau-thiep/${template.slug}`} className="text-xs font-semibold text-brand hover:text-brand-deep">← {template.name}</Link>
            <p className="mt-1 truncate text-sm font-bold text-[#1c171a]">Trình tạo thiệp · Bước {activeStep + 1}/{steps.length}</p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <StatusBadge status={status} />
            {serverProject && <ServerStatusBadge status={serverSyncStatus} />}
            <Link href="/ban-nhap" className="inline-flex min-h-10 items-center rounded-full px-3 text-xs font-semibold text-[#5f585c] hover:bg-[#f5f1f2]">Bản nháp của tôi</Link>
            <button type="button" onClick={() => persist(data, "manual")} className="inline-flex min-h-10 items-center rounded-full bg-[#1c171a] px-4 text-xs font-semibold text-white hover:bg-black">Lưu bản nháp</button>
          </div>
        </div>

        {conflictDraft && (
          <div role="alert" className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            <strong className="font-semibold">Bản nháp vừa được sửa ở một tab khác.</strong>
            <p className="mt-1 leading-relaxed">KhoThiệp đã tạm dừng autosave để tránh ghi đè. Hãy chọn phiên bản bạn muốn tiếp tục.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={acceptIncomingDraft} className="inline-flex min-h-11 items-center rounded-full bg-amber-900 px-4 font-semibold text-white">Nạp phiên bản mới</button>
              <button type="button" onClick={keepCurrentDraft} className="inline-flex min-h-11 items-center rounded-full bg-white px-4 font-semibold text-amber-950 ring-1 ring-amber-300">Giữ nội dung tab này</button>
            </div>
          </div>
        )}

        {serverConflict && (
          <div role="alert" className="mb-4 rounded-2xl border border-red-300 bg-red-50 p-4 text-sm text-red-950">
            <strong className="font-semibold">Thiệp trong tài khoản đã được sửa ở nơi khác.</strong>
            <p className="mt-1 leading-relaxed">KhoThiệp không tự gộp hoặc ghi đè. Hãy chọn một phiên bản để tiếp tục.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={useServerConflictVersion} className="inline-flex min-h-11 items-center rounded-full bg-red-900 px-4 font-semibold text-white">Dùng bản trong tài khoản</button>
              <button type="button" onClick={keepLocalServerVersion} className="inline-flex min-h-11 items-center rounded-full bg-white px-4 font-semibold text-red-950 ring-1 ring-red-300">Giữ bản đang chỉnh</button>
            </div>
          </div>
        )}

        {notice && <div role="status" className="mb-4 flex items-start justify-between gap-4 rounded-2xl border border-brand/20 bg-white px-4 py-3 text-sm text-[#5f585c]"><span>{notice}</span><button type="button" aria-label="Đóng thông báo" onClick={() => setNotice("")} className="shrink-0 font-bold text-[#1c171a]">×</button></div>}

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(440px,0.82fr)_minmax(0,1.18fr)]">
          <div className="overflow-hidden rounded-[30px] border border-black/[0.06] bg-white shadow-[0_20px_60px_-42px_rgba(28,23,26,0.45)]">
            <nav aria-label="Các bước tạo thiệp" className="border-b border-black/[0.06] bg-[#fffafb] px-4 py-4 sm:px-6">
              <ol className="flex gap-2 overflow-x-auto pb-1">
                {steps.map((step, index) => <li key={step.short}><button type="button" onClick={() => setActiveStep(index)} aria-current={activeStep === index ? "step" : undefined} className={`inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition-colors ${activeStep === index ? "bg-brand-contrast text-white" : index < activeStep ? "bg-[#fff1f2] text-brand" : "bg-white text-[#746b6f] ring-1 ring-black/[0.08]"}`}><span aria-hidden="true">{index < activeStep ? "✓" : index + 1}</span>{step.short}</button></li>)}
              </ol>
            </nav>

            <div className="min-h-[560px] p-5 sm:p-7 lg:p-8">{renderStep()}</div>

            <div className="flex items-center justify-between gap-3 border-t border-black/[0.06] bg-[#fffafb] p-4 sm:px-6">
              <button type="button" onClick={() => setActiveStep((step) => Math.max(0, step - 1))} disabled={activeStep === 0} className="inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold text-[#5f585c] hover:bg-white disabled:cursor-not-allowed disabled:opacity-40">← Quay lại</button>
              <button type="button" onClick={() => activeStep === steps.length - 1 ? persist(data, "manual") : setActiveStep((step) => Math.min(steps.length - 1, step + 1))} className="inline-flex min-h-11 items-center rounded-full bg-brand-contrast px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-contrast-hover">{activeStep === steps.length - 1 ? "Lưu bản nháp" : "Tiếp tục →"}</button>
            </div>
          </div>

          <aside className="hidden lg:block" aria-label="Bản xem trước trực tiếp">
            <div className="sticky top-4 overflow-hidden rounded-[30px] border border-black/[0.06] bg-[#dcd6d8] shadow-[0_20px_60px_-42px_rgba(28,23,26,0.5)]">
              <div className="flex items-center justify-between gap-4 bg-white px-5 py-4">
                <div><p className="text-sm font-bold text-[#1c171a]">Xem trước trực tiếp</p><p className="text-xs text-[#7a7276]">Mọi thay đổi hiển thị ngay</p></div>
                <button type="button" onClick={openPreview} className="inline-flex min-h-10 items-center rounded-full bg-[#f5f1f2] px-4 text-xs font-semibold text-[#1c171a] hover:bg-[#ebe4e6]">Toàn màn hình</button>
              </div>
              <div className="flex h-[calc(100vh-190px)] min-h-[680px] justify-center overflow-auto p-5">
                <div className="h-max w-[1180px] shrink-0 overflow-hidden rounded-2xl bg-white ring-1 ring-black/10 [zoom:0.4] xl:[zoom:0.48] min-[1400px]:[zoom:0.58] min-[1700px]:[zoom:0.7]">
                  <InvitationRenderer template={template} invitationData={data} mode="editor" />
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>

      <div className="sticky bottom-3 z-40 mx-auto flex w-[calc(100%-24px)] max-w-md items-center gap-2 rounded-full border border-white/80 bg-white/90 p-2 shadow-[0_18px_45px_-18px_rgba(28,23,26,0.45)] backdrop-blur-xl lg:hidden">
        <button type="button" onClick={openPreview} className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-[#1c171a] px-4 text-sm font-semibold text-white">Xem trước thiệp</button>
        <button type="button" onClick={() => persist(data, "manual")} className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-brand-contrast px-4 text-sm font-semibold text-white">Lưu nháp</button>
      </div>

      {previewOpen && (
        <div className="fixed inset-0 z-[1400] bg-[#dcd6d8]" role="dialog" aria-modal="true" aria-label="Xem trước thiệp toàn màn hình">
          <div className="sticky top-0 z-10 flex min-h-16 items-center justify-between gap-4 bg-white/95 px-4 py-3 backdrop-blur-xl sm:px-6">
            <div><p className="text-sm font-bold text-[#1c171a]">{template.name}</p><p className="text-xs text-[#7a7276]">Bản xem trước từ dữ liệu đang chỉnh sửa</p></div>
            <button type="button" autoFocus onClick={() => setPreviewOpen(false)} className="inline-flex min-h-11 items-center rounded-full bg-[#1c171a] px-5 text-sm font-semibold text-white">Đóng xem trước</button>
          </div>
          <div className="h-[calc(100dvh-64px)] overflow-y-auto py-4 sm:px-4">
            <div className="mx-auto max-w-[1380px] overflow-hidden bg-white sm:rounded-2xl"><InvitationRenderer template={template} invitationData={data} mode="editor" /></div>
          </div>
        </div>
      )}
    </main>
  );
}
