"use client";

import { useEffect, useRef, useState } from "react";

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
  messages: Message[];
}

interface CustomerNotification {
  id: string;
  senderName: string;
  content: string;
  time: string;
  read: boolean;
}

const SERVICE_CATEGORIES = [
  {
    id: "JOBS",
    icon: "💼",
    name: "Việc làm & Tuyển dụng",
    desc: "Tìm việc part-time, bài đăng Facebook",
    subTopics: [
      {
        label: "Việc làm bán thời gian (Part-time)",
        sampleTitle: "[💼 Việc làm | Part-time] Tìm việc làm thêm buổi tối / cuối tuần",
        sampleDesc:
          "Chào chuyên viên, mình thấy trên Facebook có nhiều bài đăng tuyển nhân viên bán thời gian (phục vụ cafe, trực page, giao hàng). Nhờ bên mình lọc giúp các tin tuyển dụng uy tín gần đây và gửi ảnh thông tin tuyển dụng giúp mình nhé!",
        sampleContext: "Sinh viên • Khu vực Hải Châu / Sơn Trà • Ca tối",
      },
      {
        label: "Xác minh tin tuyển dụng Facebook",
        sampleTitle: "[💼 Việc làm | Facebook] Kiểm tra thông tin tuyển dụng CTV online",
        sampleDesc:
          "Mình vừa thấy bài tuyển cộng tác viên nhập liệu trên hội nhóm Facebook, nhờ tư vấn giúp tin này có uy tín không và gửi giúp mình danh sách việc làm part-time đang tuyển ạ.",
        sampleContext: "Làm việc linh hoạt • Cần thông tin chính chủ",
      },
    ],
  },
  {
    id: "HEALTH",
    icon: "🏥",
    name: "Y tế & Bệnh viện",
    desc: "Bệnh viện gần nhất, bác sĩ giỏi",
    subTopics: [
      {
        label: "Tìm bệnh viện gần nhất",
        sampleTitle: "[🏥 Y tế | Bệnh viện gần nhất] Cần tìm bệnh viện có khám ngoài giờ",
        sampleDesc:
          "Chào bạn, người nhà mình đang bị sốt cao và đau bụng, nhờ chuyên viên chỉ giúp bệnh viện hoặc phòng khám đa khoa nào gần nhất đang mở cửa và gửi giúp mình địa chỉ/bản đồ nhé!",
        sampleContext: "Cần khám ngay • Khu vực trung tâm thành phố",
      },
      {
        label: "Tìm bác sĩ chuyên khoa tốt nhất",
        sampleTitle: "[🏥 Y tế | Bác sĩ giỏi] Tư vấn bác sĩ chuyên khoa Tai Mũi Họng / Da liễu",
        sampleDesc:
          "Nhờ tổng đài gợi ý giúp bác sĩ chuyên khoa giỏi, giàu kinh nghiệm và lịch khám phòng mạch uy tín để mình đặt lịch khám vào sáng mai ạ.",
        sampleContext: "Khám chuyên khoa • Cần tư vấn lịch hẹn",
      },
    ],
  },
  {
    id: "FOOD",
    icon: "🍜",
    name: "Ẩm thực & Quán ăn",
    desc: "Quán ăn ngon, đặc sản, địa chỉ",
    subTopics: [
      {
        label: "Quán ăn ngon gần đây",
        sampleTitle: "[🍜 Ẩm thực | Quán ăn ngon] Gợi ý quán ăn tối ngon, giá hợp lý",
        sampleDesc:
          "Chào bạn, nhóm mình có 4 người muốn tìm quán ăn đặc sản địa phương ngon, sạch sẽ, không gian thoáng ở gần trung tâm. Gửi giúp mình hình ảnh quán và địa chỉ nhé!",
        sampleContext: "Nhóm 4 người • Ngân sách 150k - 250k/người",
      },
      {
        label: "Quán cafe làm việc / view đẹp",
        sampleTitle: "[🍜 Ẩm thực | Cafe] Tìm quán cafe yên tĩnh mở khuya",
        sampleDesc:
          "Nhờ chuyên viên giới thiệu giúp vài quán cafe có không gian yên tĩnh, wifi mạnh để học bài/làm việc buổi tối ạ.",
        sampleContext: "Cần ổ cắm điện & wifi ổn định",
      },
    ],
  },
  {
    id: "PETS",
    icon: "🐾",
    name: "Chăm sóc Thú cưng",
    desc: "Spa, khám thú y, khách sạn thú cưng",
    subTopics: [
      {
        label: "✂️ Spa & Cắt tỉa lông",
        sampleTitle: "[🐾 Thú cưng | Spa] Tư vấn gói tắm trị liệu & cắt tỉa cho bé Poodle",
        sampleDesc:
          "Bé Poodle nhà mình 5.5kg dạo này rụng lông nhiều, nhờ chuyên viên tư vấn gói tắm spa và lịch trống chiều nay nhé!",
        sampleContext: "Bé Bông • Poodle 5.5kg",
      },
      {
        label: "🩺 Khám sức khỏe thú y",
        sampleTitle: "[🐾 Thú cưng | Khám thú y] Bé mèo bỏ ăn từ sáng",
        sampleDesc:
          "Bé mèo Anh lông ngắn nhà mình sáng nay bỏ ăn và nằm lì một chỗ, nhờ bác sĩ tư vấn giúp ạ.",
        sampleContext: "Bé Mochi • Mèo Anh 4kg",
      },
      {
        label: "🏠 Khách sạn trông giữ thú cưng",
        sampleTitle: "[🐾 Thú cưng | Khách sạn] Hỏi giá gửi bé Corgi 3 ngày cuối tuần",
        sampleDesc:
          "Mình cần gửi bé Corgi 11kg từ thứ 6 đến chủ nhật, nhờ báo giá phòng có camera theo dõi ạ.",
        sampleContext: "Bé Lu • Corgi 11kg",
      },
    ],
  },
  {
    id: "GENERAL",
    icon: "💡",
    name: "Tư vấn Vấn đề Bất kỳ",
    desc: "Hỏi đường, thủ tục, giải đáp tự do",
    subTopics: [
      {
        label: "Hỏi đường & Chỉ dẫn di chuyển",
        sampleTitle: "[💡 Tư vấn | Hỏi đường] Xin chỉ dẫn lộ trình di chuyển thuận tiện nhất",
        sampleDesc:
          "Chào chuyên viên, mình đang cần hỏi đường đi và phương tiện di chuyển nhanh nhất đến địa điểm cần tìm. Nhờ bạn hướng dẫn chi tiết giúp mình nhé!",
        sampleContext: "Cần chỉ dẫn lộ trình chi tiết",
      },
      {
        label: "Đặt câu hỏi tự do bất kỳ",
        sampleTitle: "[💡 Tư vấn tự do] Cần hỗ trợ giải đáp thông tin",
        sampleDesc:
          "Chào đội ngũ CSKH, mình có một vấn đề cần được tư vấn trực tiếp từ chuyên viên...",
        sampleContext: "Hỗ trợ đa lĩnh vực 24/7",
      },
    ],
  },
];

function playCustomerBell() {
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
      gain.gain.setValueAtTime(0.3, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + duration);
    };

    playTone(1046.5, now, 0.25);
    playTone(1318.5, now + 0.16, 0.45);
  } catch {}
}

// Hàm tách link ảnh [IMG:url] nếu chuyên viên gửi kèm ảnh tin tuyển dụng / bản đồ / quán ăn
function renderMessageWithAttachment(content: string, isCustomer: boolean) {
  const imgMatch = content.match(/\[IMG:(https?:\/\/[^\]]+)\]/);
  const cleanText = content.replace(/\[IMG:https?:\/\/[^\]]+\]/g, "").trim();

  return (
    <div className="space-y-2.5">
      {cleanText && <p className="whitespace-pre-line">{cleanText}</p>}
      {imgMatch && (
        <div
          className={`rounded-xl overflow-hidden border ${
            isCustomer ? "border-indigo-400" : "border-slate-200 bg-slate-50"
          }`}
        >
          <img
            src={imgMatch[1]}
            alt="Tài liệu / Hình ảnh đính kèm"
            className="w-full max-h-64 object-cover"
          />
          <div className="px-3 py-1.5 text-[11px] font-semibold text-slate-500 bg-white/90 flex items-center justify-between">
            <span>📎 Hình ảnh thông tin đính kèm từ Chuyên viên</span>
            <a
              href={imgMatch[1]}
              target="_blank"
              rel="noreferrer"
              className="text-indigo-600 hover:underline"
            >
              Xem ảnh lớn ↗
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

export default function OmniCustomerPortal() {
  const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

  const [selectedCatId, setSelectedCatId] = useState(SERVICE_CATEGORIES[0].id);
  const [selectedSubIdx, setSelectedSubIdx] = useState(0);

  const activeCategory =
    SERVICE_CATEGORIES.find((c) => c.id === selectedCatId) || SERVICE_CATEGORIES[0];
  const activeSubTopic = activeCategory.subTopics[selectedSubIdx] || activeCategory.subTopics[0];

  const [customerName, setCustomerName] = useState("Bạn Nguyễn Minh Anh");
  const [customerPhone, setCustomerPhone] = useState("0905 678 910");
  const [contextInfo, setContextInfo] = useState(activeSubTopic.sampleContext);
  const [title, setTitle] = useState(activeSubTopic.sampleTitle);
  const [description, setDescription] = useState(activeSubTopic.sampleDesc);

  const [activeTicketId, setActiveTicketId] = useState<string | null>(null);
  const [currentTicket, setCurrentTicket] = useState<Ticket | null>(null);
  const [chatInput, setChatInput] = useState("");
  const [loading, setLoading] = useState(false);

  const [ratingStar, setRatingStar] = useState(5);
  const [ratingComment, setRatingComment] = useState(
    "Chuyên viên hỗ trợ rất nhanh, gửi đầy đủ thông tin và hình ảnh chính xác!"
  );
  const [reviewSubmitted, setReviewSubmitted] = useState(false);

  const [notifications, setNotifications] = useState<CustomerNotification[]>([]);
  const [showBellDropdown, setShowBellDropdown] = useState(false);
  const [toastAlert, setToastAlert] = useState<CustomerNotification | null>(null);
  const knownAgentMsgIdsRef = useRef<Set<string> | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const handleSelectCategory = (catId: string) => {
    setSelectedCatId(catId);
    setSelectedSubIdx(0);
    const cat = SERVICE_CATEGORIES.find((c) => c.id === catId)!;
    const sub = cat.subTopics[0];
    setContextInfo(sub.sampleContext);
    setTitle(sub.sampleTitle);
    setDescription(sub.sampleDesc);
  };

  const handleSelectSubTopic = (idx: number) => {
    setSelectedSubIdx(idx);
    const sub = activeCategory.subTopics[idx];
    if (sub) {
      setContextInfo(sub.sampleContext);
      setTitle(sub.sampleTitle);
      setDescription(sub.sampleDesc);
    }
  };

  useEffect(() => {
    if (!activeTicketId) return;

    const pollTicket = async () => {
      try {
        const res = await fetch(`${API_URL}/tickets`);
        if (!res.ok) return;
        const allTickets: Ticket[] = await res.json();
        const found = allTickets.find((t) => t.id === activeTicketId);
        if (!found) return;

        setCurrentTicket(found);
        const staffMessages = (found.messages || []).filter((m) => m.sender !== "USER");

        if (knownAgentMsgIdsRef.current === null) {
          knownAgentMsgIdsRef.current = new Set(staffMessages.map((m) => m.id));
        } else {
          const newReplies = staffMessages.filter((m) => !knownAgentMsgIdsRef.current!.has(m.id));
          if (newReplies.length > 0) {
            newReplies.forEach((msg) => {
              knownAgentMsgIdsRef.current!.add(msg.id);
              playCustomerBell();
              const cleanPreview = msg.content.replace(/\[IMG:[^\]]+\]/g, "[Có đính kèm hình ảnh] ");
              const newNotif: CustomerNotification = {
                id: msg.id,
                senderName: msg.sender === "BOT" ? "Trợ lý AI OmniCare" : "Chuyên viên Tư vấn",
                content: cleanPreview,
                time: new Date(msg.createdAt || Date.now()).toLocaleTimeString("vi-VN", {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
                read: false,
              };
              setNotifications((prev) => [newNotif, ...prev]);
              setToastAlert(newNotif);
              setTimeout(() => {
                setToastAlert((curr) => (curr?.id === newNotif.id ? null : curr));
              }, 6000);
            });
          }
        }
      } catch (err) {
        console.error(err);
      }
    };

    pollTicket();
    const interval = setInterval(pollTicket, 2500);
    return () => clearInterval(interval);
  }, [activeTicketId, API_URL]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [currentTicket?.messages?.length]);

  const handleStartConsultation = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const token = localStorage.getItem("access_token") || "";
      const res = await fetch(`${API_URL}/tickets`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ title, description }),
      });

      if (res.ok) {
        const created: Ticket = await res.json();
        try {
          const existingRaw = localStorage.getItem("petcare_ticket_media");
          const existing = existingRaw ? JSON.parse(existingRaw) : {};
          existing[created.id] = {
            customerName,
            customerPhone,
            petName: `${activeCategory.name} • ${contextInfo}`,
            imageUrl: "",
          };
          localStorage.setItem("petcare_ticket_media", JSON.stringify(existing));
        } catch {}

        knownAgentMsgIdsRef.current = new Set(
          (created.messages || []).filter((m) => m.sender !== "USER").map((m) => m.id)
        );
        setActiveTicketId(created.id);
        setCurrentTicket(created);
        setReviewSubmitted(false);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !activeTicketId) return;
    const text = chatInput;
    setChatInput("");

    await fetch(`${API_URL}/tickets/${activeTicketId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: text, sender: "USER" }),
    });
  };

  const handleSendReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicketId) return;

    try {
      const raw = localStorage.getItem("petcare_ticket_reviews");
      const all = raw ? JSON.parse(raw) : {};
      all[activeTicketId] = {
        rating: ratingStar,
        comment: ratingComment,
        customerName,
        createdAt: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
      };
      localStorage.setItem("petcare_ticket_reviews", JSON.stringify(all));
    } catch {}

    await fetch(`${API_URL}/tickets/${activeTicketId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: `⭐ KHÁCH HÀNG ĐÁNH GIÁ DỊCH VỤ (${ratingStar}/5 sao): "${ratingComment}"`,
        sender: "USER",
      }),
    });
    setReviewSubmitted(true);
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50/40 to-sky-50/50 text-slate-800 flex flex-col">
      {toastAlert && (
        <div
          onClick={() => {
            setNotifications((prev) =>
              prev.map((n) => (n.id === toastAlert.id ? { ...n, read: true } : n))
            );
            setToastAlert(null);
          }}
          className="fixed bottom-5 right-5 z-50 w-96 bg-white border-2 border-indigo-600 rounded-2xl shadow-2xl p-4 cursor-pointer animate-bounce"
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-extrabold text-indigo-600 flex items-center gap-1.5">
              🔔 {toastAlert.senderName} vừa phản hồi!
            </span>
            <span className="text-[11px] text-slate-400">{toastAlert.time}</span>
          </div>
          <p className="text-sm text-slate-800 font-medium line-clamp-2">{toastAlert.content}</p>
        </div>
      )}

      <header className="bg-white/95 backdrop-blur-md border-b border-slate-200 px-6 py-3.5 sticky top-0 z-30 shadow-sm">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-600 to-blue-500 text-white flex items-center justify-center text-xl shadow-md">
              🌐
            </div>
            <div>
              <h1 className="font-extrabold text-base text-slate-900 tracking-tight">
                OmniCare Customer Support
              </h1>
              <p className="text-xs text-slate-500">
                Tổng đài tư vấn đa lĩnh vực: Việc làm • Y tế • Ẩm thực • Thú cưng • Hỏi đáp tự do
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={playCustomerBell}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold border border-indigo-200 transition"
            >
              🔊 Thử chuông
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowBellDropdown(!showBellDropdown);
                  if (!showBellDropdown) {
                    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
                  }
                }}
                className="relative p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-indigo-600 transition"
              >
                <span className="text-lg leading-none">🔔</span>
                {unreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center shadow animate-pulse">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showBellDropdown && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-40">
                  <div className="p-3.5 bg-slate-50 border-b flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">
                      Phản hồi từ Chuyên viên ({notifications.length})
                    </span>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-6">
                        Chưa có phản hồi mới nào
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <div key={n.id} className="p-3.5 hover:bg-indigo-50/40 transition">
                          <div className="flex justify-between items-center text-[11px] mb-1">
                            <span className="font-bold text-indigo-600">{n.senderName}</span>
                            <span className="text-slate-400">{n.time}</span>
                          </div>
                          <p className="text-xs text-slate-700 leading-relaxed">{n.content}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto p-5">
        {!currentTicket ? (
          <div className="bg-white rounded-3xl shadow-xl shadow-slate-900/5 border border-slate-200/80 p-6 sm:p-8 space-y-6">
            <div className="border-b border-slate-100 pb-4">
              <span className="inline-block px-3 py-1 rounded-full bg-indigo-100 text-indigo-700 text-xs font-bold mb-2">
                Hỗ trợ trực tuyến 24/7 • Tra cứu & Gửi hình ảnh trực tiếp
              </span>
              <h2 className="text-xl font-extrabold text-slate-900">
                Chọn lĩnh vực bạn cần tư vấn hoặc đặt câu hỏi bất kỳ
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Chọn danh mục lớn bên dưới để xem các mục hỗ trợ chi tiết, hoặc nhập tự do bất cứ câu hỏi nào bạn cần giải đáp.
              </p>
            </div>

            {/* BƯỚC 1: Chọn Danh mục lớn */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2">
                1. Chọn lĩnh vực hỗ trợ:
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                {SERVICE_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleSelectCategory(cat.id)}
                    className={`p-3 rounded-2xl border text-left transition ${
                      selectedCatId === cat.id
                        ? "border-indigo-600 bg-indigo-600 text-white shadow-md shadow-indigo-500/20"
                        : "bg-slate-50 border-slate-200 hover:bg-white text-slate-800"
                    }`}
                  >
                    <div className="text-xl mb-1">{cat.icon}</div>
                    <p className="text-xs font-extrabold leading-tight">{cat.name}</p>
                    <p
                      className={`text-[10px] mt-1 line-clamp-1 ${
                        selectedCatId === cat.id ? "text-indigo-100" : "text-slate-500"
                      }`}
                    >
                      {cat.desc}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* BƯỚC 2: Chọn Mục nhỏ thuộc danh mục đã chọn */}
            <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-100">
              <label className="block text-xs font-bold text-indigo-950 mb-2">
                2. Chọn mục nhỏ trong "{activeCategory.name}":
              </label>
              <div className="flex flex-wrap gap-2">
                {activeCategory.subTopics.map((sub, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSelectSubTopic(idx)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                      selectedSubIdx === idx
                        ? "bg-white text-indigo-700 border-2 border-indigo-600 shadow-sm"
                        : "bg-white/70 text-slate-700 border border-slate-200 hover:bg-white"
                    }`}
                  >
                    {sub.label}
                  </button>
                ))}
              </div>
            </div>

            {/* BƯỚC 3: Form thông tin & Câu hỏi */}
            <form onSubmit={handleStartConsultation} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Họ và tên của bạn *
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Số điện thoại liên hệ *
                  </label>
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Khu vực / Ghi chú thêm
                  </label>
                  <input
                    type="text"
                    value={contextInfo}
                    onChange={(e) => setContextInfo(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Tiêu đề yêu cầu *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nội dung câu hỏi chi tiết *
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Nhập câu hỏi của bạn (việc làm part-time, bệnh viện gần nhất, quán ăn ngon, thú cưng hoặc bất kỳ vấn đề gì)..."
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white font-bold py-3.5 rounded-2xl text-sm shadow-lg shadow-indigo-500/25 transition"
              >
                {loading ? "Đang kết nối chuyên viên..." : "Gửi yêu cầu & Nhận tư vấn trực tiếp →"}
              </button>
            </form>
          </div>
        ) : (
          <div className="bg-white rounded-3xl shadow-xl shadow-slate-900/5 border border-slate-200 flex flex-col h-[78vh] overflow-hidden">
            <div className="p-4 bg-gradient-to-r from-indigo-600 to-blue-600 text-white flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-300 animate-ping" />
                  <h2 className="font-bold text-sm truncate">{currentTicket.title}</h2>
                </div>
                <p className="text-xs text-indigo-100 mt-0.5 truncate">
                  Khách hàng: <strong>{customerName}</strong> ({customerPhone}) • {contextInfo}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveTicketId(null);
                  setCurrentTicket(null);
                  knownAgentMsgIdsRef.current = null;
                }}
                className="px-3 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold shrink-0 transition"
              >
                + Hỏi chủ đề khác
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50/60">
              {(currentTicket.messages || []).map((msg) => {
                const isCustomer = msg.sender === "USER";
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isCustomer ? "items-end" : "items-start"}`}
                  >
                    <span className="text-[11px] font-semibold text-slate-400 mb-1 px-1">
                      {isCustomer
                        ? `👤 ${customerName} (Bạn)`
                        : msg.sender === "BOT"
                        ? "🤖 Trợ lý AI Phân tích"
                        : "🎧 Chuyên viên Tư vấn"}
                    </span>
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
                        isCustomer
                          ? "bg-indigo-600 text-white rounded-tr-sm"
                          : "bg-white border border-slate-200 text-slate-800 rounded-tl-sm"
                      }`}
                    >
                      {renderMessageWithAttachment(msg.content, isCustomer)}
                    </div>
                  </div>
                );
              })}

              {currentTicket.status === "RESOLVED" && !reviewSubmitted && (
                <form
                  onSubmit={handleSendReview}
                  className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3 max-w-md mx-auto mt-4"
                >
                  <p className="text-xs font-extrabold text-emerald-900">
                    ✅ Chuyên viên đã hoàn tất tư vấn! Bạn hài lòng với hỗ trợ này chứ?
                  </p>
                  <div className="flex gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRatingStar(star)}
                        className={`text-xl ${
                          star <= ratingStar ? "text-amber-400" : "text-slate-300"
                        }`}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={ratingComment}
                    onChange={(e) => setRatingComment(e.target.value)}
                    className="w-full border border-emerald-300 bg-white rounded-xl px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 rounded-xl text-xs"
                  >
                    Gửi đánh giá dịch vụ
                  </button>
                </form>
              )}

              <div ref={chatEndRef} />
            </div>

            <form
              onSubmit={handleSendMessage}
              className="p-4 bg-white border-t border-slate-100 flex items-center gap-2.5"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Nhập câu hỏi hoặc yêu cầu gửi thêm hình ảnh/thông tin..."
                className="flex-1 border border-slate-300 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="submit"
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-2xl text-sm font-bold shadow-md shadow-indigo-500/20 transition"
              >
                Gửi tin
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}

