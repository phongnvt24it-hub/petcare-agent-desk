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

const RESOURCE_QUICK_ATTACHMENTS = [
  {
    label: "💼 Ảnh Tin Tuyển Dụng Part-time (Facebook)",
    searchUrl: "https://www.facebook.com/search/posts/?q=tuyen%20dung%20part%20time",
    imageUrl:
      "https://image.pollinations.ai/prompt/modern%20part%20time%20job%20hiring%20recruitment%20poster%20cafe%20staff%20flexible%20hours%20clean%20infographic?width=640&height=420&nologo=true&seed=701",
    replyTemplate:
      "Chào bạn, mình vừa lọc được tin tuyển dụng nhân viên Part-time ca linh hoạt (lương 25k-35k/giờ) từ trang tuyển dụng uy tín. Mình gửi kèm ảnh thông tin chi tiết bên dưới nhé!",
  },
  {
    label: "🏥 Bản đồ & Thông tin Bệnh viện Gần Nhất",
    searchUrl: "https://www.google.com/maps/search/bệnh+viện+gần+đây",
    imageUrl:
      "https://image.pollinations.ai/prompt/modern%20general%20hospital%20building%20emergency%20entrance%20clean%20daylight%20architecture%20photo?width=640&height=420&nologo=true&seed=702",
    replyTemplate:
      "Bệnh viện Đa khoa gần vị trí của bạn nhất hiện đang mở cửa trực cấp cứu & khám ngoài giờ 24/7 (cách khoảng 1.5km). Mình gửi kèm hình ảnh cổng bệnh viện để bạn dễ nhận diện nhé!",
  },
  {
    label: "🍜 Hình ảnh & Địa chỉ Quán ăn Ngon Đề Xuất",
    searchUrl: "https://www.google.com/maps/search/quán+ăn+ngon+gần+đây",
    imageUrl:
      "https://image.pollinations.ai/prompt/delicious%20vietnamese%20local%20restaurant%20food%20table%20warm%20cozy%20dining%20photography?width=640&height=420&nologo=true&seed=703",
    replyTemplate:
      "Mình gợi ý cho bạn quán ăn đặc sản được đánh giá 4.8★ ngay khu vực trung tâm, không gian rộng rãi, mở cửa đến 22h30. Mình gửi kèm hình ảnh không gian & món ăn tham khảo nhé!",
  },
  {
    label: "🐾 Bảng giá Dịch vụ Chăm sóc Thú cưng",
    searchUrl: "https://www.google.com/search?q=dich+vu+cham+soc+thu+cung",
    imageUrl:
      "https://image.pollinations.ai/prompt/happy%20puppy%20and%20kitten%20in%20clean%20modern%20pet%20care%20grooming%20salon%20photo?width=640&height=420&nologo=true&seed=704",
    replyTemplate:
      "Bên mình đã kiểm tra lịch trống cho bé cưng nhà bạn. Mình gửi kèm hình ảnh không gian phòng chăm sóc & bảng gói dịch vụ để bạn chọn nhé!",
  },
];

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
    <div className="space-y-2">
      {cleanText && <p className="whitespace-pre-line">{cleanText}</p>}
      {imgMatch && (
        <div
          className={`rounded-xl overflow-hidden border ${
            isAgent ? "border-indigo-400" : "border-slate-200"
          }`}
        >
          <img src={imgMatch[1]} alt="Đính kèm" className="w-full max-h-52 object-cover" />
        </div>
      )}
    </div>
  );
}

export default function OmniAgentDesk() {
  const router = useRouter();
  const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

  const [staffEmail, setStaffEmail] = useState("");
  const [activeTab, setActiveTab] = useState<"INBOX" | "RESOLVED">("INBOX");
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [replyText, setReplyText] = useState("");
  const [attachedImageUrl, setAttachedImageUrl] = useState("");
  const [ticketMetaMap, setTicketMetaMap] = useState<Record<string, TicketMeta>>({});

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showBellDropdown, setShowBellDropdown] = useState(false);
  const [toastAlert, setToastAlert] = useState<NotificationItem | null>(null);
  const knownTicketIdsRef = useRef<Set<string> | null>(null);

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
  const displayedTickets = activeTab === "RESOLVED" ? resolvedTickets : openTickets;
  const unreadNotifCount = notifications.filter((n) => !n.read).length;
  const activeMeta = selectedTicket ? ticketMetaMap[selectedTicket.id] : null;
  const botSuggestion = selectedTicket?.messages?.find((m) => m.sender === "BOT");

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 flex flex-col">
      {toastAlert && (
        <div
          onClick={() => {
            const target = tickets.find((t) => t.id === toastAlert.ticketId);
            if (target) setSelectedTicket(target);
            setToastAlert(null);
          }}
          className="fixed bottom-5 right-5 z-50 w-96 bg-slate-900 text-white rounded-2xl shadow-2xl border border-slate-700 p-4 cursor-pointer"
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-bold text-amber-400">🔔 Khách hàng mới gửi yêu cầu!</span>
            <span className="text-[11px] text-slate-400">{toastAlert.time}</span>
          </div>
          <p className="text-sm font-semibold truncate">{toastAlert.title}</p>
          <p className="text-xs text-slate-300 truncate mt-0.5">{toastAlert.preview}</p>
        </div>
      )}

      {/* Header Chuyên viên Đa lĩnh vực */}
      <header className="bg-slate-900 text-white px-6 py-3 flex items-center justify-between shadow-md z-30">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500 to-sky-400 text-white flex items-center justify-center text-xl shadow">
            🌐
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-bold text-base tracking-tight">
                OmniCare AI Support Desk (Đa lĩnh vực)
              </h1>
              <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-medium">
                🔒 Bảo mật 2FA
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Chuyên viên trực tổng đài: <strong className="text-slate-200">{staffEmail}</strong> • Hỗ trợ Việc làm, Y tế, Ẩm thực, Thú cưng & Tư vấn tự do
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={playNotificationBell}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200"
          >
            🔊 Test chuông
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowBellDropdown(!showBellDropdown)}
              className="relative p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-400"
            >
              <span className="text-base">🔔</span>
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center">
                  {unreadNotifCount}
                </span>
              )}
            </button>
            {showBellDropdown && (
              <div className="absolute right-0 mt-2 w-80 bg-white text-slate-800 rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-40">
                <div className="p-3 bg-slate-50 border-b text-xs font-bold">
                  Thông báo yêu cầu mới ({notifications.length})
                </div>
                <div className="max-h-64 overflow-y-auto divide-y">
                  {notifications.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-6">Chưa có thông báo</p>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        onClick={() => {
                          const target = tickets.find((t) => t.id === n.ticketId);
                          if (target) setSelectedTicket(target);
                          setShowBellDropdown(false);
                        }}
                        className="p-3 cursor-pointer hover:bg-indigo-50"
                      >
                        <p className="text-xs font-bold truncate">{n.title}</p>
                        <p className="text-[11px] text-slate-500 truncate">{n.preview}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            onClick={handleLogout}
            className="px-3.5 py-2 text-xs font-semibold bg-red-500/15 hover:bg-red-600 text-red-300 hover:text-white border border-red-500/30 rounded-xl transition"
          >
            Khóa & Đăng xuất
          </button>
        </div>
      </header>

      {/* Không gian làm việc 3 cột */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Cột 1: Điều hướng */}
        <aside className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-slate-200 p-3.5 flex flex-col justify-between h-[760px]">
          <div className="space-y-1.5">
            <p className="px-3 py-1.5 text-[10px] font-bold text-slate-400 uppercase">
              Bàn làm việc Chuyên viên
            </p>
            <button
              type="button"
              onClick={() => setActiveTab("INBOX")}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold ${
                activeTab === "INBOX" ? "bg-indigo-600 text-white" : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              <span>📥 Hộp thư đến</span>
              <span className="px-2 py-0.5 rounded-full text-[11px] bg-white/20">
                {openTickets.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("RESOLVED")}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold ${
                activeTab === "RESOLVED"
                  ? "bg-emerald-600 text-white"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              <span>✅ Đã giải quyết</span>
              <span className="px-2 py-0.5 rounded-full text-[11px] bg-slate-200 text-slate-700">
                {resolvedTickets.length}
              </span>
            </button>

            <div className="pt-4 mt-4 border-t border-slate-100 space-y-2">
              <p className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase">
                Cổng Khách Hàng Độc Lập
              </p>
              <button
                type="button"
                onClick={() => window.open("/portal", "_blank")}
                className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition"
              >
                🌐 Mở trang Khách hàng (/portal)
              </button>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-slate-500 leading-relaxed">
            <strong className="text-slate-700 block mb-1">Tra cứu & Gửi ảnh nhanh:</strong>
            Khi khách hỏi việc làm Facebook, bệnh viện hoặc quán ăn, dùng bộ công cụ bên phải để tìm và gửi ảnh trực tiếp cho khách.
          </div>
        </aside>

        {/* Cột 2: Danh sách yêu cầu */}
        <section className="lg:col-span-4 bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col h-[760px]">
          <div className="p-4 border-b bg-slate-50/70 rounded-t-2xl">
            <h2 className="font-bold text-sm text-slate-900">
              {activeTab === "INBOX"
                ? `📥 Yêu cầu chờ giải đáp (${openTickets.length})`
                : `✅ Yêu cầu đã hoàn tất (${resolvedTickets.length})`}
            </h2>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {displayedTickets.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-12">Chưa có yêu cầu nào</p>
            ) : (
              displayedTickets.map((t) => {
                const meta = ticketMetaMap[t.id];
                const isSelected = selectedTicket?.id === t.id;
                return (
                  <div
                    key={t.id}
                    onClick={() => setSelectedTicket(t)}
                    className={`p-4 cursor-pointer transition ${
                      isSelected ? "bg-indigo-50/80 border-l-4 border-indigo-600" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span className="font-bold text-slate-800">
                        {meta?.customerName || t.customer?.name || "Khách hàng"}
                      </span>
                      <span className="text-slate-400">
                        {new Date(t.createdAt).toLocaleTimeString("vi-VN", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    {meta?.customerPhone && (
                      <p className="text-[11px] font-semibold text-emerald-700 mb-0.5">
                        📞 {meta.customerPhone}
                      </p>
                    )}
                    <p className="text-xs font-bold text-indigo-950 truncate">{t.title}</p>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">{t.description}</p>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Cột 3: Bàn xử lý & Kho tra cứu nguồn thực tế */}
        <section className="lg:col-span-6 bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col h-[760px]">
          {selectedTicket ? (
            <>
              <div className="p-4 border-b flex items-center justify-between gap-3 bg-slate-50/80 rounded-t-2xl">
                <div className="min-w-0">
                  <h2 className="font-bold text-slate-900 text-sm truncate">{selectedTicket.title}</h2>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    Khách: <strong>{activeMeta?.customerName || "Khách hàng"}</strong>
                    {activeMeta?.customerPhone ? ` • 📞 ${activeMeta.customerPhone}` : ""}
                    {activeMeta?.petName ? ` • ${activeMeta.petName}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleToggleResolve}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 ${
                    selectedTicket.status === "RESOLVED"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-emerald-600 text-white hover:bg-emerald-700"
                  }`}
                >
                  {selectedTicket.status === "RESOLVED" ? "↺ Mở lại" : "✓ Hoàn tất & Lưu trữ"}
                </button>
              </div>

              {/* Khung nội dung chat */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/40">
                {selectedTicket.messages
                  .filter((m) => m.sender !== "BOT")
                  .map((msg) => {
                    const isAgent = msg.sender === "AGENT";
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isAgent ? "items-end" : "items-start"}`}
                      >
                        <span className="text-[11px] text-slate-400 mb-1">
                          {isAgent ? "🎧 Chuyên viên (Bạn)" : `👤 ${activeMeta?.customerName || "Khách hàng"}`}
                        </span>
                        <div
                          className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                            isAgent
                              ? "bg-indigo-600 text-white rounded-tr-sm"
                              : "bg-white border border-slate-200 text-slate-800 rounded-tl-sm"
                          }`}
                        >
                          {renderChatContent(msg.content, isAgent)}
                        </div>
                      </div>
                    );
                  })}
              </div>

              {/* Trợ lý AI Gợi ý + Công cụ tra cứu & Gửi ảnh cho khách */}
              <div className="p-3.5 bg-indigo-50/70 border-t border-indigo-100 space-y-2.5">
                {botSuggestion && (
                  <div className="text-xs text-indigo-950 bg-white/90 p-2.5 rounded-xl border border-indigo-200/70">
                    {botSuggestion.content}
                  </div>
                )}

                <div>
                  <p className="text-[11px] font-bold text-slate-600 mb-1.5">
                    🔍 Tra cứu nguồn thực tế & Đính kèm nhanh ảnh/thông tin gửi khách:
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {RESOURCE_QUICK_ATTACHMENTS.map((item, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between gap-1 bg-white border border-slate-200 rounded-lg px-2 py-1.5"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setReplyText(item.replyTemplate);
                            setAttachedImageUrl(item.imageUrl);
                          }}
                          className="text-[11px] font-semibold text-slate-700 hover:text-indigo-600 truncate text-left"
                          title="Chèn mẫu trả lời kèm ảnh minh họa"
                        >
                          {item.label}
                        </button>
                        <a
                          href={item.searchUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 hover:bg-indigo-100 text-indigo-700 font-bold shrink-0"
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
              <form onSubmit={handleAgentReply} className="p-3.5 bg-white border-t space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={attachedImageUrl}
                    onChange={(e) => setAttachedImageUrl(e.target.value)}
                    placeholder="📎 Dán link ảnh (tin tuyển dụng Facebook, bản đồ, quán ăn...) muốn gửi cho khách (tùy chọn)..."
                    className="flex-1 border border-slate-200 bg-slate-50 rounded-xl px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400"
                  />
                  {attachedImageUrl && (
                    <button
                      type="button"
                      onClick={() => setAttachedImageUrl("")}
                      className="text-xs text-red-500 font-bold px-2"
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
                    className="flex-1 border border-slate-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="submit"
                    className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl text-sm font-bold"
                  >
                    Gửi thư
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-400 p-8 text-center">
              <div className="text-4xl mb-3">🌐</div>
              <p className="text-sm font-bold text-slate-600">
                Chọn một yêu cầu của khách hàng ở cột giữa để hỗ trợ
              </p>
              <p className="text-xs mt-1 max-w-sm">
                Hỗ trợ đầy đủ các lĩnh vực: Việc làm bán thời gian trên Facebook, Bệnh viện gần nhất, Quán ăn ngon, Chăm sóc thú cưng và Hỏi đáp tự do.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

