"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

interface Message {
  id: string;
  content: string;
  sender: "USER" | "BOT" | "AGENT";
  createdAt: string;
}

interface Ticket {
  id: string;
  title: string;
  description: string;
  status: string;
  createdAt: string;
  customer?: { name?: string; email?: string };
  messages: Message[];
}

interface NotificationItem {
  id: string;
  ticketId: string;
  title: string;
  preview: string;
  time: string;
  read: boolean;
}

interface TicketMeta {
  customerName: string;
  customerPhone: string;
  petName: string;
  imageUrl?: string;
}

const DOMAIN_FILTERS = [
  { id: "ALL", label: "Tất cả" },
  { id: "JOB", label: "💼 Việc làm" },
  { id: "MEDICAL", label: "🏥 Y tế" },
  { id: "FOOD", label: "🍜 Ẩm thực" },
  { id: "PET", label: "🐾 Thú cưng" },
];

const RESOURCE_QUICK_ATTACHMENTS = [
  {
    label: "💼 Tin Tuyển Dụng Part-time (Facebook)",
    searchUrl: "https://www.facebook.com/search/posts/?q=tuyen%20dung%20part%20time",
    imageUrl:
      "https://image.pollinations.ai/prompt/modern%20part%20time%20job%20hiring%20recruitment%20poster%20cafe%20staff%20flexible%20hours%20clean%20infographic?width=640&height=420&nologo=true&seed=701",
    replyTemplate:
      "Chào bạn, mình vừa lọc được tin tuyển dụng nhân viên Part-time ca linh hoạt (lương 25k-35k/giờ) từ trang tuyển dụng uy tín. Mình gửi kèm ảnh thông tin chi tiết bên dưới nhé!",
  },
  {
    label: "🏥 Bản đồ & Bệnh viện Gần Nhất",
    searchUrl: "https://www.google.com/maps/search/bệnh+viện+gần+đây",
    imageUrl:
      "https://image.pollinations.ai/prompt/modern%20general%20hospital%20building%20emergency%20entrance%20clean%20daylight%20architecture%20photo?width=640&height=420&nologo=true&seed=702",
    replyTemplate:
      "Bệnh viện Đa khoa gần vị trí của bạn nhất hiện đang mở cửa trực cấp cứu & khám ngoài giờ 24/7 (cách khoảng 1.5km). Mình gửi kèm hình ảnh cổng bệnh viện để bạn dễ nhận diện nhé!",
  },
  {
    label: "🍜 Hình ảnh & Địa chỉ Quán ăn Ngon",
    searchUrl: "https://www.google.com/maps/search/quán+ăn+ngon+gần+đây",
    imageUrl:
      "https://image.pollinations.ai/prompt/delicious%20vietnamese%20local%20restaurant%20food%20table%20warm%20cozy%20dining%20photography?width=640&height=420&nologo=true&seed=703",
    replyTemplate:
      "Mình gợi ý cho bạn quán ăn đặc sản được đánh giá 4.8★ ngay khu vực trung tâm, không gian rộng rãi, mở cửa đến 22h30. Mình gửi kèm hình ảnh không gian & món ăn tham khảo nhé!",
  },
  {
    label: "🐾 Bảng giá Dịch vụ Thú cưng",
    searchUrl: "https://www.google.com/search?q=dich+vu+cham+soc+thu+cung",
    imageUrl:
      "https://image.pollinations.ai/prompt/happy%20puppy%20and%20kitten%20in%20clean%20modern%20pet%20care%20grooming%20salon%20photo?width=640&height=420&nologo=true&seed=704",
    replyTemplate:
      "Bên mình đã kiểm tra lịch trống cho bé cưng nhà bạn. Mình gửi kèm hình ảnh không gian phòng chăm sóc & bảng gói dịch vụ để bạn chọn nhé!",
  },
];

function detectDomainBadge(title: string) {
  const lower = title.toLowerCase();
  if (lower.includes("việc làm") || lower.includes("part-time") || lower.includes("tuyển")) {
    return { text: "Việc làm", color: "bg-sky-500/15 text-sky-300 border-sky-400/35" };
  }
  if (lower.includes("y tế") || lower.includes("bệnh viện") || lower.includes("sốt")) {
    return { text: "Y tế", color: "bg-rose-500/15 text-rose-300 border-rose-400/35" };
  }
  if (lower.includes("ẩm thực") || lower.includes("quán") || lower.includes("cafe")) {
    return { text: "Ẩm thực", color: "bg-amber-500/15 text-amber-300 border-amber-400/35" };
  }
  if (
    lower.includes("poodle") ||
    lower.includes("corgi") ||
    lower.includes("thú cưng") ||
    lower.includes("spa") ||
    lower.includes("pet")
  ) {
    return { text: "Thú cưng", color: "bg-orange-500/15 text-orange-300 border-orange-400/35" };
  }
  return { text: "Tư vấn AI", color: "bg-indigo-500/15 text-indigo-300 border-indigo-400/35" };
}

function playNotificationBell() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const playTone = (freq: number, startTime: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, startTime);
      gain.gain.setValueAtTime(0.25, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + duration);
    };
    playTone(880, now, 0.35);
    playTone(659.25, now + 0.18, 0.5);
  } catch {}
}

function renderClickableText(text: string, isAgent: boolean) {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);
  return (
    <p className="whitespace-pre-line break-words leading-relaxed">
      {parts.map((part, idx) =>
        /^https?:\/\//.test(part) ? (
          <a
            key={idx}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-1 underline font-bold break-all transition ${
              isAgent ? "text-amber-200 hover:text-white" : "text-cyan-300 hover:text-cyan-100"
            }`}
          >
            <span>🔗 {part}</span>
            <span className="text-[11px] no-underline">↗</span>
          </a>
        ) : (
          <span key={idx}>{part}</span>
        )
      )}
    </p>
  );
}

function isDirectImageUrl(url: string) {
  return (
    url.startsWith("data:image/") ||
    /\.(jpg|jpeg|png|gif|webp|svg|bmp)(\?.*)?$/i.test(url) ||
    url.includes("image.pollinations.ai") ||
    url.includes("images.unsplash.com")
  );
}

function renderChatContent(content: string, isAgent: boolean) {
  const imgMatch = content.match(/\[IMG:([^\]]+)\]/);
  const audioMatch = content.match(/\[AUDIO:(data:audio\/[^\]]+)\]/);
  const fileMatch = content.match(/\[FILE:([^|\]]+)\|([^|\]]+)\|(data:[^\]]+)\]/);
  const locMatch = content.match(/\[LOC:([0-9.-]+),([0-9.-]+)\]/);

  const cleanText = content
    .replace(/\[IMG:[^\]]+\]/g, "")
    .replace(/\[AUDIO:data:audio\/[^\]]+\]/g, "")
    .replace(/\[FILE:[^\]]+\]/g, "")
    .replace(/\[LOC:[^\]]+\]/g, "")
    .trim();

  const attachmentUrl = imgMatch ? imgMatch[1] : "";
  const isImage = attachmentUrl ? isDirectImageUrl(attachmentUrl) : false;

  return (
    <div className="space-y-2.5">
      {cleanText && renderClickableText(cleanText, isAgent)}

      {fileMatch && (
        <div className="p-3 rounded-2xl bg-slate-950/80 border border-cyan-400/40 flex items-center justify-between gap-3">
          <div className="min-w-0 flex items-center gap-2.5">
            <span className="text-2xl shrink-0">📄</span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">{fileMatch[1]}</p>
              <p className="text-[11px] text-slate-400">{fileMatch[2]}</p>
            </div>
          </div>
          <a
            href={fileMatch[3]}
            download={fileMatch[1]}
            className="shrink-0 px-3 py-1.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-extrabold transition"
          >
            ⬇️ Tải về
          </a>
        </div>
      )}

      {locMatch && (
        <a
          href={`https://www.google.com/maps?q=${locMatch[1]},${locMatch[2]}`}
          target="_blank"
          rel="noopener noreferrer"
          className="block p-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/45 transition"
        >
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-emerald-200">
            <span>📍 Vị trí GPS Khách hàng chia sẻ</span>
            <span>Mở Google Maps ↗</span>
          </div>
          <p className="text-[11px] text-emerald-100/80 font-mono mt-1">
            {Number(locMatch[1]).toFixed(5)}, {Number(locMatch[2]).toFixed(5)}
          </p>
        </a>
      )}

      {audioMatch && (
        <div
          className={`p-2.5 rounded-xl border ${
            isAgent
              ? "bg-slate-950/35 border-indigo-200/35"
              : "bg-slate-950/75 border-cyan-400/35"
          }`}
        >
          <p className="text-[11px] font-semibold mb-1.5 flex items-center gap-1.5 opacity-90">
            <span>🎙️ {isAgent ? "Phản hồi thoại của Chuyên viên" : "Tin nhắn thoại từ Khách hàng"}</span>
          </p>
          <audio
            controls
            preload="metadata"
            src={audioMatch[1]}
            className="h-9 w-56 sm:w-64 max-w-full rounded-lg"
          />
        </div>
      )}

      {attachmentUrl && isImage && (
        <div
          className={`rounded-xl overflow-hidden border ${
            isAgent ? "border-indigo-300/40" : "border-white/15"
          }`}
        >
          <img src={attachmentUrl} alt="Đính kèm" className="w-full max-h-56 object-cover" />
        </div>
      )}

      {attachmentUrl && !isImage && (
        <a
          href={attachmentUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="block p-3 rounded-xl bg-slate-950/60 hover:bg-slate-950/80 border border-cyan-300/40 transition"
        >
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-cyan-200">
            <span>🔗 Liên kết đính kèm</span>
            <span>Mở link ↗</span>
          </div>
          <p className="text-[11px] text-white/90 underline break-all mt-1">{attachmentUrl}</p>
        </a>
      )}
    </div>
  );
}

async function processAgentFileDrop(
  file: File,
  ticketId: string,
  apiUrl: string,
  onDone: () => void
) {
  if (file.size > 4 * 1024 * 1024) {
    alert("Vui lòng chọn tệp dưới 4MB!");
    return;
  }
  const formatSize = (bytes: number) =>
    bytes < 1024 * 1024
      ? `${Math.max(1, Math.round(bytes / 1024))} KB`
      : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

  if (file.type.startsWith("image/")) {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = async () => {
        const maxW = 900;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL("image/jpeg", 0.8);
        await fetch(`${apiUrl}/tickets/${ticketId}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            content: `🖼️ Hình ảnh từ Chuyên viên: ${file.name} [IMG:${compressed}]`,
            sender: "AGENT",
          }),
        });
        onDone();
      };
      img.src = ev.target?.result as string;
    };
    reader.readAsDataURL(file);
    return;
  }

  const reader = new FileReader();
  reader.onload = async (ev) => {
    const dataUrl = ev.target?.result as string;
    if (!dataUrl) return;
    await fetch(`${apiUrl}/tickets/${ticketId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: `📎 Tài liệu từ Chuyên viên [FILE:${file.name}|${formatSize(file.size)}|${dataUrl}]`,
        sender: "AGENT",
      }),
    });
    onDone();
  };
  reader.readAsDataURL(file);
}

function extractCustomerInfo(t: Ticket, meta?: TicketMeta) {
  if (meta?.customerName) return { name: meta.customerName, phone: meta.customerPhone || "" };
  const nameMatch = t.description?.match(/Khách hàng:\s*([^(\n|]+)/);
  const phoneMatch = t.description?.match(/SĐT:\s*([0-9+\s.-]{8,15})/);
  return {
    name: (nameMatch ? nameMatch[1].trim() : "") || t.customer?.name || "Khách hàng",
    phone: phoneMatch ? phoneMatch[1].trim() : "",
  };
}

function extractTicketRating(t: Ticket) {
  const reviewMsg = [...(t.messages || [])]
    .reverse()
    .find((m) => m.content.includes("KHÁCH HÀNG ĐÁNH GIÁ DỊCH VỤ"));
  if (!reviewMsg) return null;
  const starMatch = reviewMsg.content.match(/\((\d)\/5 sao\)/);
  const commentMatch = reviewMsg.content.match(/"([^"]*)"/);
  return {
    stars: starMatch ? Number(starMatch[1]) : 5,
    comment: commentMatch ? commentMatch[1] : "",
  };
}

export default function OmniAgentDesk() {
  const router = useRouter();
  const API_URL = "/api";

  const [staffEmail, setStaffEmail] = useState("");
  const [activeTab, setActiveTab] = useState<"INBOX" | "RESOLVED">("INBOX");
  const [domainFilter, setDomainFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [replyText, setReplyText] = useState("");
  const [attachedImageUrl, setAttachedImageUrl] = useState("");
  const [isAgentDragging, setIsAgentDragging] = useState(false);
  const agentFileInputRef = useRef<HTMLInputElement | null>(null);

  const [isRecordingAgentVoice, setIsRecordingAgentVoice] = useState(false);
  const [agentRecordSec, setAgentRecordSec] = useState(0);
  const agentRecorderRef = useRef<MediaRecorder | null>(null);
  const agentChunksRef = useRef<Blob[]>([]);
  const agentTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const agentSendFlagRef = useRef<boolean>(false);

  const [ticketMetaMap, setTicketMetaMap] = useState<Record<string, TicketMeta>>({});
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showBellDropdown, setShowBellDropdown] = useState(false);
  const [toastAlert, setToastAlert] = useState<NotificationItem | null>(null);
  const knownTicketIdsRef = useRef<Set<string> | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("access_token");
    const is2faVerified = sessionStorage.getItem("staff_2fa_verified");
    if (!token || is2faVerified !== "true") {
      router.push("/staff");
      return;
    }
    setStaffEmail(sessionStorage.getItem("staff_email") || "Chuyên viên Tư vấn");
  }, [router]);

  const triggerNewMailAlert = (ticket: Ticket, customSenderName?: string) => {
    playNotificationBell();
    const newNotif: NotificationItem = {
      id: `${ticket.id}-${Date.now()}`,
      ticketId: ticket.id,
      title: `${customSenderName ? `[${customSenderName}] ` : ""}${ticket.title}`,
      preview: ticket.description,
      time: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
      read: false,
    };
    setNotifications((prev) => [newNotif, ...prev]);
    setToastAlert(newNotif);
    setTimeout(() => {
      setToastAlert((current) => (current?.id === newNotif.id ? null : current));
    }, 5000);
  };

  const fetchTickets = async () => {
    try {
      const res = await fetch(`${API_URL}/tickets`);
      if (res.ok) {
        const data: Ticket[] = await res.json();
        setTickets(data);

        const latestMediaRaw = localStorage.getItem("petcare_ticket_media");
        const latestMedia: Record<string, TicketMeta> = latestMediaRaw
          ? JSON.parse(latestMediaRaw)
          : {};
        setTicketMetaMap(latestMedia);

        if (knownTicketIdsRef.current === null) {
          knownTicketIdsRef.current = new Set(data.map((t) => t.id));
        } else {
          const brandNewTickets = data.filter((t) => !knownTicketIdsRef.current!.has(t.id));
          if (brandNewTickets.length > 0) {
            brandNewTickets.forEach((t) => {
              knownTicketIdsRef.current!.add(t.id);
              triggerNewMailAlert(t, latestMedia[t.id]?.customerName);
            });
          }
        }

        if (selectedTicket) {
          const updated = data.find((t) => t.id === selectedTicket.id);
          if (updated) setSelectedTicket(updated);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchTickets();
    const timer = setInterval(fetchTickets, 3000);
    return () => clearInterval(timer);
  }, [selectedTicket?.id]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [selectedTicket?.id, selectedTicket?.messages?.length]);

  const startAgentVoiceRecord = async () => {
    if (!selectedTicket || isRecordingAgentVoice) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/mp4")
        ? "audio/mp4"
        : "";
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32000 })
        : new MediaRecorder(stream, { audioBitsPerSecond: 32000 });

      agentChunksRef.current = [];
      agentSendFlagRef.current = false;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) agentChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (agentTimerRef.current) clearInterval(agentTimerRef.current);
        setIsRecordingAgentVoice(false);
        const dur = agentRecordSec;
        setAgentRecordSec(0);

        if (!agentSendFlagRef.current || agentChunksRef.current.length === 0 || !selectedTicket)
          return;
        const audioBlob = new Blob(agentChunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        const reader = new FileReader();
        reader.onloadend = async () => {
          const base64Audio = reader.result as string;
          if (!base64Audio) return;
          const res = await fetch(`${API_URL}/tickets/${selectedTicket.id}/messages`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              content: `🎙️ Tư vấn thoại từ Chuyên viên (${Math.max(1, dur)}s) [AUDIO:${base64Audio}]`,
              sender: "AGENT",
            }),
          });
          if (res.ok) await fetchTickets();
        };
        reader.readAsDataURL(audioBlob);
      };

      agentRecorderRef.current = recorder;
      recorder.start();
      setIsRecordingAgentVoice(true);
      setAgentRecordSec(0);
      agentTimerRef.current = setInterval(() => {
        setAgentRecordSec((prev) => prev + 1);
      }, 1000);
    } catch {
      alert("Không thể mở Micro trên máy chuyên viên! Vui lòng cấp quyền Micro.");
    }
  };

  const stopAgentVoiceRecord = (send: boolean) => {
    agentSendFlagRef.current = send;
    if (agentRecorderRef.current && agentRecorderRef.current.state !== "inactive") {
      agentRecorderRef.current.stop();
    }
  };

  const handleAgentReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!replyText.trim() && !attachedImageUrl.trim()) || !selectedTicket) return;

    const finalContent = attachedImageUrl.trim()
      ? `${replyText.trim()} [IMG:${attachedImageUrl.trim()}]`
      : replyText.trim();

    setReplyText("");
    setAttachedImageUrl("");

    const res = await fetch(`${API_URL}/tickets/${selectedTicket.id}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: finalContent, sender: "AGENT" }),
    });

    if (res.ok) {
      await fetchTickets();
    }
  };

  const handleToggleResolve = async () => {
    if (!selectedTicket) return;
    const nextStatus = selectedTicket.status === "RESOLVED" ? "OPEN" : "RESOLVED";
    const res = await fetch(`${API_URL}/tickets/${selectedTicket.id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      await fetchTickets();
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("access_token");
    sessionStorage.clear();
    router.push("/staff");
  };

  const openTickets = tickets.filter((t) => t.status !== "RESOLVED");
  const resolvedTickets = tickets.filter((t) => t.status === "RESOLVED");
  const baseList = activeTab === "RESOLVED" ? resolvedTickets : openTickets;

  const displayedTickets = baseList.filter((t) => {
    const meta = ticketMetaMap[t.id];
    const senderName = extractCustomerInfo(t, meta).name.toLowerCase();
    const titleLower = t.title.toLowerCase();
    const descLower = t.description.toLowerCase();
    const q = searchQuery.trim().toLowerCase();

    const matchesSearch =
      !q || senderName.includes(q) || titleLower.includes(q) || descLower.includes(q);
    if (!matchesSearch) return false;
    if (domainFilter === "ALL") return true;
    if (domainFilter === "JOB")
      return titleLower.includes("việc làm") || titleLower.includes("part-time");
    if (domainFilter === "MEDICAL")
      return titleLower.includes("y tế") || titleLower.includes("bệnh viện");
    if (domainFilter === "FOOD")
      return titleLower.includes("ẩm thực") || titleLower.includes("quán") || titleLower.includes("cafe");
    if (domainFilter === "PET")
      return (
        titleLower.includes("poodle") ||
        titleLower.includes("corgi") ||
        titleLower.includes("thú cưng") ||
        titleLower.includes("spa")
      );
    return true;
  });

  const unreadNotifCount = notifications.filter((n) => !n.read).length;
  const activeMeta = selectedTicket ? ticketMetaMap[selectedTicket.id] : null;
  const botSuggestion = (selectedTicket?.messages || []).find((m) => m.sender === "BOT");
  const activeRating = selectedTicket ? extractTicketRating(selectedTicket) : null;

  return (
    <div className="min-h-screen bg-[#040711] text-slate-100 flex flex-col relative overflow-x-hidden selection:bg-cyan-500/30">
      {/* Nền Cyber-Grid & Aurora Glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage:
              "radial-gradient(rgba(56, 189, 248, 0.3) 1px, transparent 1px), linear-gradient(to right, rgba(99, 102, 241, 0.1) 1px, transparent 1px), linear-gradient(to bottom, rgba(99, 102, 241, 0.1) 1px, transparent 1px)",
            backgroundSize: "28px 28px, 84px 84px, 84px 84px",
          }}
        />
        <div className="absolute -top-36 -left-28 w-[560px] h-[560px] rounded-full bg-indigo-600/20 blur-[140px]" />
        <div className="absolute top-1/3 -right-28 w-[500px] h-[500px] rounded-full bg-cyan-500/15 blur-[140px]" />
        <div className="absolute -bottom-36 left-1/3 w-[520px] h-[520px] rounded-full bg-fuchsia-600/10 blur-[150px]" />
      </div>

      {toastAlert && (
        <div
          onClick={() => {
            const target = tickets.find((t) => t.id === toastAlert.ticketId);
            if (target) setSelectedTicket(target);
            setToastAlert(null);
          }}
          className="fixed bottom-5 right-5 z-50 w-96 bg-slate-900/95 backdrop-blur-2xl text-white rounded-2xl shadow-[0_0_35px_rgba(34,211,238,0.35)] border border-cyan-400/45 p-4 cursor-pointer transition hover:scale-[1.02]"
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
              Khách hàng mới gửi yêu cầu!
            </span>
            <span className="text-[11px] text-slate-400">{toastAlert.time}</span>
          </div>
          <p className="text-sm font-semibold truncate">{toastAlert.title}</p>
          <p className="text-xs text-slate-300 truncate mt-0.5">{toastAlert.preview}</p>
        </div>
      )}

      {/* Top Navigation Bar VIP Pro */}
      <header className="relative z-30 bg-slate-950/80 backdrop-blur-2xl px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.5)]">
        <div className="flex items-center gap-3.5">
          <div className="relative">
            <div className="absolute -inset-0.5 rounded-2xl bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400 opacity-70 blur-sm" />
            <div className="relative w-11 h-11 rounded-2xl bg-slate-950 border border-white/15 text-cyan-300 flex items-center justify-center text-xl">
              🌐
            </div>
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-extrabold text-base sm:text-lg tracking-tight bg-gradient-to-r from-white via-indigo-100 to-cyan-200 bg-clip-text text-transparent">
                OmniCare AI Command Desk
              </h1>
              <span className="px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider rounded-md bg-gradient-to-r from-amber-400/20 to-yellow-500/20 text-amber-300 border border-amber-400/40">
                VIP PRO
              </span>
              <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/35 font-semibold flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Verified Face eKYC
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Chuyên viên trực ca: <strong className="text-cyan-200">{staffEmail}</strong>
            </p>
          </div>
        </div>

        {/* Cụm KPI nhanh giữa thanh điều hướng */}
        <div className="hidden xl:flex items-center gap-3">
          <div className="px-3.5 py-1.5 rounded-xl bg-white/[0.04] border border-white/10 flex items-center gap-2 text-xs">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            <span className="text-slate-400">Đang chờ:</span>
            <strong className="text-amber-300 font-extrabold">{openTickets.length}</strong>
          </div>
          <div className="px-3.5 py-1.5 rounded-xl bg-white/[0.04] border border-white/10 flex items-center gap-2 text-xs">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span className="text-slate-400">Hoàn tất:</span>
            <strong className="text-emerald-300 font-extrabold">{resolvedTickets.length}</strong>
          </div>
          <div className="px-3.5 py-1.5 rounded-xl bg-white/[0.04] border border-white/10 flex items-center gap-2 text-xs">
            <span className="w-2 h-2 rounded-full bg-cyan-400" />
            <span className="text-slate-400">AI Triage:</span>
            <strong className="text-cyan-300 font-extrabold">Online</strong>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={playNotificationBell}
            className="px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 transition cursor-pointer"
          >
            🔊 Test chuông
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowBellDropdown(!showBellDropdown)}
              className="relative p-2.5 rounded-xl bg-white/[0.05] hover:bg-white/10 border border-white/10 text-amber-300 transition cursor-pointer"
            >
              <span className="text-base">🔔</span>
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-500 text-white text-[11px] font-bold flex items-center justify-center shadow-lg">
                  {unreadNotifCount}
                </span>
              )}
            </button>
            {showBellDropdown && (
              <div className="absolute right-0 mt-2 w-80 bg-slate-900/95 backdrop-blur-2xl text-slate-100 rounded-2xl shadow-2xl border border-white/15 overflow-hidden z-40">
                <div className="p-3 bg-white/5 border-b border-white/10 text-xs font-bold flex items-center justify-between">
                  <span>Thông báo yêu cầu mới ({notifications.length})</span>
                  {notifications.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
                      }
                      className="text-[11px] text-cyan-400 hover:underline font-semibold"
                    >
                      Đánh dấu đã đọc
                    </button>
                  )}
                </div>
                <div className="max-h-64 overflow-y-auto divide-y divide-white/10">
                  {notifications.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-6">Chưa có thông báo</p>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        onClick={() => {
                          const target = tickets.find((t) => t.id === n.ticketId);
                          if (target) setSelectedTicket(target);
                          setShowBellDropdown(false);
                        }}
                        className="p-3 cursor-pointer hover:bg-indigo-500/15 transition"
                      >
                        <p className="text-xs font-bold text-white truncate">{n.title}</p>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">{n.preview}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            onClick={handleLogout}
            className="px-3.5 py-2 text-xs font-semibold bg-rose-500/15 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/35 rounded-xl transition cursor-pointer"
          >
            Khóa & Đăng xuất
          </button>
        </div>
      </header>

      {/* Khu vực 3 Cột Bàn làm việc Chuyên viên */}
      <div className="relative z-10 flex-1 max-w-[1520px] w-full mx-auto p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* CỘT 1: ĐIỀU HƯỚNG */}
        <aside className="lg:col-span-2 bg-[#0a1020]/75 backdrop-blur-2xl rounded-3xl border border-white/12 shadow-[0_16px_40px_rgba(0,0,0,0.5)] p-4 flex flex-col justify-between lg:h-[790px]">
          <div className="space-y-2.5">
            <p className="px-3 py-1 text-[10px] font-extrabold text-cyan-300/80 uppercase tracking-widest">
              Điều hành Ca trực
            </p>
            <button
              type="button"
              onClick={() => setActiveTab("INBOX")}
              className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-xs font-bold transition cursor-pointer ${
                activeTab === "INBOX"
                  ? "bg-gradient-to-r from-indigo-600 via-violet-600 to-cyan-600 text-white border border-white/20 shadow-[0_8px_20px_-4px_rgba(99,102,241,0.55)]"
                  : "text-slate-300 hover:bg-white/[0.06]"
              }`}
            >
              <span>📥 Hộp thư đến</span>
              <span className="px-2 py-0.5 rounded-full text-[11px] bg-black/30 border border-white/10">
                {openTickets.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("RESOLVED")}
              className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-xs font-bold transition cursor-pointer ${
                activeTab === "RESOLVED"
                  ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-extrabold shadow-[0_8px_20px_-4px_rgba(16,185,129,0.5)]"
                  : "text-slate-300 hover:bg-white/[0.06]"
              }`}
            >
              <span>✅ Đã giải quyết</span>
              <span className="px-2 py-0.5 rounded-full text-[11px] bg-black/25">
                {resolvedTickets.length}
              </span>
            </button>

            <div className="pt-4 mt-4 border-t border-white/10 space-y-2.5">
              <p className="px-3 text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">
                Cổng Khách hàng
              </p>
              <button
                type="button"
                onClick={() => window.open("/", "_blank")}
                className="w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-xs font-bold bg-gradient-to-r from-cyan-500/15 to-indigo-500/20 text-cyan-200 hover:from-cyan-500/25 hover:to-indigo-500/30 border border-cyan-400/35 transition group cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <span>🌐</span>
                  <span>Mở trang Khách hàng</span>
                </span>
                <span className="text-cyan-300 group-hover:translate-x-0.5 transition">↗</span>
              </button>
            </div>
          </div>

          <div className="mt-4 p-3.5 rounded-2xl bg-gradient-to-b from-indigo-500/10 to-cyan-500/5 border border-cyan-400/25 text-[11px] text-slate-300 leading-relaxed">
            <strong className="text-cyan-300 flex items-center gap-1.5 mb-1 font-bold">
              <span>✨</span> Trợ lý Tra cứu AI
            </strong>
            Kéo thả file, dán ảnh (Ctrl+V), gửi tin nhắn thoại Voice hoặc chèn mẫu tra cứu nhanh ở cột bên phải.
          </div>
        </aside>

        {/* CỘT 2: DANH SÁCH YÊU CẦU */}
        <section className="lg:col-span-4 bg-[#0a1020]/75 backdrop-blur-2xl rounded-3xl border border-white/12 shadow-[0_16px_40px_rgba(0,0,0,0.5)] overflow-hidden flex flex-col lg:h-[790px]">
          <div className="p-4 border-b border-white/10 bg-white/[0.02] space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-sm text-white flex items-center gap-2">
                <span>📋</span>
                <span>
                  {activeTab === "INBOX"
                    ? `Yêu cầu chờ giải đáp (${displayedTickets.length})`
                    : `Hồ sơ đã hoàn tất (${displayedTickets.length})`}
                </span>
              </h2>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[11px] text-emerald-300 font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                Live
              </span>
            </div>

            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="🔍 Tìm tên khách hàng, tiêu đề hoặc nội dung..."
                className="w-full bg-slate-950/80 border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 transition"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {DOMAIN_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setDomainFilter(f.id)}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                    domainFilter === f.id
                      ? "bg-gradient-to-r from-indigo-500 to-cyan-500 text-white border-white/20 shadow-md"
                      : "bg-white/[0.04] text-slate-300 border-white/10 hover:bg-white/10"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-white/[0.07] overflow-y-auto flex-1">
            {displayedTickets.length === 0 ? (
              <div className="p-10 text-center text-slate-500 text-xs">
                Không có yêu cầu phù hợp bộ lọc hiện tại.
              </div>
            ) : (
              displayedTickets.map((t) => {
                const meta = ticketMetaMap[t.id];
                const info = extractCustomerInfo(t, meta);
                const badge = detectDomainBadge(t.title);
                const rating = extractTicketRating(t);
                const isSelected = selectedTicket?.id === t.id;

                return (
                  <div
                    key={t.id}
                    onClick={() => setSelectedTicket(t)}
                    className={`p-4 cursor-pointer transition relative ${
                      isSelected
                        ? "bg-gradient-to-r from-indigo-500/20 via-cyan-500/10 to-transparent border-l-4 border-l-cyan-400"
                        : "hover:bg-white/[0.04]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-extrabold text-white truncate">
                          {info.name}
                        </span>
                        <span
                          className={`shrink-0 text-[10px] px-2 py-0.5 rounded-full border font-semibold ${badge.color}`}
                        >
                          {badge.text}
                        </span>
                      </div>
                      <span className="shrink-0 text-[10px] text-slate-400 font-mono">
                        {new Date(t.createdAt).toLocaleTimeString("vi-VN", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>

                    {info.phone && (
                      <p className="text-[11px] text-cyan-300 font-semibold mb-1">
                        📞 {info.phone}
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-indigo-200 truncate">{t.title}</p>
                      {rating && (
                        <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/35">
                          ⭐ {rating.stars}/5
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 line-clamp-1 mt-1">{t.description}</p>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* CỘT 3: KHÔNG GIAN TƯ VẤN TRỰC TIẾP & TRA CỨU AI */}
        <section
          onDragOver={(e) => {
            e.preventDefault();
            if (selectedTicket) setIsAgentDragging(true);
          }}
          onDragLeave={() => setIsAgentDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsAgentDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file && selectedTicket) {
              processAgentFileDrop(file, selectedTicket.id, API_URL, fetchTickets);
            }
          }}
          className="lg:col-span-6 bg-[#0a1020]/75 backdrop-blur-2xl rounded-3xl border border-white/12 shadow-[0_16px_40px_rgba(0,0,0,0.5)] flex flex-col lg:h-[790px] overflow-hidden relative"
        >
          {isAgentDragging && (
            <div className="absolute inset-0 z-40 bg-slate-950/90 backdrop-blur-md border-2 border-dashed border-cyan-400 rounded-3xl flex flex-col items-center justify-center p-6 text-center pointer-events-none">
              <span className="text-4xl mb-2">📂</span>
              <p className="text-sm font-extrabold text-cyan-200">
                Thả tệp hoặc hình ảnh vào đây để gửi ngay cho Khách hàng
              </p>
            </div>
          )}

          {selectedTicket ? (
            <>
              {/* Header hội thoại */}
              <div className="p-4 border-b border-white/10 bg-white/[0.03] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-extrabold text-sm sm:text-base text-white truncate">
                    {selectedTicket.title}
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5 truncate">
                    Khách:{" "}
                    <strong className="text-cyan-300">
                      {extractCustomerInfo(selectedTicket, activeMeta || undefined).name}
                    </strong>
                    {extractCustomerInfo(selectedTicket, activeMeta || undefined).phone &&
                      ` • 📞 ${extractCustomerInfo(selectedTicket, activeMeta || undefined).phone}`}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleToggleResolve}
                  className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                    selectedTicket.status === "RESOLVED"
                      ? "bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border-amber-400/40"
                      : "bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border-emerald-400/40"
                  }`}
                >
                  {selectedTicket.status === "RESOLVED" ? "↺ Mở lại hồ sơ" : "✅ Đánh dấu Hoàn tất"}
                </button>
              </div>

              {activeRating && (
                <div className="px-4 py-2.5 bg-gradient-to-r from-amber-500/15 to-yellow-500/10 border-b border-amber-400/30 flex items-center justify-between text-xs">
                  <span className="font-bold text-amber-200">
                    ⭐ Khách đánh giá: {"★".repeat(activeRating.stars)} ({activeRating.stars}/5)
                  </span>
                  {activeRating.comment && (
                    <span className="text-amber-100/90 italic truncate max-w-[60%]">
                      “{activeRating.comment}”
                    </span>
                  )}
                </div>
              )}

              {/* Luồng tin nhắn */}
              <div className="flex-1 p-4 overflow-y-auto space-y-3.5 bg-slate-950/35">
                <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 text-xs text-slate-300">
                  <span className="font-bold text-cyan-300 block mb-1">📌 Mô tả yêu cầu ban đầu:</span>
                  {renderClickableText(selectedTicket.description, false)}
                </div>

                {(selectedTicket.messages || []).map((m) => {
                  const isAgent = m.sender === "AGENT";
                  const isBot = m.sender === "BOT";
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isAgent ? "items-end" : "items-start"}`}
                    >
                      <span className="text-[10px] font-semibold text-slate-400 mb-1 px-1">
                        {isAgent
                          ? "🎧 Chuyên viên (Bạn)"
                          : isBot
                          ? "🤖 Trợ lý AI Phân luồng"
                          : "👤 Khách hàng"}
                      </span>
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs sm:text-sm shadow-lg ${
                          isAgent
                            ? "bg-gradient-to-br from-indigo-600 via-violet-600 to-cyan-600 text-white border border-white/20 rounded-tr-sm"
                            : isBot
                            ? "bg-amber-500/15 text-amber-100 border border-amber-400/35 rounded-tl-sm"
                            : "bg-slate-900/90 text-slate-100 border border-white/12 rounded-tl-sm"
                        }`}
                      >
                        {renderChatContent(m.content, isAgent)}
                      </div>
                    </div>
                  );
                })}
                <div ref={chatEndRef} />
              </div>

              {/* Khung Gợi ý AI + Tra cứu nhanh */}
              <div className="p-3.5 bg-slate-950/70 border-t border-white/10 space-y-2.5">
                {botSuggestion && (
                  <div className="p-2.5 rounded-xl bg-gradient-to-r from-amber-500/15 via-yellow-500/10 to-transparent border border-amber-400/35 text-[11px] text-amber-100 flex items-center justify-between gap-2">
                    <p className="line-clamp-2">
                      <strong className="text-amber-300">💡 Gợi ý AI:</strong> {botSuggestion.content}
                    </p>
                    <button
                      type="button"
                      onClick={() => setReplyText(botSuggestion.content)}
                      className="shrink-0 px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-[10px] transition cursor-pointer"
                    >
                      Dùng mẫu
                    </button>
                  </div>
                )}

                <div>
                  <p className="text-[10px] font-bold text-cyan-300 uppercase tracking-wider mb-1.5">
                    ⚡ Tra cứu nguồn thực tế & Đính kèm nhanh mẫu gửi khách:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {RESOURCE_QUICK_ATTACHMENTS.map((item) => (
                      <div
                        key={item.label}
                        className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-[11px]"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setReplyText(item.replyTemplate);
                            setAttachedImageUrl(item.imageUrl);
                          }}
                          className="text-left text-slate-200 hover:text-cyan-300 font-semibold truncate flex-1 cursor-pointer"
                        >
                          {item.label}
                        </button>
                        <a
                          href={item.searchUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="shrink-0 px-2 py-0.5 rounded-md bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30 text-[10px] font-bold"
                        >
                          Tra cứu ↗
                        </a>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Khung nhập phản hồi đa phương tiện */}
                <div className="space-y-2 pt-1">
                  <input
                    type="text"
                    value={attachedImageUrl}
                    onChange={(e) => setAttachedImageUrl(e.target.value)}
                    placeholder="🔗 Dán link ảnh hoặc link trang web (Facebook, Maps...) muốn gửi cho khách..."
                    className="w-full bg-slate-900/90 border border-white/10 rounded-xl px-3 py-1.5 text-[11px] text-cyan-200 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                  />

                  {isRecordingAgentVoice ? (
                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-rose-500/20 border border-rose-400/40">
                      <span className="text-xs font-bold text-rose-200 flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
                        Đang ghi âm phản hồi ({agentRecordSec}s)...
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => stopAgentVoiceRecord(false)}
                          className="px-3 py-1.5 rounded-xl bg-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
                        >
                          Hủy
                        </button>
                        <button
                          type="button"
                          onClick={() => stopAgentVoiceRecord(true)}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                        >
                          Gửi Voice ➤
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleAgentReply} className="flex items-center gap-2">
                      <input
                        ref={agentFileInputRef}
                        type="file"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f && selectedTicket) {
                            processAgentFileDrop(f, selectedTicket.id, API_URL, fetchTickets);
                          }
                          e.target.value = "";
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => agentFileInputRef.current?.click()}
                        className="shrink-0 px-3 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/12 border border-white/15 text-xs font-bold text-slate-200 transition cursor-pointer"
                      >
                        📎 File
                      </button>

                      <input
                        type="text"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        onPaste={(e) => {
                          const item = Array.from(e.clipboardData.items).find((i) =>
                            i.type.startsWith("image/")
                          );
                          const file = item?.getAsFile();
                          if (file && selectedTicket) {
                            e.preventDefault();
                            processAgentFileDrop(file, selectedTicket.id, API_URL, fetchTickets);
                          }
                        }}
                        placeholder="Soạn phản hồi, dán ảnh (Ctrl+V) hoặc kéo thả file..."
                        className="flex-1 min-w-0 bg-slate-900/95 border border-white/15 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                      />

                      <button
                        type="button"
                        onClick={startAgentVoiceRecord}
                        className="shrink-0 px-3 py-2.5 rounded-xl bg-white/[0.06] hover:bg-rose-500/20 border border-white/15 text-xs font-bold text-slate-200 hover:text-rose-200 transition cursor-pointer"
                      >
                        🎙️ Voice
                      </button>

                      <button
                        type="submit"
                        className="shrink-0 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-cyan-500 hover:brightness-110 text-white text-xs sm:text-sm font-extrabold shadow-[0_6px_20px_-4px_rgba(99,102,241,0.6)] transition cursor-pointer"
                      >
                        Gửi thư
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-indigo-500/20 to-cyan-500/20 border border-cyan-400/30 flex items-center justify-center text-3xl mb-4 shadow-[0_0_30px_rgba(34,211,238,0.15)]">
                🎧
              </div>
              <p className="text-base font-bold text-white">
                Chọn một yêu cầu bên trái để bắt đầu tư vấn trực tiếp
              </p>
              <p className="text-xs text-slate-400 mt-1.5 max-w-sm">
                Hỗ trợ nhắn tin, kéo thả tài liệu, dán ảnh chụp màn hình và gọi thoại Voice
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}