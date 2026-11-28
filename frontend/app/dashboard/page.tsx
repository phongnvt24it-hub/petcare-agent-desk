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
    return {
      text: "Việc làm",
      color: "bg-sky-500/15 text-sky-300 border-sky-400/30",
    };
  }
  if (lower.includes("y tế") || lower.includes("bệnh viện") || lower.includes("sốt")) {
    return {
      text: "Y tế",
      color: "bg-rose-500/15 text-rose-300 border-rose-400/30",
    };
  }
  if (lower.includes("ẩm thực") || lower.includes("quán") || lower.includes("cafe")) {
    return {
      text: "Ẩm thực",
      color: "bg-amber-500/15 text-amber-300 border-amber-400/30",
    };
  }
  if (
    lower.includes("poodle") ||
    lower.includes("corgi") ||
    lower.includes("thú cưng") ||
    lower.includes("spa") ||
    lower.includes("pet")
  ) {
    return {
      text: "Thú cưng",
      color: "bg-orange-500/15 text-orange-300 border-orange-400/30",
    };
  }
  return {
    text: "Tư vấn AI",
    color: "bg-indigo-500/15 text-indigo-300 border-indigo-400/30",
  };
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

function renderChatContent(content: string, isAgent: boolean) {
  const imgMatch = content.match(/\[IMG:(https?:\/\/[^\]]+)\]/);
  const cleanText = content.replace(/\[IMG:https?:\/\/[^\]]+\]/g, "").trim();
  return (
    <div className="space-y-2.5">
      {cleanText && <p className="whitespace-pre-line leading-relaxed">{cleanText}</p>}
      {imgMatch && (
        <div
          className={`rounded-xl overflow-hidden border ${
            isAgent ? "border-indigo-300/40" : "border-white/15"
          }`}
        >
          <img src={imgMatch[1]} alt="Đính kèm" className="w-full max-h-56 object-cover" />
        </div>
      )}
    </div>
  );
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
      router.push("/");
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
      const updated = await res.json();
      setSelectedTicket(updated);
      fetchTickets();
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
      const updated = await res.json();
      setSelectedTicket(updated);
      fetchTickets();
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("access_token");
    sessionStorage.clear();
    router.push("/");
  };

  const openTickets = tickets.filter((t) => t.status !== "RESOLVED");
  const resolvedTickets = tickets.filter((t) => t.status === "RESOLVED");
  const baseList = activeTab === "RESOLVED" ? resolvedTickets : openTickets;

  const displayedTickets = baseList.filter((t) => {
    const meta = ticketMetaMap[t.id];
    const senderName = (meta?.customerName || t.customer?.name || "").toLowerCase();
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
  const botSuggestion = selectedTicket?.messages?.find((m) => m.sender === "BOT");

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100 flex flex-col relative overflow-x-hidden">
      {/* Hiệu ứng quầng sáng nền Ambient Cyber Glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 -left-24 w-[520px] h-[520px] rounded-full bg-indigo-600/20 blur-[130px]" />
        <div className="absolute top-1/3 -right-24 w-[460px] h-[460px] rounded-full bg-cyan-500/15 blur-[130px]" />
        <div className="absolute -bottom-32 left-1/3 w-[480px] h-[480px] rounded-full bg-fuchsia-600/10 blur-[140px]" />
      </div>

      {/* Toast thông báo yêu cầu mới */}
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

      {/* Header Chuyên viên AI Command Center */}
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
              <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 font-semibold flex items-center gap-1.5 shadow-[0_0_12px_rgba(16,185,129,0.2)]">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Verified Face eKYC
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Chuyên viên trực ca: <strong className="text-indigo-200">{staffEmail}</strong>{" "}
              <span className="hidden sm:inline text-slate-500">
                • Điều phối Việc làm, Y tế, Ẩm thực & Thú cưng
              </span>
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
                <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-500 text-white text-[11px] font-bold flex items-center justify-center shadow-[0_0_10px_rgba(244,63,94,0.7)]">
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

      {/* Không gian làm việc 3 cột Dark Glassmorphism */}
      <div className="relative z-10 flex-1 max-w-[1480px] w-full mx-auto p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Cột 1: Điều hướng & Mở trang Khách hàng */}
        <aside className="lg:col-span-2 bg-slate-900/65 backdrop-blur-xl rounded-3xl border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.35)] p-4 flex flex-col justify-between lg:h-[780px]">
          <div className="space-y-2">
            <p className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Bàn làm việc Chuyên viên
            </p>
            <button
              type="button"
              onClick={() => setActiveTab("INBOX")}
              className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-xs font-bold transition ${
                activeTab === "INBOX"
                  ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-[0_0_20px_rgba(99,102,241,0.4)] border border-indigo-400/30"
                  : "text-slate-300 hover:bg-white/5"
              }`}
            >
              <span>📥 Hộp thư đến</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] ${
                  activeTab === "INBOX" ? "bg-white/20 text-white" : "bg-white/10 text-slate-300"
                }`}
              >
                {openTickets.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("RESOLVED")}
              className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-xs font-bold transition ${
                activeTab === "RESOLVED"
                  ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-[0_0_20px_rgba(16,185,129,0.35)] border border-emerald-400/30"
                  : "text-slate-300 hover:bg-white/5"
              }`}
            >
              <span>✅ Đã giải quyết</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] ${
                  activeTab === "RESOLVED"
                    ? "bg-white/20 text-white"
                    : "bg-white/10 text-slate-300"
                }`}
              >
                {resolvedTickets.length}
              </span>
            </button>

            <div className="pt-4 mt-4 border-t border-white/10 space-y-2.5">
              <p className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Cổng Khách Hàng Độc Lập
              </p>
              <button
                type="button"
                onClick={() => window.open("/portal", "_blank")}
                className="w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-xs font-bold bg-gradient-to-r from-cyan-500/15 to-indigo-500/20 text-cyan-200 hover:from-cyan-500/25 hover:to-indigo-500/30 border border-cyan-400/30 shadow-[0_0_15px_rgba(34,211,238,0.12)] transition group"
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
            Khi khách hỏi việc làm Facebook, bệnh viện hoặc quán ăn, dùng bộ công cụ bên phải để chèn mẫu & gửi ảnh trực tiếp.
          </div>
        </aside>

        {/* Cột 2: Danh sách yêu cầu kèm tìm kiếm & lọc lĩnh vực */}
        <section className="lg:col-span-4 bg-slate-900/65 backdrop-blur-xl rounded-3xl border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.35)] flex flex-col h-[680px] lg:h-[780px] overflow-hidden">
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

            {/* Thanh tìm kiếm nhanh */}
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="🔍 Tìm tên khách hàng, tiêu đề hoặc nội dung..."
                className="w-full bg-slate-950/70 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-400/60 focus:ring-2 focus:ring-indigo-500/20"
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

            {/* Bộ lọc nhanh theo lĩnh vực */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {DOMAIN_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setDomainFilter(f.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition ${
                    domainFilter === f.id
                      ? "bg-indigo-500 text-white shadow-[0_0_12px_rgba(99,102,241,0.45)]"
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
                        <span className="font-bold text-white truncate">
                          {meta?.customerName || t.customer?.name || "Khách hàng"}
                        </span>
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
                    {meta?.customerPhone && (
                      <p className="text-[11px] font-semibold text-emerald-400 mb-1">
                        📞 {meta.customerPhone}
                      </p>
                    )}
                    <p className="text-xs font-bold text-indigo-200 truncate">{t.title}</p>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">{t.description}</p>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Cột 3: Bàn xử lý & Kho tra cứu nguồn thực tế */}
        <section className="lg:col-span-6 bg-slate-900/65 backdrop-blur-xl rounded-3xl border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.35)] flex flex-col h-[720px] lg:h-[780px] overflow-hidden">
          {selectedTicket ? (
            <>
              <div className="p-4 border-b border-white/10 flex items-center justify-between gap-3 bg-gradient-to-r from-indigo-950/60 to-slate-900/60">
                <div className="min-w-0">
                  <h2 className="font-bold text-white text-sm truncate">
                    {selectedTicket.title}
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5 truncate">
                    Khách:{" "}
                    <strong className="text-slate-200">
                      {activeMeta?.customerName || "Khách hàng"}
                    </strong>
                    {activeMeta?.customerPhone ? ` • 📞 ${activeMeta.customerPhone}` : ""}
                    {activeMeta?.petName ? ` • ${activeMeta.petName}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleToggleResolve}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 transition ${
                    selectedTicket.status === "RESOLVED"
                      ? "bg-amber-500/20 text-amber-300 border border-amber-400/30 hover:bg-amber-500/30"
                      : "bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 hover:opacity-95 shadow-[0_0_15px_rgba(16,185,129,0.35)]"
                  }`}
                >
                  {selectedTicket.status === "RESOLVED" ? "↺ Mở lại" : "✓ Hoàn tất & Lưu trữ"}
                </button>
              </div>

              {/* Khung nội dung chat */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-slate-950/40">
                {selectedTicket.messages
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
                            : `👤 ${activeMeta?.customerName || "Khách hàng"}`}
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

              {/* Trợ lý AI Gợi ý + Công cụ tra cứu & Gửi ảnh cho khách */}
              <div className="p-3.5 bg-indigo-950/40 border-t border-white/10 space-y-2.5">
                {botSuggestion && (
                  <div className="text-xs text-indigo-100 bg-indigo-500/15 p-3 rounded-xl border border-indigo-400/25">
                    {botSuggestion.content}
                  </div>
                )}

                <div>
                  <p className="text-[11px] font-bold text-slate-300 mb-1.5">
                    🔍 Tra cứu nguồn thực tế & Đính kèm nhanh ảnh/thông tin gửi khách:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {RESOURCE_QUICK_ATTACHMENTS.map((item, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between gap-1.5 bg-slate-900/90 border border-white/10 hover:border-cyan-400/40 rounded-xl px-2.5 py-1.5 transition"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setReplyText(item.replyTemplate);
                            setAttachedImageUrl(item.imageUrl);
                          }}
                          className="text-[11px] font-semibold text-slate-200 hover:text-cyan-300 truncate text-left"
                          title="Chèn mẫu trả lời kèm ảnh minh họa"
                        >
                          {item.label}
                        </button>
                        <a
                          href={item.searchUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[10px] px-2 py-0.5 rounded-lg bg-white/10 hover:bg-cyan-500/20 text-cyan-300 font-bold shrink-0 transition"
                          title="Mở trang tìm kiếm thực tế"
                        >
                          Tra cứu ↗
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Ô soạn phản hồi + Link ảnh đính kèm */}
              <form
                onSubmit={handleAgentReply}
                className="p-3.5 bg-slate-950/80 border-t border-white/10 space-y-2"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={attachedImageUrl}
                    onChange={(e) => setAttachedImageUrl(e.target.value)}
                    placeholder="📎 Dán link ảnh (tin tuyển dụng, bản đồ, quán ăn...) muốn gửi cho khách..."
                    className="flex-1 border border-white/10 bg-slate-900/90 rounded-xl px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/50"
                  />
                  {attachedImageUrl && (
                    <button
                      type="button"
                      onClick={() => setAttachedImageUrl("")}
                      className="text-xs text-rose-400 hover:underline font-bold px-2"
                    >
                      Xóa ảnh
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Soạn phản hồi tư vấn gửi cho khách hàng..."
                    className="flex-1 border border-white/15 bg-slate-900 text-white placeholder:text-slate-500 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/25"
                  />
                  <button
                    type="submit"
                    className="bg-gradient-to-r from-indigo-500 to-cyan-500 hover:opacity-95 text-slate-950 px-5 py-2.5 rounded-xl text-sm font-bold shadow-[0_0_20px_rgba(56,189,248,0.3)] transition"
                  >
                    Gửi thư
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-400 p-8 text-center">
              <div className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-indigo-500/20 to-cyan-500/20 border border-indigo-400/30 flex items-center justify-center text-4xl mb-4 shadow-[0_0_30px_rgba(99,102,241,0.25)]">
                🌐
              </div>
              <p className="text-base font-bold text-white">
                Chọn một yêu cầu của khách hàng ở cột giữa để hỗ trợ
              </p>
              <p className="text-xs text-slate-400 mt-1.5 max-w-sm leading-relaxed">
                Hệ thống AI điều phối đa lĩnh vực: Việc làm bán thời gian, Bệnh viện gần nhất, Quán ăn ngon, Chăm sóc thú cưng và Tư vấn tự do.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}