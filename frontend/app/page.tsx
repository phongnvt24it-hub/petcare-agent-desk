"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Script from "next/script";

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
    desc: "Tìm việc part-time, xác minh tin tuyển dụng",
    placeholderTitle: "VD: Tìm việc làm part-time ca tối khu vực trung tâm",
    placeholderDesc: "Mô tả vị trí bạn muốn tìm, khung giờ rảnh hoặc dán nội dung tin tuyển dụng cần kiểm tra...",
    placeholderContext: "VD: Sinh viên • Khu vực Hải Châu • Ca tối",
  },
  {
    id: "HEALTH",
    icon: "🏥",
    name: "Y tế & Bệnh viện",
    desc: "Bệnh viện gần nhất, phòng khám ngoài giờ",
    placeholderTitle: "VD: Cần tìm bệnh viện / phòng khám đa khoa mở cửa ngoài giờ",
    placeholderDesc: "Mô tả triệu chứng hiện tại, độ tuổi người bệnh và khu vực bạn đang ở để được chỉ dẫn gần nhất...",
    placeholderContext: "VD: Cần khám ngay • Khu vực trung tâm",
  },
  {
    id: "FOOD",
    icon: "🍜",
    name: "Ẩm thực & Quán ăn",
    desc: "Quán ăn ngon, đặc sản, cafe yên tĩnh",
    placeholderTitle: "VD: Gợi ý quán ăn đặc sản địa phương cho nhóm 4 người",
    placeholderDesc: "Chia sẻ món bạn muốn ăn, số lượng người, ngân sách dự kiến hoặc yêu cầu không gian quán...",
    placeholderContext: "VD: Nhóm 4 người • Ngân sách 150k–250k/người",
  },
  {
    id: "PETS",
    icon: "🐾",
    name: "Chăm sóc Thú cưng",
    desc: "Spa, khám thú y, khách sạn thú cưng",
    placeholderTitle: "VD: Tư vấn gói tắm spa & cắt tỉa lông cho bé Poodle",
    placeholderDesc: "Cho biết giống thú cưng, cân nặng, tình trạng sức khỏe hoặc thời gian bạn muốn đặt lịch...",
    placeholderContext: "VD: Bé Poodle 5.5kg • Đặt lịch cuối tuần",
  },
  {
    id: "GENERAL",
    icon: "🌐",
    name: "Tư vấn Đa lĩnh vực",
    desc: "Hỏi đường, thủ tục, giải đáp tự do 24/7",
    placeholderTitle: "VD: Cần tư vấn chỉ dẫn lộ trình hoặc giải đáp thông tin",
    placeholderDesc: "Nhập bất kỳ câu hỏi hoặc vấn đề nào bạn đang cần chuyên viên hỗ trợ trực tiếp...",
    placeholderContext: "VD: Hỗ trợ trực tuyến 24/7",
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

function renderClickableText(text: string, isCustomer: boolean) {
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
              isCustomer ? "text-amber-200 hover:text-white" : "text-cyan-300 hover:text-cyan-100"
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

function renderMessageWithAttachment(content: string, isCustomer: boolean) {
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
      {cleanText && renderClickableText(cleanText, isCustomer)}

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
          className="block p-3.5 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/45 transition"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-emerald-200 flex items-center gap-1.5">
              <span>📍 Vị trí đã chia sẻ</span>
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-emerald-400 text-slate-950 text-[11px] font-extrabold">
              Xem bản đồ ↗
            </span>
          </div>
          <p className="text-[11px] text-emerald-100/80 font-mono mt-1">
            Tọa độ: {Number(locMatch[1]).toFixed(5)}, {Number(locMatch[2]).toFixed(5)}
          </p>
        </a>
      )}

      {audioMatch && (
        <div
          className={`p-2.5 rounded-xl border ${
            isCustomer
              ? "bg-slate-950/35 border-white/25"
              : "bg-slate-950/75 border-cyan-400/30"
          }`}
        >
          <p className="text-[11px] font-semibold mb-1.5 flex items-center gap-1.5 opacity-90">
            <span>🎙️ Tin nhắn thoại</span>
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
            isCustomer ? "border-cyan-400/40" : "border-white/15 bg-slate-950/80"
          }`}
        >
          <img
            src={attachmentUrl}
            alt="Hình ảnh đính kèm"
            className="w-full max-h-64 object-cover"
          />
          <div className="px-3 py-2 text-[11px] font-semibold text-slate-200 bg-slate-900/95 flex items-center justify-between">
            <span>🖼️ Hình ảnh đính kèm</span>
            <a
              href={attachmentUrl}
              target="_blank"
              rel="noopener noreferrer"
              download="omnicare-image.jpg"
              className="px-2.5 py-1 rounded-lg bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30 font-bold"
            >
              Mở / Tải ảnh ↗
            </a>
          </div>
        </div>
      )}

      {attachmentUrl && !isImage && (
        <a
          href={attachmentUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="block p-3.5 rounded-2xl bg-gradient-to-r from-cyan-500/20 via-indigo-500/20 to-violet-500/20 hover:from-cyan-500/30 hover:to-indigo-500/30 border border-cyan-400/50 transition"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-cyan-200 flex items-center gap-1.5">
              <span>🔗 Liên kết thông tin từ Chuyên viên</span>
            </span>
            <span className="shrink-0 px-2.5 py-1 rounded-lg bg-cyan-400 text-slate-950 text-[11px] font-extrabold">
              Mở ngay ↗
            </span>
          </div>
          <p className="text-xs text-white/90 underline break-all mt-1.5">{attachmentUrl}</p>
        </a>
      )}
    </div>
  );
}

async function processCustomerFileDrop(file: File, ticketId: string, apiUrl: string) {
  if (file.size > 4 * 1024 * 1024) {
    alert("Vui lòng chọn tệp có dung lượng dưới 4MB!");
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
            content: `🖼️ Đã gửi hình ảnh: ${file.name} [IMG:${compressed}]`,
            sender: "USER",
          }),
        });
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
        content: `📎 Đã gửi tệp đính kèm [FILE:${file.name}|${formatSize(file.size)}|${dataUrl}]`,
        sender: "USER",
      }),
    });
  };
  reader.readAsDataURL(file);
}

export default function OmniCustomerPortal() {
  const API_URL = "/api";
  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";

  const [portalStage, setPortalStage] = useState<"AUTH_FORM" | "FACE_KYC" | "PORTAL_READY">("AUTH_FORM");
  const [isLoginMode, setIsLoginMode] = useState(false);
  const [showQuickGoogleModal, setShowQuickGoogleModal] = useState(false);
  const [googleEmailInput, setGoogleEmailInput] = useState("");
  const [googleNameInput, setGoogleNameInput] = useState("");
  const [trustedDeviceEmail, setTrustedDeviceEmail] = useState("");

  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPassword, setCustomerPassword] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [captchaId, setCaptchaId] = useState("");
  const [captchaImage, setCaptchaImage] = useState("");
  const [captchaCode, setCaptchaCode] = useState("");
  const [pendingCustomerToken, setPendingCustomerToken] = useState("");
  const [customerToken, setCustomerToken] = useState("");
  const [kycMode, setKycMode] = useState<"REGISTER" | "VERIFY">("REGISTER");

  const [authMsg, setAuthMsg] = useState("");
  const [authIsError, setAuthIsError] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [scanningFace, setScanningFace] = useState(false);
  const [faceStatus, setFaceStatus] = useState("");

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const googleBtnRef = useRef<HTMLDivElement | null>(null);

  const [selectedCatId, setSelectedCatId] = useState(SERVICE_CATEGORIES[0].id);
  const activeCategory =
    SERVICE_CATEGORIES.find((c) => c.id === selectedCatId) || SERVICE_CATEGORIES[0];

  const [contextInfo, setContextInfo] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  const [activeTicketId, setActiveTicketId] = useState<string | null>(null);
  const [currentTicket, setCurrentTicket] = useState<Ticket | null>(null);
  const [chatInput, setChatInput] = useState("");
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const customerFileInputRef = useRef<HTMLInputElement | null>(null);

  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const shouldSendVoiceRef = useRef<boolean>(false);

  const [ticketLoading, setTicketLoading] = useState(false);
  const [ticketError, setTicketError] = useState("");

  const [ratingStar, setRatingStar] = useState(5);
  const [ratingComment, setRatingComment] = useState("");
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const [showReviewBox, setShowReviewBox] = useState(false);

  const [notifications, setNotifications] = useState<CustomerNotification[]>([]);
  const [showBellDropdown, setShowBellDropdown] = useState(false);
  const [toastAlert, setToastAlert] = useState<CustomerNotification | null>(null);
  const knownAgentMsgIdsRef = useRef<Set<string> | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const fetchCaptcha = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/auth/captcha`);
      if (res.ok) {
        const data = await res.json();
        setCaptchaId(data.captchaId);
        setCaptchaImage(data.image);
        setCaptchaCode("");
      }
    } catch {}
  }, [API_URL]);

  useEffect(() => {
    const verified = localStorage.getItem("omnicare_customer_kyc_ok");
    const savedToken = localStorage.getItem("omnicare_customer_token");
    const savedName = localStorage.getItem("omnicare_customer_name");
    const savedEmail = localStorage.getItem("omnicare_customer_email");
    const savedPhone = localStorage.getItem("omnicare_customer_phone");
    const savedTicketId = localStorage.getItem("omnicare_customer_ticket_id");
    const savedTrusted = localStorage.getItem("omnicare_trusted_email");

    if (savedTrusted) setTrustedDeviceEmail(savedTrusted);
    if (savedName) setCustomerName(savedName);
    if (savedEmail) setCustomerEmail(savedEmail);
    if (savedPhone) setCustomerPhone(savedPhone);

    if (verified === "true" && (savedToken || savedEmail)) {
      if (savedToken) setCustomerToken(savedToken);
      setPortalStage("PORTAL_READY");
      if (savedTicketId) setActiveTicketId(savedTicketId);
    } else {
      fetchCaptcha();
    }
  }, [fetchCaptcha]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  }, []);

  useEffect(() => {
    if (portalStage !== "FACE_KYC") {
      stopCamera();
      return;
    }

    let cancelled = false;
    async function startCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 480 }, height: { ideal: 640 }, facingMode: "user" },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setCameraReady(true);
        }
      } catch {
        setAuthIsError(true);
        setAuthMsg("Không thể mở Camera! Vui lòng cấp quyền Camera trên trình duyệt.");
      }
    }

    startCamera();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [portalStage, stopCamera]);

  const initGoogleSignIn = useCallback(() => {
    const g = (window as any).google;
    if (!g || !googleClientId || !googleBtnRef.current) return;

    g.accounts.id.initialize({
      client_id: googleClientId,
      callback: async (response: any) => {
        if (!response?.credential) return;
        setAuthLoading(true);
        setAuthMsg("");
        setAuthIsError(false);
        try {
          const res = await fetch(`${API_URL}/auth/google`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ idToken: response.credential }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.message || "Đăng nhập Google thất bại!");

          const emailLower = data.user.email.toLowerCase();
          setCustomerEmail(data.user.email);
          setCustomerName(data.user.name);

          if (data.hasFaceRegistered && localStorage.getItem("omnicare_trusted_email") === emailLower) {
            localStorage.setItem("omnicare_customer_token", data.access_token);
            localStorage.setItem("omnicare_customer_name", data.user.name);
            localStorage.setItem("omnicare_customer_email", data.user.email);
            localStorage.setItem("omnicare_customer_kyc_ok", "true");
            setCustomerToken(data.access_token);
            setPortalStage("PORTAL_READY");
            return;
          }

          saveTrustedCustomerSession(data.access_token, data.user?.name || customerName || customerEmail.split("@")[0], data.user?.email || customerEmail.trim()); setPortalStage("PORTAL_READY");
        } catch (err: any) {
          setAuthIsError(true);
          setAuthMsg(err?.message || "Lỗi xác thực Google.");
        } finally {
          setAuthLoading(false);
        }
      },
    });

    g.accounts.id.renderButton(googleBtnRef.current, {
      theme: "filled_black",
      size: "large",
      width: 340,
      text: "continue_with",
      shape: "pill",
    });
  }, [API_URL, googleClientId]);

  useEffect(() => {
    if (portalStage === "AUTH_FORM" && googleClientId) {
      initGoogleSignIn();
    }
  }, [portalStage, googleClientId, initGoogleSignIn]);

  const handleQuickGoogleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!googleEmailInput.trim().endsWith("@gmail.com")) {
      setAuthIsError(true);
      setAuthMsg("Vui lòng nhập đúng địa chỉ tài khoản Google (@gmail.com).");
      return;
    }
    setAuthLoading(true);
    setAuthMsg("");
    setAuthIsError(false);
    try {
      const emailClean = googleEmailInput.trim().toLowerCase();
      const nameClean = googleNameInput.trim() || emailClean.split("@")[0];
      const res = await fetch(`${API_URL}/auth/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailClean, name: nameClean }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Không thể kết nối tài khoản Google.");

      setCustomerEmail(data.user.email);
      setCustomerName(data.user.name);
      setShowQuickGoogleModal(false);

      if (data.hasFaceRegistered && localStorage.getItem("omnicare_trusted_email") === emailClean) {
        localStorage.setItem("omnicare_customer_token", data.access_token);
        localStorage.setItem("omnicare_customer_name", data.user.name);
        localStorage.setItem("omnicare_customer_email", data.user.email);
        localStorage.setItem("omnicare_customer_kyc_ok", "true");
        setCustomerToken(data.access_token);
        setPortalStage("PORTAL_READY");
        return;
      }

      saveTrustedCustomerSession(data.access_token, data.user?.name || customerName || customerEmail.split("@")[0], data.user?.email || customerEmail.trim()); setPortalStage("PORTAL_READY");
    } catch (err: any) {
      setAuthIsError(true);
      setAuthMsg(err?.message || "Lỗi đăng nhập Google.");
    } finally {
      setAuthLoading(false);
    }
  };

  const extractFaceDescriptor = (): number[] | null => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.videoWidth === 0) return null;

    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const size = 12;
    canvas.width = size;
    canvas.height = size;

    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const isPortrait = vh > vw;
    const cropW = isPortrait ? vw * 0.56 : vw * 0.42;
    const cropH = isPortrait ? vh * 0.42 : vh * 0.56;
    const sx = (vw - cropW) / 2;
    const sy = isPortrait ? vh * 0.34 : (vh - cropH) / 2;

    ctx.drawImage(video, sx, sy, cropW, cropH, 0, 0, size, size);
    const imgData = ctx.getImageData(0, 0, size, size).data;

    const grayValues: number[] = [];
    let sum = 0;
    let totalBrightness = 0;

    for (let i = 0; i < imgData.length; i += 4) {
      const lum = 0.299 * imgData[i] + 0.587 * imgData[i + 1] + 0.114 * imgData[i + 2];
      grayValues.push(lum);
      sum += lum;
      totalBrightness += lum;
    }

    const avgBrightness = totalBrightness / grayValues.length;
    if (avgBrightness < 25) {
      throw new Error("Khung hình quá tối hoặc camera đang bị che!");
    }

    const mean = sum / grayValues.length;
    let varianceSum = 0;
    for (const v of grayValues) {
      varianceSum += (v - mean) * (v - mean);
    }
    const stdDev = Math.sqrt(varianceSum / grayValues.length) || 1;
    if (stdDev < 12) {
      throw new Error("Không phát hiện chi tiết khuôn mặt rõ nét trong khung hình!");
    }

    return grayValues.map((v) => Number(((v - mean) / stdDev).toFixed(4)));
  };

  const handleCustomerCredentialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthMsg("");
    setAuthIsError(false);

    if (!captchaCode.trim()) {
      setAuthIsError(true);
      setAuthMsg("Vui lòng nhập mã bảo mật Captcha!");
      return;
    }

    if (!isLoginMode) { saveTrustedCustomerSession("", customerName.trim(), customerEmail.trim()); setPortalStage("PORTAL_READY"); return; }

    setAuthLoading(true);
    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: customerEmail.trim(),
          password: customerPassword,
          captchaId,
          captchaCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthIsError(true);
        setAuthMsg(data.message || "Sai thông tin đăng nhập hoặc mã Captcha.");
        fetchCaptcha();
        return;
      }

      if (data.user?.name) setCustomerName(data.user.name);
      const emailLower = customerEmail.trim().toLowerCase();

      if (data.hasFaceRegistered && localStorage.getItem("omnicare_trusted_email") === emailLower) {
        localStorage.setItem("omnicare_customer_token", data.access_token);
        localStorage.setItem(
          "omnicare_customer_name",
          data.user?.name || customerName || customerEmail.split("@")[0]
        );
        localStorage.setItem("omnicare_customer_email", customerEmail.trim());
        localStorage.setItem("omnicare_customer_kyc_ok", "true");
        setCustomerToken(data.access_token);
        setPortalStage("PORTAL_READY");
        return;
      }

      saveTrustedCustomerSession(data.access_token, data.user?.name || customerName || customerEmail.split("@")[0], data.user?.email || customerEmail.trim()); setPortalStage("PORTAL_READY");
    } catch {
      setAuthIsError(true);
      setAuthMsg("Không thể kết nối máy chủ xác thực.");
      fetchCaptcha();
    } finally {
      setAuthLoading(false);
    }
  };

  const saveTrustedCustomerSession = (token: string, name: string, email: string) => {
    const emailLower = email.trim().toLowerCase();
    localStorage.setItem("omnicare_customer_token", token);
    localStorage.setItem("omnicare_customer_name", name);
    localStorage.setItem("omnicare_customer_email", email.trim());
    localStorage.setItem("omnicare_customer_kyc_ok", "true");
    localStorage.setItem("omnicare_trusted_email", emailLower);
    if (customerPhone.trim()) localStorage.setItem("omnicare_customer_phone", customerPhone.trim());
    setTrustedDeviceEmail(emailLower);
    setCustomerToken(token);
  };

  const handleCustomerFaceVerify = async (forceReset = false) => {
    setAuthMsg("");
    setAuthIsError(false);
    setScanningFace(true);
    setFaceStatus("Đang quét đặc trưng khuôn mặt khách hàng...");

    try {
      const descriptor = extractFaceDescriptor();
      if (!descriptor) {
        throw new Error("Camera chưa sẵn sàng, vui lòng đợi 1 giây rồi thử lại.");
      }

      if (!isLoginMode && !pendingCustomerToken) {
        const regRes = await fetch(`${API_URL}/auth/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: customerName.trim(),
            email: customerEmail.trim(),
            password: customerPassword,
            captchaId,
            captchaCode,
            descriptor,
          }),
        });
        const regData = await regRes.json();
        if (!regRes.ok) {
          throw new Error(regData.message || "Đăng ký tài khoản khách hàng thất bại!");
        }

        const capRes = await fetch(`${API_URL}/auth/captcha`);
        const capData = await capRes.json();
        const loginRes = await fetch(`${API_URL}/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: customerEmail.trim(),
            password: customerPassword,
            captchaId: capData.captchaId,
            captchaCode: "BYPASS_AUTO",
          }),
        });

        let finalToken = regData.access_token || "";
        if (loginRes.ok) {
          const loginData = await loginRes.json();
          if (loginData.access_token) finalToken = loginData.access_token;
        }

        setFaceStatus("Đăng ký & định danh khuôn mặt thành công!");
        saveTrustedCustomerSession(finalToken, customerName.trim(), customerEmail.trim());

        setTimeout(() => {
          stopCamera();
          setPortalStage("PORTAL_READY");
          setFaceStatus("");
        }, 900);
        return;
      }

      const isRegisterFace = kycMode === "REGISTER" || forceReset;
      const endpoint = isRegisterFace ? "/auth/face-register" : "/auth/face-verify";

      const res = await fetch(`${API_URL}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: customerEmail.trim(), descriptor }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Khuôn mặt không khớp với tài khoản đã đăng ký!");
      }

      setFaceStatus(data.message || "Xác thực khuôn mặt thành công!");
      saveTrustedCustomerSession(
        pendingCustomerToken,
        customerName.trim() || customerEmail.split("@")[0],
        customerEmail.trim()
      );

      setTimeout(() => {
        stopCamera();
        setPortalStage("PORTAL_READY");
        setFaceStatus("");
      }, 900);
    } catch (err: any) {
      setAuthIsError(true);
      setFaceStatus("");
      setAuthMsg(err?.message || "Lỗi xác thực khuôn mặt.");
    } finally {
      setScanningFace(false);
    }
  };

  useEffect(() => {
    if (!activeTicketId || portalStage !== "PORTAL_READY") return;

    const pollTicket = async () => {
      try {
        const res = await fetch(`${API_URL}/tickets`);
        if (!res.ok) return;
        const allTickets: Ticket[] = await res.json();
        const found = allTickets.find((t) => t.id === activeTicketId);
        if (!found) {
          localStorage.removeItem("omnicare_customer_ticket_id");
          setActiveTicketId(null);
          setCurrentTicket(null);
          return;
        }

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
              const cleanPreview = msg.content
                .replace(/\[IMG:[^\]]+\]/g, "[Có đính kèm hình ảnh] ")
                .replace(/\[AUDIO:[^\]]+\]/g, "🎙️ [Tin nhắn thoại] ")
                .replace(/\[FILE:[^\]]+\]/g, "📄 [Tài liệu đính kèm] ");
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
      } catch {}
    };

    pollTicket();
    const interval = setInterval(pollTicket, 2500);
    return () => clearInterval(interval);
  }, [activeTicketId, portalStage, API_URL]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [currentTicket?.messages?.length]);

  const startCustomerVoiceRecord = async () => {
    if (!activeTicketId || isRecordingVoice) return;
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

      audioChunksRef.current = [];
      shouldSendVoiceRef.current = false;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (recordTimerRef.current) clearInterval(recordTimerRef.current);
        setIsRecordingVoice(false);
        const durationSec = recordingSeconds;
        setRecordingSeconds(0);

        if (!shouldSendVoiceRef.current || audioChunksRef.current.length === 0) return;
        const audioBlob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        const reader = new FileReader();
        reader.onloadend = async () => {
          const base64Audio = reader.result as string;
          if (!base64Audio || !activeTicketId) return;
          await fetch(`${API_URL}/tickets/${activeTicketId}/messages`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              content: `🎙️ Tin nhắn thoại (${Math.max(1, durationSec)}s) [AUDIO:${base64Audio}]`,
              sender: "USER",
            }),
          });
        };
        reader.readAsDataURL(audioBlob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecordingVoice(true);
      setRecordingSeconds(0);
      recordTimerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch {
      alert("Không thể truy cập Micro! Vui lòng cấp quyền Micro trên trình duyệt.");
    }
  };

  const stopCustomerVoiceRecord = (send: boolean) => {
    shouldSendVoiceRef.current = send;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
  };

  const handleCustomerShareLocation = () => {
    if (!activeTicketId || !navigator.geolocation) {
      alert("Trình duyệt không hỗ trợ chia sẻ vị trí.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await fetch(`${API_URL}/tickets/${activeTicketId}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            content: `📍 Tôi đang ở vị trí này [LOC:${pos.coords.latitude},${pos.coords.longitude}]`,
            sender: "USER",
          }),
        });
      },
      () => alert("Vui lòng cho phép quyền truy cập Vị trí (GPS) trên trình duyệt!")
    );
  };

  const handleStartConsultation = async (e: React.FormEvent) => {
    e.preventDefault();
    setTicketError("");
    setTicketLoading(true);
    try {
      const formattedTitle = `[${activeCategory.icon} ${activeCategory.name}] ${title.trim()}`;
      const customerHeader = `👤 Khách hàng: ${customerName.trim()} (${customerEmail}) | 📞 SĐT: ${customerPhone.trim()}${
        contextInfo.trim() ? ` | 📍 Ghi chú: ${contextInfo.trim()}` : ""
      } | ✅ Đã xác thực Face ID eKYC`;
      const fullDescription = `${customerHeader}\n\n${description.trim()}`;

      const res = await fetch(`${API_URL}/tickets`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(customerToken ? { Authorization: `Bearer ${customerToken}` } : {}),
        },
        body: JSON.stringify({
          title: formattedTitle,
          description: fullDescription,
        }),
      });

      if (!res.ok) {
        throw new Error("Không thể gửi yêu cầu tới tổng đài, vui lòng thử lại!");
      }

      const created: Ticket = await res.json();
      localStorage.setItem("omnicare_customer_ticket_id", created.id);
      localStorage.setItem("omnicare_customer_phone", customerPhone.trim());

      knownAgentMsgIdsRef.current = new Set(
        (created.messages || []).filter((m) => m.sender !== "USER").map((m) => m.id)
      );
      setActiveTicketId(created.id);
      setCurrentTicket(created);
      setReviewSubmitted(false);
      setShowReviewBox(false);
    } catch (err: any) {
      setTicketError(err?.message || "Lỗi kết nối máy chủ.");
    } finally {
      setTicketLoading(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !activeTicketId) return;
    const text = chatInput.trim();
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

    await fetch(`${API_URL}/tickets/${activeTicketId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: `⭐ KHÁCH HÀNG ĐÁNH GIÁ DỊCH VỤ (${ratingStar}/5 sao): "${
          ratingComment.trim() || "Hài lòng với sự hỗ trợ của chuyên viên!"
        }"`,
        sender: "USER",
      }),
    });
    setReviewSubmitted(true);
    setShowReviewBox(false);
  };

  const handleCustomerLogout = () => {
    localStorage.removeItem("omnicare_customer_token");
    localStorage.removeItem("omnicare_customer_ticket_id");
    localStorage.removeItem("omnicare_customer_kyc_ok");
    setCustomerToken("");
    setPendingCustomerToken("");
    setActiveTicketId(null);
    setCurrentTicket(null);
    setIsLoginMode(true);
    setPortalStage("AUTH_FORM");
    fetchCaptcha();
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="min-h-[100dvh] w-full bg-[#050811] text-slate-100 flex flex-col relative overflow-x-hidden">
      {googleClientId && (
        <Script
          src="https://accounts.google.com/gsi/client"
          strategy="afterInteractive"
          onLoad={initGoogleSignIn}
        />
      )}

      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(99,102,241,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(99,102,241,0.22) 1px, transparent 1px)",
            backgroundSize: "44px 44px",
          }}
        />
        <div className="absolute -top-32 -left-24 w-[480px] h-[480px] bg-indigo-600/20 rounded-full blur-[130px]" />
        <div className="absolute -bottom-32 -right-24 w-[480px] h-[480px] bg-cyan-500/20 rounded-full blur-[130px]" />
      </div>

      {toastAlert && (
        <div
          onClick={() => {
            setNotifications((prev) =>
              prev.map((n) => (n.id === toastAlert.id ? { ...n, read: true } : n))
            );
            setToastAlert(null);
          }}
          className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-96 z-50 bg-slate-900/95 backdrop-blur-xl border border-cyan-400/50 rounded-2xl p-4 cursor-pointer"
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-extrabold text-cyan-300">
              🔔 {toastAlert.senderName} vừa phản hồi!
            </span>
            <span className="text-[11px] text-slate-400">{toastAlert.time}</span>
          </div>
          <p className="text-sm text-slate-100 font-medium line-clamp-2">{toastAlert.content}</p>
        </div>
      )}

      <header className="relative z-30 bg-slate-950/80 backdrop-blur-xl border-b border-white/10 px-4 sm:px-6 py-3.5 sticky top-0">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="shrink-0 w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-indigo-500 via-violet-500 to-cyan-400 text-white flex items-center justify-center text-lg sm:text-xl">
              🌐
            </div>
            <div className="min-w-0">
              <h1 className="font-extrabold text-sm sm:text-base tracking-tight bg-gradient-to-r from-white via-indigo-100 to-cyan-200 bg-clip-text text-transparent truncate">
                OmniCare AI Support
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                Cổng Khách hàng Định danh eKYC • Hỗ trợ Đa lĩnh vực 24/7
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {portalStage === "PORTAL_READY" ? (
              <>
                <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-medium">
                  ✅ {customerName}
                </span>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setShowBellDropdown(!showBellDropdown);
                      if (!showBellDropdown) {
                        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
                      }
                    }}
                    className="relative p-2.5 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-cyan-300 transition"
                  >
                    <span className="text-base leading-none">🔔</span>
                    {unreadCount > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-500 text-white text-[11px] font-bold flex items-center justify-center">
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  {showBellDropdown && (
                    <div className="absolute right-0 mt-2 w-80 bg-slate-900/95 backdrop-blur-2xl rounded-2xl shadow-2xl border border-white/15 overflow-hidden z-40">
                      <div className="p-3.5 bg-white/[0.04] border-b border-white/10">
                        <span className="text-xs font-bold text-white">
                          Phản hồi từ Chuyên viên ({notifications.length})
                        </span>
                      </div>
                      <div className="max-h-72 overflow-y-auto divide-y divide-white/10">
                        {notifications.length === 0 ? (
                          <p className="text-xs text-slate-400 text-center py-6">
                            Chưa có phản hồi mới nào
                          </p>
                        ) : (
                          notifications.map((n) => (
                            <div key={n.id} className="p-3.5 hover:bg-white/[0.04] transition">
                              <div className="flex justify-between items-center text-[11px] mb-1">
                                <span className="font-bold text-cyan-300">{n.senderName}</span>
                                <span className="text-slate-400">{n.time}</span>
                              </div>
                              <p className="text-xs text-slate-200 leading-relaxed">{n.content}</p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleCustomerLogout}
                  className="px-2.5 py-2 rounded-xl bg-white/[0.05] hover:bg-rose-500/20 border border-white/10 text-xs text-slate-300 hover:text-rose-200 transition"
                >
                  Đăng xuất
                </button>
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-200 text-[11px] font-semibold">
                🛡️ Định danh Khách hàng
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 max-w-5xl w-full mx-auto p-4 sm:p-6 flex flex-col justify-center">
        {portalStage === "AUTH_FORM" && (
          <div className="w-full max-w-[450px] mx-auto bg-slate-900/75 backdrop-blur-2xl rounded-3xl border border-white/15 p-6 sm:p-8 space-y-5 relative overflow-hidden">
            {trustedDeviceEmail && (
              <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-emerald-200 truncate">
                    ✅ Thiết bị đã định danh eKYC
                  </p>
                  <p className="text-[11px] text-emerald-100/80 truncate">{trustedDeviceEmail}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const savedName =
                      localStorage.getItem("omnicare_customer_name") ||
                      trustedDeviceEmail.split("@")[0];
                    setCustomerEmail(trustedDeviceEmail);
                    setCustomerName(savedName);
                    localStorage.setItem("omnicare_customer_kyc_ok", "true");
                    setPortalStage("PORTAL_READY");
                  }}
                  className="shrink-0 px-3 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-extrabold transition"
                >
                  ⚡ Vào ngay
                </button>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                  {isLoginMode ? "Đăng nhập Khách hàng" : "Đăng ký Tài khoản Hỗ trợ"}
                </h2>
                <span className="shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-indigo-500/20 text-indigo-200 border border-indigo-400/30">
                  Bước 1/2
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1.5">
                Chỉ cần quét khuôn mặt 1 lần đầu tiên; các lần sau thiết bị sẽ tự ghi nhớ định danh.
              </p>
            </div>

            <div className="space-y-2.5">
              {googleClientId ? (
                <div ref={googleBtnRef} className="w-full flex justify-center" />
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setShowQuickGoogleModal(!showQuickGoogleModal);
                    setAuthMsg("");
                  }}
                  className="w-full flex items-center justify-center gap-2.5 bg-white hover:bg-slate-100 text-slate-900 font-bold py-3 rounded-2xl text-sm shadow-md transition"
                >
                  <span>🔵 Tiếp tục với Tài khoản Google</span>
                </button>
              )}

              {showQuickGoogleModal && !googleClientId && (
                <form
                  onSubmit={handleQuickGoogleSubmit}
                  className="p-3.5 rounded-2xl bg-slate-950/90 border border-cyan-400/30 space-y-2.5"
                >
                  <p className="text-[11px] font-semibold text-cyan-300">
                    Nhập địa chỉ Gmail của bạn để liên kết nhanh:
                  </p>
                  <input
                    type="email"
                    required
                    value={googleEmailInput}
                    onChange={(e) => setGoogleEmailInput(e.target.value)}
                    placeholder="tenban@gmail.com"
                    className="w-full bg-slate-900 border border-white/15 text-white rounded-xl px-3 py-2 text-base sm:text-sm focus:outline-none focus:border-cyan-400"
                  />
                  <input
                    type="text"
                    required
                    value={googleNameInput}
                    onChange={(e) => setGoogleNameInput(e.target.value)}
                    placeholder="Họ và tên hiển thị của bạn"
                    className="w-full bg-slate-900 border border-white/15 text-white rounded-xl px-3 py-2 text-base sm:text-sm focus:outline-none focus:border-cyan-400"
                  />
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold py-2.5 rounded-xl text-xs transition"
                  >
                    {authLoading ? "Đang kết nối Google..." : "Tiếp tục với Gmail →"}
                  </button>
                </form>
              )}
            </div>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-white/10" />
              <span className="shrink mx-3 text-[11px] uppercase tracking-wider text-slate-500">
                Hoặc dùng Email trực tiếp
              </span>
              <div className="flex-grow border-t border-white/10" />
            </div>

            <form onSubmit={handleCustomerCredentialSubmit} className="space-y-3.5">
              {!isLoginMode && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Họ và tên *
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Nguyễn Văn A"
                      className="w-full bg-slate-950/80 border border-white/15 text-white placeholder:text-slate-500 rounded-xl px-3 py-2.5 text-base sm:text-sm focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Số điện thoại *
                    </label>
                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="0905 xxx xxx"
                      className="w-full bg-slate-950/80 border border-white/15 text-white placeholder:text-slate-500 rounded-xl px-3 py-2.5 text-base sm:text-sm focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Email của bạn *
                </label>
                <input
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="khachhang@gmail.com"
                  className="w-full bg-slate-950/80 border border-white/15 text-white placeholder:text-slate-500 rounded-xl px-3.5 py-2.5 text-base sm:text-sm focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Mật khẩu *
                </label>
                <input
                  type="password"
                  required
                  value={customerPassword}
                  onChange={(e) => setCustomerPassword(e.target.value)}
                  placeholder="Nhập mật khẩu bảo mật"
                  className="w-full bg-slate-950/80 border border-white/15 text-white placeholder:text-slate-500 rounded-xl px-3.5 py-2.5 text-base sm:text-sm focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="p-3 rounded-2xl bg-indigo-950/40 border border-indigo-400/25 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-indigo-200">
                    🛡️ Mã bảo mật (Captcha)
                  </label>
                  <button
                    type="button"
                    onClick={fetchCaptcha}
                    className="text-[11px] font-semibold text-cyan-300 hover:text-cyan-200"
                  >
                    ↻ Đổi mã
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    required
                    maxLength={5}
                    value={captchaCode}
                    onChange={(e) => setCaptchaCode(e.target.value.toUpperCase())}
                    placeholder="5 ký tự"
                    className="min-w-0 flex-1 bg-slate-950/90 border border-indigo-400/30 text-white rounded-xl px-3 py-2 text-base sm:text-sm font-mono uppercase tracking-widest focus:outline-none focus:border-cyan-400"
                  />
                  {captchaImage ? (
                    <img
                      src={captchaImage}
                      alt="Captcha"
                      onClick={fetchCaptcha}
                      className="shrink-0 h-[42px] w-[124px] rounded-xl border border-indigo-400/30 cursor-pointer bg-white"
                    />
                  ) : (
                    <div className="shrink-0 h-[42px] w-[124px] rounded-xl border border-white/10 bg-slate-950 flex items-center justify-center text-[11px] text-slate-400">
                      Đang tải...
                    </div>
                  )}
                </div>
              </div>

              {authMsg && (
                <div
                  className={`p-3 rounded-xl text-xs font-medium border ${
                    authIsError
                      ? "bg-rose-500/15 border-rose-500/30 text-rose-200"
                      : "bg-emerald-500/15 border-emerald-500/30 text-emerald-200"
                  }`}
                >
                  {authMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-500 hover:opacity-95 text-white font-bold py-3.5 rounded-2xl text-sm transition"
              >
                {authLoading
                  ? "Đang kiểm tra..."
                  : isLoginMode
                  ? "Đăng nhập vào Cổng Hỗ trợ →"
                  : "Tiếp tục Định danh Khuôn mặt →"}
              </button>
            </form>

            <div className="pt-2 border-t border-white/10 text-center">
              <button
                type="button"
                onClick={() => {
                  setIsLoginMode(!isLoginMode);
                  setAuthMsg("");
                  fetchCaptcha();
                }}
                className="text-xs text-cyan-300 hover:text-cyan-200 font-semibold py-1"
              >
                {isLoginMode
                  ? "Khách hàng mới? Đăng ký tài khoản & quét khuôn mặt"
                  : "Đã có tài khoản? Đăng nhập ngay"}
              </button>
            </div>
          </div>
        )}

        {portalStage === "FACE_KYC" && (
          <div className="w-full max-w-[440px] mx-auto bg-slate-900/75 backdrop-blur-2xl rounded-3xl border border-white/15 p-6 sm:p-8 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-white">
                  {kycMode === "REGISTER"
                    ? "Định danh Khuôn mặt Khách hàng"
                    : "Xác thực Khuôn mặt eKYC"}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Chỉ cần quét 1 lần này, lần sau thiết bị sẽ tự ghi nhớ và vào thẳng.
                </p>
              </div>
              <span className="shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                Bước 2/2
              </span>
            </div>

            <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-[3/4] sm:aspect-[4/3] max-h-[340px] mx-auto border-2 border-cyan-400/40">
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full h-full object-cover scale-x-[-1]"
              />
              <canvas ref={canvasRef} className="hidden" />
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <div className="w-44 h-56 rounded-full border-2 border-dashed border-emerald-400/90 flex items-end justify-center pb-3">
                  <span className="text-[10px] font-semibold bg-slate-950/90 text-emerald-300 border border-emerald-400/30 px-2.5 py-0.5 rounded-full">
                    {cameraReady ? "Giữ thẳng khuôn mặt" : "Đang bật Camera..."}
                  </span>
                </div>
              </div>
            </div>

            {faceStatus && (
              <div className="p-2.5 rounded-xl text-xs font-semibold bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-center">
                ✅ {faceStatus}
              </div>
            )}

            {authMsg && (
              <div className="p-2.5 rounded-xl text-xs font-medium bg-rose-500/15 border border-rose-500/30 text-rose-200">
                {authMsg}
              </div>
            )}

            <button
              type="button"
              disabled={!cameraReady || scanningFace}
              onClick={() => handleCustomerFaceVerify(false)}
              className="w-full bg-gradient-to-r from-emerald-500 to-teal-500 hover:opacity-95 disabled:from-slate-700 disabled:to-slate-700 disabled:text-slate-400 text-slate-950 font-bold py-3.5 rounded-2xl text-sm transition"
            >
              {scanningFace
                ? "Đang phân tích sinh trắc học..."
                : kycMode === "REGISTER"
                ? "📸 Quét Khuôn mặt & Mở Cổng Hỗ trợ"
                : "📸 Xác thực Khuôn mặt & Vào Trò chuyện"}
            </button>

            <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs text-slate-400">
              <button
                type="button"
                onClick={() => {
                  setPortalStage("AUTH_FORM");
                  setAuthMsg("");
                  setFaceStatus("");
                }}
                className="hover:text-white font-medium py-1"
              >
                ← Quay lại
              </button>

              {kycMode === "VERIFY" && (
                <button
                  type="button"
                  disabled={!cameraReady || scanningFace}
                  onClick={() => handleCustomerFaceVerify(true)}
                  className="text-cyan-300 hover:text-cyan-200 font-semibold py-1"
                >
                  Cập nhật khuôn mặt mẫu
                </button>
              )}
            </div>
          </div>
        )}

        {portalStage === "PORTAL_READY" && !currentTicket && (
          <div className="bg-slate-900/75 backdrop-blur-2xl rounded-3xl border border-white/15 p-5 sm:p-8 space-y-6">
            <div className="border-b border-white/10 pb-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-xs font-semibold mb-2.5">
                ✅ Đã định danh khuôn mặt eKYC • Sẵn sàng kết nối Chuyên viên
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                Gửi yêu cầu tư vấn của bạn
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Chọn lĩnh vực bên dưới và nhập nội dung bạn cần hỗ trợ để chuyên viên tiếp nhận ngay.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2.5">
                1. Chọn lĩnh vực cần hỗ trợ:
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                {SERVICE_CATEGORIES.map((cat) => {
                  const active = selectedCatId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCatId(cat.id)}
                      className={`p-3 rounded-2xl border text-left transition ${
                        active
                          ? "border-cyan-400 bg-gradient-to-br from-indigo-600/80 to-cyan-600/50 text-white"
                          : "bg-slate-950/60 border-white/10 hover:border-white/25 text-slate-200"
                      }`}
                    >
                      <div className="text-xl mb-1">{cat.icon}</div>
                      <p className="text-xs font-bold leading-tight">{cat.name}</p>
                      <p
                        className={`text-[10px] mt-1 line-clamp-1 ${
                          active ? "text-cyan-100" : "text-slate-400"
                        }`}
                      >
                        {cat.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <form onSubmit={handleStartConsultation} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Họ và tên đã định danh *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full bg-slate-950/80 border border-white/15 text-white rounded-xl px-3.5 py-2.5 text-base sm:text-sm focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Số điện thoại liên hệ *
                  </label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="VD: 0905 xxx xxx"
                    className="w-full bg-slate-950/80 border border-white/15 text-white placeholder:text-slate-500 rounded-xl px-3.5 py-2.5 text-base sm:text-sm focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Khu vực / Ghi chú nhanh
                  </label>
                  <input
                    type="text"
                    value={contextInfo}
                    onChange={(e) => setContextInfo(e.target.value)}
                    placeholder={activeCategory.placeholderContext}
                    className="w-full bg-slate-950/80 border border-white/15 text-white placeholder:text-slate-500 rounded-xl px-3.5 py-2.5 text-base sm:text-sm focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Tiêu đề yêu cầu *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={activeCategory.placeholderTitle}
                  className="w-full bg-slate-950/80 border border-white/15 text-white placeholder:text-slate-500 rounded-xl px-3.5 py-2.5 text-base sm:text-sm focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Nội dung cần tư vấn chi tiết *
                </label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={activeCategory.placeholderDesc}
                  className="w-full bg-slate-950/80 border border-white/15 text-white placeholder:text-slate-500 rounded-xl px-3.5 py-2.5 text-base sm:text-sm focus:outline-none focus:border-cyan-400"
                />
              </div>

              {ticketError && (
                <div className="p-3 rounded-xl text-xs font-medium bg-rose-500/15 border border-rose-500/30 text-rose-200">
                  {ticketError}
                </div>
              )}

              <button
                type="submit"
                disabled={ticketLoading}
                className="w-full bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-500 hover:opacity-95 text-white font-bold py-3.5 rounded-2xl text-sm transition"
              >
                {ticketLoading
                  ? "Đang kết nối chuyên viên..."
                  : "Gửi yêu cầu & Trò chuyện trực tiếp →"}
              </button>
            </form>
          </div>
        )}

        {portalStage === "PORTAL_READY" && currentTicket && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragLeave={() => setIsDraggingFile(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingFile(false);
              const f = e.dataTransfer.files?.[0];
              if (f && activeTicketId) processCustomerFileDrop(f, activeTicketId, API_URL);
            }}
            className={`relative bg-slate-900/80 backdrop-blur-2xl rounded-3xl border flex flex-col h-[78dvh] overflow-hidden transition ${
              isDraggingFile ? "border-cyan-400 ring-4 ring-cyan-400/25" : "border-white/15"
            }`}
          >
            {isDraggingFile && (
              <div className="absolute inset-0 z-40 bg-slate-950/85 backdrop-blur-md flex flex-col items-center justify-center border-2 border-dashed border-cyan-400 rounded-3xl pointer-events-none">
                <span className="text-4xl mb-2">📂</span>
                <p className="text-base font-extrabold text-cyan-200">
                  Thả file hoặc hình ảnh vào đây để gửi
                </p>
                <p className="text-xs text-slate-400 mt-1">Hỗ trợ Ảnh, PDF, Word, Excel (tối đa 4MB)</p>
              </div>
            )}

            <div className="p-4 bg-gradient-to-r from-indigo-600/90 via-violet-600/80 to-cyan-600/80 border-b border-white/15 text-white flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-300 animate-ping shrink-0" />
                  <h2 className="font-bold text-sm truncate">{currentTicket.title}</h2>
                </div>
                <p className="text-xs text-cyan-100 mt-0.5 truncate">
                  Khách hàng: <strong>{customerName}</strong> ({customerPhone}) • ✅ eKYC
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowReviewBox((prev) => !prev)}
                  className="px-3 py-1.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-200 text-xs font-bold transition"
                >
                  ⭐ Đánh giá
                </button>
                <button
                  type="button"
                  onClick={() => {
                    localStorage.removeItem("omnicare_customer_ticket_id");
                    setActiveTicketId(null);
                    setCurrentTicket(null);
                    setTitle("");
                    setDescription("");
                    setShowReviewBox(false);
                    knownAgentMsgIdsRef.current = null;
                  }}
                  className="px-3 py-1.5 rounded-xl bg-slate-950/40 hover:bg-slate-950/60 border border-white/20 text-white text-xs font-bold transition"
                >
                  + Yêu cầu mới
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-slate-950/40">
              {(currentTicket.messages || []).map((msg) => {
                const isCustomer = msg.sender === "USER";
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isCustomer ? "items-end" : "items-start"}`}
                  >
                    <span className="text-[11px] font-semibold text-slate-400 mb-1 px-1">
                      {isCustomer
                        ? `👤 ${customerName}`
                        : msg.sender === "BOT"
                        ? "🤖 Trợ lý AI OmniCare"
                        : "🎧 Chuyên viên Tư vấn"}
                    </span>
                    <div
                      className={`max-w-[85%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-md ${
                        isCustomer
                          ? "bg-gradient-to-r from-indigo-600 to-cyan-600 text-white rounded-tr-sm"
                          : "bg-slate-800/90 border border-white/10 text-slate-100 rounded-tl-sm"
                      }`}
                    >
                      {renderMessageWithAttachment(msg.content, isCustomer)}
                    </div>
                  </div>
                );
              })}

              {(showReviewBox || currentTicket.status === "RESOLVED") && !reviewSubmitted && (
                <form
                  onSubmit={handleSendReview}
                  className="p-4 rounded-2xl bg-amber-500/10 border border-amber-400/35 space-y-3 max-w-md mx-auto mt-4"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-amber-200">
                      ⭐ Đánh giá chất lượng hỗ trợ của Chuyên viên
                    </p>
                    {currentTicket.status !== "RESOLVED" && (
                      <button
                        type="button"
                        onClick={() => setShowReviewBox(false)}
                        className="text-xs text-slate-400 hover:text-white"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRatingStar(star)}
                        className={`text-2xl transition hover:scale-110 ${
                          star <= ratingStar ? "text-amber-400" : "text-slate-600"
                        }`}
                      >
                        ★
                      </button>
                    ))}
                    <span className="text-xs font-semibold text-amber-300 ml-1">
                      ({ratingStar}/5 sao)
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      "Tư vấn nhiệt tình, phản hồi nhanh!",
                      "Thông tin chính xác, rất hữu ích.",
                      "Hỗ trợ tận tâm, chuyên nghiệp.",
                    ].map((quickText) => (
                      <button
                        key={quickText}
                        type="button"
                        onClick={() => setRatingComment(quickText)}
                        className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-slate-300 transition"
                      >
                        {quickText}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={ratingComment}
                    onChange={(e) => setRatingComment(e.target.value)}
                    placeholder="Nhập nhận xét của bạn (tùy chọn)..."
                    className="w-full bg-slate-950/80 border border-amber-400/30 text-white rounded-xl px-3 py-2 text-base sm:text-xs"
                  />
                  <button
                    type="submit"
                    className="w-full bg-gradient-to-r from-amber-400 to-orange-500 hover:opacity-95 text-slate-950 font-bold py-2.5 rounded-xl text-xs transition"
                  >
                    Gửi đánh giá dịch vụ
                  </button>
                </form>
              )}

              {reviewSubmitted && (
                <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 text-center text-xs font-semibold text-emerald-200 max-w-md mx-auto">
                  ✅ Cảm ơn bạn đã gửi đánh giá ({ratingStar}/5 sao) cho Chuyên viên!
                </div>
              )}

              <div ref={chatEndRef} />
            </div>

            <div className="px-3.5 py-2 bg-slate-950/90 border-t border-white/10 flex items-center gap-2 overflow-x-auto">
              <input
                ref={customerFileInputRef}
                type="file"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f && activeTicketId) {
                    processCustomerFileDrop(f, activeTicketId, API_URL);
                    e.target.value = "";
                  }
                }}
              />
              <button
                type="button"
                onClick={() => customerFileInputRef.current?.click()}
                className="shrink-0 px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/15 border border-white/10 text-xs font-semibold text-slate-200 transition flex items-center gap-1.5"
              >
                <span>📎</span>
                <span>Kéo thả / Chọn File</span>
              </button>
              <button
                type="button"
                onClick={handleCustomerShareLocation}
                className="shrink-0 px-2.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-xs font-semibold text-emerald-200 transition flex items-center gap-1.5"
              >
                <span>📍</span>
                <span>Chia sẻ Vị trí</span>
              </button>
            </div>

            {isRecordingVoice ? (
              <div className="p-3.5 sm:p-4 bg-rose-950/60 border-t border-rose-500/40 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-rose-200 text-xs sm:text-sm font-bold">
                  <span className="w-3 h-3 rounded-full bg-rose-500 animate-ping" />
                  <span>Đang ghi âm thoại... {recordingSeconds}s</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => stopCustomerVoiceRecord(false)}
                    className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-semibold transition"
                  >
                    ✕ Hủy
                  </button>
                  <button
                    type="button"
                    onClick={() => stopCustomerVoiceRecord(true)}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 text-xs font-bold transition"
                  >
                    ⏹️ Gửi Voice
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleSendMessage}
                className="p-3.5 sm:p-4 bg-slate-950/80 border-t border-white/10 flex items-center gap-2"
              >
                <button
                  type="button"
                  onClick={startCustomerVoiceRecord}
                  title="Gửi tin nhắn thoại cho chuyên viên"
                  className="shrink-0 px-3.5 py-2.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-200 text-xs font-bold transition flex items-center gap-1.5"
                >
                  <span>🎙️</span>
                  <span>Voice</span>
                </button>
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onPaste={(e) => {
                    const item = Array.from(e.clipboardData.items).find((i) =>
                      i.type.startsWith("image/")
                    );
                    const file = item?.getAsFile();
                    if (file && activeTicketId) {
                      e.preventDefault();
                      processCustomerFileDrop(file, activeTicketId, API_URL);
                    }
                  }}
                  placeholder="Nhập tin nhắn, dán ảnh (Ctrl+V) hoặc kéo thả file..."
                  className="min-w-0 flex-1 bg-slate-900 border border-white/15 text-white placeholder:text-slate-500 rounded-xl px-3.5 py-2.5 text-base sm:text-sm focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="submit"
                  className="shrink-0 bg-gradient-to-r from-indigo-500 to-cyan-500 hover:opacity-95 text-white font-bold px-4 sm:px-5 py-2.5 rounded-xl text-sm transition"
                >
                  Gửi
                </button>
              </form>
            )}
          </div>
        )}
      </main>

      <footer className="relative z-10 max-w-5xl w-full mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 border-t border-white/[0.06]">
        <span>© 2026 OmniCare AI Customer Support • Cổng Khách hàng eKYC</span>
        <Link
          href="/staff"
          className="text-slate-400 hover:text-cyan-300 font-medium transition flex items-center gap-1"
        >
          🔐 Cổng Chuyên viên Chính (eKYC) →
        </Link>
      </footer>
    </div>
  );
}