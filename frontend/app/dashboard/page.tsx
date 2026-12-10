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
    return { text: "Việc làm", color: "bg-sky-500/15 text-sky-300 border-sky-400/30" };
  }
  if (lower.includes("y tế") || lower.includes("bệnh viện") || lower.includes("sốt")) {
    return { text: "Y tế", color: "bg-rose-500/15 text-rose-300 border-rose-400/30" };
  }
  if (lower.includes("ẩm thực") || lower.includes("quán") || lower.includes("cafe")) {
    return { text: "Ẩm thực", color: "bg-amber-500/15 text-amber-300 border-amber-400/30" };
  }
  if (
    lower.includes("poodle") ||
    lower.includes("corgi") ||
    lower.includes("thú cưng") ||
    lower.includes("spa") ||
    lower.includes("pet")
  ) {
    return { text: "Thú cưng", color: "bg-orange-500/15 text-orange-300 border-orange-400/30" };
  }
  return { text: "Tư vấn AI", color: "bg-indigo-500/15 text-indigo-300 border-indigo-400/30" };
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
        <div className="p-3 rounded-2xl bg-slate-950/75 border border-cyan-400/40 flex items-center justify-between gap-3">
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
    <div className="min-h-screen bg-[#060913] text-slate-100 flex flex-col relative overflow-x-hidden">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 -left-24 w-[520px] h-[520px] rounded-full bg-indigo-600/20 blur-[130px]" />
        <div className="absolute top-1/3 -right-24 w-[460px] h-[460px] rounded-full bg-cyan-500/15 blur-[130px]" />
        <div className="absolute -bottom-32 left-1/3 w-[480px] h-[480px] rounded-full bg-fuchsia-600/10 blur-[140px]" />
      </div>

      {toastAlert && (
        <div
          onClick={() => {
            const target = tickets.find((t) => t.id === toastAlert.ticketId);
            if (target) setSelectedTicket(target);
            setToastAlert(null);
          }}
          className="fixed bottom-5 right-5 z-50 w-96 bg-slate-900/90 backdrop-blur-xl text-white rounded-2xl shadow-[0_0_30px_rgba(99,102,241,0.35)] border border-indigo-400/40 p-4 cursor-pointer transition hover:scale-[1.02]"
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

      <header className="relative z-30 bg-slate-950/75 backdrop-blur-xl px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 shadow-[0_4px_30px_rgba(0,0,0,0.4)]">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-indigo-500 via-violet-500 to-cyan-400 text-white flex items-center justify-center text-xl shadow-[0_0_20px_rgba(99,102,241,0.5)]">
            🌐
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-bold text-base sm:text-lg tracking-tight bg-gradient-to-r from-white via-indigo-100 to-cyan-200 bg-clip-text text-transparent">
                OmniCare AI Command Desk
              </h1>
              <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 font-semibold flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Verified Face eKYC
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Chuyên viên trực ca: <strong className="text-indigo-200">{staffEmail}</strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={playNotificationBell}
            className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 transition"
          >
            🔊 Test chuông
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowBellDropdown(!showBellDropdown)}
              className="relative p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-amber-300 transition"
            >
              <span className="text-base">🔔</span>
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-500 text-white text-[11px] font-bold flex items-center justify-center">
                  {unreadNotifCount}
                </span>
              )}
            </button>
            {showBellDropdown && (
              <div className="absolute right-0 mt-2 w-80 bg-slate-900/95 backdrop-blur-xl text-slate-100 rounded-2xl shadow-2xl border border-white/15 overflow-hidden z-40">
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
            className="px-3.5 py-2 text-xs font-semibold bg-rose-500/15 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/30 rounded-xl transition"
          >
            Khóa & Đăng xuất
          </button>
        </div>
      </header>

      <div className="relative z-10 flex-1 max-w-[1480px] w-full mx-auto p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Cột 1 */}
        <aside className="lg:col-span-2 bg-slate-900/65 backdrop-blur-xl rounded-3xl border border-white/10 p-4 flex flex-col justify-between lg:h-[780px]">
          <div className="space-y-2">
            <p className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Bàn làm việc Chuyên viên
            </p>
            <button
              type="button"
              onClick={() => setActiveTab("INBOX")}
              className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-xs font-bold transition ${
                activeTab === "INBOX"
                  ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white border border-indigo-400/30"
                  : "text-slate-300 hover:bg-white/5"
              }`}
            >
              <span>📥 Hộp thư đến</span>
              <span className="px-2 py-0.5 rounded-full text-[11px] bg-white/15">
                {openTickets.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("RESOLVED")}
              className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-xs font-bold transition ${
                activeTab === "RESOLVED"
                  ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white border border-emerald-400/30"
                  : "text-slate-300 hover:bg-white/5"
              }`}
            >
              <span>✅ Đã giải quyết</span>
              <span className="px-2 py-0.5 rounded-full text-[11px] bg-white/15">
                {resolvedTickets.length}
              </span>
            </button>

            <div className="pt-4 mt-4 border-t border-white/10 space-y-2.5">
              <p className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Cổng Khách Hàng Độc Lập
              </p>
              <button
                type="button"
                onClick={() => window.open("/", "_blank")}
                className="w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-xs font-bold bg-gradient-to-r from-cyan-500/15 to-indigo-500/20 text-cyan-200 hover:from-cyan-500/25 hover:to-indigo-500/30 border border-cyan-400/30 transition group"
              >
                <span className="flex items-center gap-2">
                  <span>🌐</span>
                  <span>Mở trang Khách hàng</span>
                </span>
                <span className="text-cyan-300 group-hover:translate-x-0.5 transition">↗</span>
              </button>
            </div>
          </div>

          <div className="mt-4 p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 text-[11px] text-slate-400 leading-relaxed">
            <strong className="text-indigo-200 flex items-center gap-1.5 mb-1">
              <span>✨</span> Trợ lý Tra cứu AI
            </strong>
            Kéo thả file, dán ảnh (Ctrl+V), gửi tin nhắn thoại Voice hoặc chèn mẫu tra cứu nhanh ở cột bên phải.
          </div>
        </aside>

        {/* Cột 2: Danh sách yêu cầu */}
        <section className="lg:col-span-4 bg-slate-900/65 backdrop-blur-xl rounded-3xl border border-white/10 flex flex-col h-[680px] lg:h-[780px] overflow-hidden">
          <div className="p-4 border-b border-white/10 bg-white/[0.02] space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm text-white">
                {activeTab === "INBOX"
                  ? `📥 Yêu cầu chờ giải đáp (${displayedTickets.length})`
                  : `✅ Yêu cầu đã hoàn tất (${displayedTickets.length})`}
              </h2>
              <span className="text-[11px] font-medium text-emerald-400 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Live
              </span>
            </div>

            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="🔍 Tìm tên khách hàng, tiêu đề hoặc nội dung..."
                className="w-full bg-slate-950/70 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-400/60"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-slate-400 hover:text-white"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {DOMAIN_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setDomainFilter(f.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition ${
                    domainFilter === f.id
                      ? "bg-indigo-500 text-white"
                      : "bg-white/5 text-slate-300 border border-white/10 hover:bg-white/10"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-white/5">
            {displayedTickets.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-slate-500 p-6 text-center">
                <span className="text-3xl mb-2">📭</span>
                <p className="text-xs font-medium">Không tìm thấy yêu cầu phù hợp</p>
              </div>
            ) : (
              displayedTickets.map((t) => {
                const meta = ticketMetaMap[t.id];
                const custInfo = extractCustomerInfo(t, meta);
                const rating = extractTicketRating(t);
                const isSelected = selectedTicket?.id === t.id;
                const badge = detectDomainBadge(t.title);
                return (
                  <div
                    key={t.id}
                    onClick={() => setSelectedTicket(t)}
                    className={`p-4 cursor-pointer transition ${
                      isSelected
                        ? "bg-gradient-to-r from-indigo-600/25 via-indigo-500/10 to-transparent border-l-4 border-cyan-400"
                        : "hover:bg-white/[0.04]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] mb-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-bold text-white truncate">{custInfo.name}</span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border shrink-0 ${badge.color}`}
                        >
                          {badge.text}
                        </span>
                      </div>
                      <span className="text-slate-500 shrink-0 font-mono text-[10px]">
                        {new Date(t.createdAt).toLocaleTimeString("vi-VN", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    {custInfo.phone && (
                      <p className="text-[11px] font-semibold text-emerald-400 mb-1">
                        📞 {custInfo.phone}
                      </p>
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-indigo-200 truncate">{t.title}</p>
                      {rating && (
                        <span className="shrink-0 px-2 py-0.5 rounded-md bg-amber-400/20 border border-amber-300/35 text-amber-300 text-[10px] font-bold">
                          ⭐ {rating.stars}/5
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">{t.description}</p>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Cột 3: Bàn xử lý & Kéo thả File / Voice Chat */}
        <section
          onDragOver={(e) => {
            if (selectedTicket) {
              e.preventDefault();
              setIsAgentDragging(true);
            }
          }}
          onDragLeave={() => setIsAgentDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsAgentDragging(false);
            const f = e.dataTransfer.files?.[0];
            if (f && selectedTicket) {
              processAgentFileDrop(f, selectedTicket.id, API_URL, fetchTickets);
            }
          }}
          className={`relative lg:col-span-6 bg-slate-900/65 backdrop-blur-xl rounded-3xl border flex flex-col h-[720px] lg:h-[780px] overflow-hidden transition ${
            isAgentDragging ? "border-cyan-400 ring-4 ring-cyan-400/25" : "border-white/10"
          }`}
        >
          {isAgentDragging && (
            <div className="absolute inset-0 z-40 bg-slate-950/85 backdrop-blur-md flex flex-col items-center justify-center border-2 border-dashed border-cyan-400 rounded-3xl pointer-events-none">
              <span className="text-4xl mb-2">📂</span>
              <p className="text-base font-extrabold text-cyan-200">
                Thả file hoặc hình ảnh vào đây để gửi cho khách
              </p>
              <p className="text-xs text-slate-400 mt-1">Hỗ trợ Ảnh, PDF, Word, Excel (tối đa 4MB)</p>
            </div>
          )}

          {selectedTicket ? (
            <>
              <div className="p-4 border-b border-white/10 flex items-center justify-between gap-3 bg-gradient-to-r from-indigo-950/60 to-slate-900/60">
                <div className="min-w-0">
                  <h2 className="font-bold text-white text-sm truncate">{selectedTicket.title}</h2>
                  <p className="text-xs text-slate-400 mt-0.5 truncate">
                    Khách:{" "}
                    <strong className="text-slate-200">
                      {extractCustomerInfo(selectedTicket, activeMeta || undefined).name}
                    </strong>
                    {extractCustomerInfo(selectedTicket, activeMeta || undefined).phone
                      ? ` • 📞 ${extractCustomerInfo(selectedTicket, activeMeta || undefined).phone}`
                      : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleToggleResolve}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 transition ${
                    selectedTicket.status === "RESOLVED"
                      ? "bg-amber-500/20 text-amber-300 border border-amber-400/30 hover:bg-amber-500/30"
                      : "bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 hover:opacity-95"
                  }`}
                >
                  {selectedTicket.status === "RESOLVED" ? "↺ Mở lại" : "✓ Hoàn tất & Lưu trữ"}
                </button>
              </div>

              {activeRating && (
                <div className="mx-4 mt-3 p-3 rounded-2xl bg-amber-500/15 border border-amber-400/35">
                  <p className="text-xs font-bold text-amber-300">
                    ⭐ Đánh giá từ Khách hàng: {"★".repeat(activeRating.stars)} ({activeRating.stars}/5)
                  </p>
                  {activeRating.comment && (
                    <p className="text-xs text-amber-100/90 mt-0.5 italic">
                      "{activeRating.comment}"
                    </p>
                  )}
                </div>
              )}

              <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-slate-950/40">
                {(selectedTicket.messages || [])
                  .filter((m) => m.sender !== "BOT")
                  .map((msg) => {
                    const isAgent = msg.sender === "AGENT";
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isAgent ? "items-end" : "items-start"}`}
                      >
                        <span className="text-[11px] font-medium text-slate-400 mb-1 px-1">
                          {isAgent
                            ? "🎧 Chuyên viên (Bạn)"
                            : `👤 ${extractCustomerInfo(selectedTicket, activeMeta || undefined).name}`}
                        </span>
                        <div
                          className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm shadow-md ${
                            isAgent
                              ? "bg-gradient-to-br from-indigo-600 via-violet-600 to-blue-600 text-white rounded-tr-sm border border-indigo-400/30"
                              : "bg-slate-800/90 border border-white/10 text-slate-100 rounded-tl-sm"
                          }`}
                        >
                          {renderChatContent(msg.content, isAgent)}
                        </div>
                      </div>
                    );
                  })}
                <div ref={chatEndRef} />
              </div>

              <div className="p-3.5 bg-indigo-950/40 border-t border-white/10 space-y-2.5">
                {botSuggestion && (
                  <div className="text-xs text-indigo-100 bg-indigo-500/15 p-3 rounded-xl border border-indigo-400/30">
                    {botSuggestion.content}
                  </div>
                )}

                <div>
                  <p className="text-[11px] font-bold text-indigo-200 mb-1.5">
                    🔎 Tra cứu nguồn thực tế & Đính kèm nhanh mẫu gửi khách:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {RESOURCE_QUICK_ATTACHMENTS.map((item) => (
                      <div
                        key={item.label}
                        className="flex items-center justify-between gap-1.5 bg-slate-900/80 border border-white/10 rounded-xl px-2.5 py-1.5 text-[11px]"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setReplyText(item.replyTemplate);
                            setAttachedImageUrl(item.imageUrl);
                          }}
                          className="text-left font-semibold text-slate-200 hover:text-cyan-300 truncate"
                        >
                          {item.label}
                        </button>
                        <a
                          href={item.searchUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0 px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-200 hover:bg-indigo-500/30 font-semibold"
                        >
                          Tra cứu ↗
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <form
                onSubmit={handleAgentReply}
                className="p-3.5 bg-slate-950/85 border-t border-white/10 space-y-2"
              >
                <input
                  type="url"
                  value={attachedImageUrl}
                  onChange={(e) => setAttachedImageUrl(e.target.value)}
                  placeholder="🔗 Dán link ảnh hoặc link trang web (Facebook, Maps...) muốn gửi cho khách..."
                  className="w-full bg-slate-900/90 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-cyan-200 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
                <div className="flex items-center gap-2">
                  <input
                    ref={agentFileInputRef}
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f && selectedTicket) {
                        processAgentFileDrop(f, selectedTicket.id, API_URL, fetchTickets);
                        e.target.value = "";
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => agentFileInputRef.current?.click()}
                    title="Kéo thả hoặc chọn file PDF, Word, Excel, Ảnh"
                    className="shrink-0 px-3 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/15 border border-white/15 text-slate-200 text-xs font-bold transition flex items-center gap-1"
                  >
                    <span>📎</span>
                    <span>File</span>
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
                    className="min-w-0 flex-1 bg-slate-900/90 border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                  />

                  {isRecordingAgentVoice ? (
                    <div className="flex items-center gap-1.5 bg-rose-500/20 border border-rose-400/40 px-2.5 py-1.5 rounded-xl shrink-0">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
                      <span className="text-xs font-bold text-rose-200">{agentRecordSec}s</span>
                      <button
                        type="button"
                        onClick={() => stopAgentVoiceRecord(false)}
                        className="px-2 py-1 rounded-lg bg-white/10 text-[11px] text-slate-200 font-semibold"
                      >
                        Hủy
                      </button>
                      <button
                        type="button"
                        onClick={() => stopAgentVoiceRecord(true)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 text-[11px] font-bold"
                      >
                        Gửi Voice
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={startAgentVoiceRecord}
                      title="Ghi âm giọng nói tư vấn trực tiếp cho khách hàng"
                      className="shrink-0 px-3 py-2.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-200 text-xs font-bold transition flex items-center gap-1"
                    >
                      <span>🎙️</span>
                      <span>Voice</span>
                    </button>
                  )}

                  <button
                    type="submit"
                    className="shrink-0 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 hover:opacity-95 text-white text-xs font-bold transition"
                  >
                    Gửi thư
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-500 p-8 text-center">
              <span className="text-4xl mb-3">🎧</span>
              <p className="text-sm font-semibold text-slate-300">
                Chọn một yêu cầu bên trái để bắt đầu tư vấn trực tiếp
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Hỗ trợ nhắn tin, kéo thả tài liệu, dán ảnh chụp màn hình và gọi thoại Voice
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}