"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";

export default function StaffLoginPage() {
  const router = useRouter();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("test@gmail.com");
  const [password, setPassword] = useState("123456");
  const [name, setName] = useState("");
  const [captchaId, setCaptchaId] = useState("");
  const [captchaImage, setCaptchaImage] = useState("");
  const [captchaCode, setCaptchaCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);

  // State cho bước Xác thực / Đăng ký khuôn mặt chuyên viên (eKYC)
  const [step, setStep] = useState<"CREDENTIALS" | "FACE_KYC">("CREDENTIALS");
  const [kycMode, setKycMode] = useState<"REGISTER" | "VERIFY">("VERIFY");
  const [pendingToken, setPendingToken] = useState("");
  const [cameraReady, setCameraReady] = useState(false);
  const [scanningFace, setScanningFace] = useState(false);
  const [faceStatus, setFaceStatus] = useState("");

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const apiUrl = "/api";

  const fetchCaptcha = useCallback(async () => {
    try {
      const res = await fetch(`${apiUrl}/auth/captcha`);
      if (res.ok) {
        const data = await res.json();
        setCaptchaId(data.captchaId);
        setCaptchaImage(data.image);
        setCaptchaCode("");
      }
    } catch {
      console.error("Không tải được mã Captcha");
    }
  }, [apiUrl]);

  useEffect(() => {
    if (step === "CREDENTIALS") {
      fetchCaptcha();
    }
  }, [isLogin, step, fetchCaptcha]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  }, []);

  useEffect(() => {
    if (step !== "FACE_KYC") {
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
        setIsError(true);
        setMessage("Không thể mở Camera! Vui lòng cấp quyền truy cập Camera trong cài đặt trình duyệt.");
      }
    }

    startCamera();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [step, stopCamera]);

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
      throw new Error("Khung hình quá tối hoặc camera đang bị che! Vui lòng kiểm tra ánh sáng.");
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

  const handleStepOneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage("");
    setIsError(false);

    if (!captchaCode.trim()) {
      setIsError(true);
      setMessage("Vui lòng nhập mã xác thực Captcha!");
      return;
    }

    if (!isLogin) {
      setKycMode("REGISTER");
      setStep("FACE_KYC");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${apiUrl}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, captchaId, captchaCode }),
      });

      const data = await res.json();

      if (!res.ok) {
        setIsError(true);
        setMessage(data.message || "Xác thực thất bại. Vui lòng kiểm tra lại thông tin.");
        fetchCaptcha();
        return;
      }

      if (data.access_token) {
        setPendingToken(data.access_token);
        setKycMode(data.hasFaceRegistered ? "VERIFY" : "REGISTER");
        setStep("FACE_KYC");
        setMessage("");
      }
    } catch {
      setIsError(true);
      setMessage("Không thể kết nối tới máy chủ xác thực.");
      fetchCaptcha();
    } finally {
      setLoading(false);
    }
  };

  const handleFaceAction = async (forceReset = false) => {
    setMessage("");
    setIsError(false);
    setScanningFace(true);
    setFaceStatus("Đang quét đặc trưng sinh trắc học...");

    try {
      const descriptor = extractFaceDescriptor();
      if (!descriptor) {
        throw new Error("Camera chưa sẵn sàng, vui lòng đợi 1 giây rồi thử lại.");
      }

      if (!isLogin) {
        const res = await fetch(`${apiUrl}/auth/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            email,
            password,
            captchaId,
            captchaCode,
            descriptor,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.message || "Đăng ký tài khoản thất bại!");
        }

        setFaceStatus(data.message || "Đăng ký & định danh khuôn mặt thành công!");
        setTimeout(() => {
          stopCamera();
          setStep("CREDENTIALS");
          setIsLogin(true);
          setIsError(false);
          setFaceStatus("");
          setMessage("Đã tạo tài khoản & lưu khuôn mặt gốc! Bạn có thể đăng nhập ngay.");
        }, 1100);
        return;
      }

      const isRegisterMode = kycMode === "REGISTER" || forceReset;
      const endpoint = isRegisterMode ? "/auth/face-register" : "/auth/face-verify";

      const res = await fetch(`${apiUrl}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, descriptor }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Xác thực khuôn mặt thất bại!");
      }

      setFaceStatus(data.message);
      localStorage.setItem("access_token", pendingToken);
      sessionStorage.setItem("staff_2fa_verified", "true");
      sessionStorage.setItem("staff_face_verified", "true");
      sessionStorage.setItem("staff_email", email);

      setTimeout(() => {
        stopCamera();
        router.push("/dashboard");
      }, 900);
    } catch (err: any) {
      setIsError(true);
      setFaceStatus("");
      setMessage(err?.message || "Lỗi xác thực khuôn mặt.");
    } finally {
      setScanningFace(false);
    }
  };

  return (
    <main className="min-h-[100dvh] w-full flex flex-col lg:flex-row bg-[#050811] text-slate-100 relative overflow-x-hidden">
      {/* Hiệu ứng nền Cyber Grid & Ambient Glow toàn màn hình */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(99,102,241,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(99,102,241,0.22) 1px, transparent 1px)",
            backgroundSize: "44px 44px",
          }}
        />
        <div className="absolute -top-32 -left-24 w-[520px] h-[520px] bg-indigo-600/25 rounded-full blur-[130px]" />
        <div className="absolute top-1/2 left-1/3 w-[440px] h-[440px] bg-violet-600/15 rounded-full blur-[130px]" />
        <div className="absolute -bottom-28 -right-24 w-[500px] h-[500px] bg-cyan-500/20 rounded-full blur-[130px]" />
      </div>

      {/* Thanh App Bar thu gọn dành riêng cho Điện thoại (Mobile App Header) */}
      <header className="lg:hidden relative z-20 flex items-center justify-between px-4 py-3.5 bg-slate-950/80 border-b border-white/10 text-white sticky top-0 backdrop-blur-xl">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-500 via-violet-500 to-cyan-400 flex items-center justify-center text-lg shadow-[0_0_16px_rgba(99,102,241,0.5)]">
            🌐
          </div>
          <div>
            <p className="font-bold text-sm leading-tight bg-gradient-to-r from-white to-cyan-200 bg-clip-text text-transparent">
              OmniCare AI
            </p>
            <p className="text-[11px] text-slate-400">Staff Concierge App</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-[11px] font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          eKYC 3 lớp
        </span>
      </header>

      {/* Cột trái: Không gian giới thiệu AI Enterprise (Hiển thị trên Desktop/Laptop) */}
      <div className="hidden lg:flex lg:w-1/2 p-12 xl:p-16 flex-col justify-between relative z-10 border-r border-white/[0.06]">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-500 via-violet-500 to-cyan-400 flex items-center justify-center text-2xl shadow-[0_0_25px_rgba(99,102,241,0.5)]">
            🌐
          </div>
          <div>
            <span className="font-bold text-xl tracking-tight bg-gradient-to-r from-white via-indigo-100 to-cyan-200 bg-clip-text text-transparent">
              OmniCare AI Enterprise
            </span>
            <p className="text-xs text-slate-400">Multi-Industry AI Support & Concierge Desk</p>
          </div>
        </div>

        <div className="space-y-6 max-w-lg">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-400/30 text-emerald-300 text-xs font-medium shadow-[0_0_20px_rgba(16,185,129,0.15)]">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            Bảo mật 3 lớp: JWT + Captcha động + Face ID eKYC
          </div>

          <h2 className="text-4xl font-bold leading-tight tracking-tight text-white">
            Trung tâm Chăm sóc Khách hàng & Tư vấn{" "}
            <span className="bg-gradient-to-r from-indigo-400 via-cyan-300 to-emerald-300 bg-clip-text text-transparent">
              Đa lĩnh vực Thông minh
            </span>
          </h2>

          <p className="text-sm text-slate-300/90 leading-relaxed">
            Mỗi chuyên viên tư vấn đều định danh khuôn mặt ngay từ khâu đăng ký và quét xác thực trước mỗi ca trực nhằm đảm bảo minh bạch, nâng cao uy tín hệ thống.
          </p>

          {/* 5 Lĩnh vực điều phối AI */}
          <div className="flex flex-wrap gap-2 pt-1">
            {[
              "💼 Việc làm",
              "🏥 Y tế & Bệnh viện",
              "🍜 Ẩm thực",
              "🐾 Thú cưng",
              "🤖 Trợ lý n8n AI",
            ].map((tag) => (
              <span
                key={tag}
                className="px-3 py-1 rounded-xl bg-white/[0.04] border border-white/10 text-xs font-medium text-slate-200"
              >
                {tag}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-4 pt-2">
            <div className="p-4 rounded-2xl bg-slate-900/60 backdrop-blur-md border border-white/10 hover:border-cyan-400/30 transition">
              <p className="text-cyan-300 font-bold text-base">AI Triage 24/7</p>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Tự động phân loại yêu cầu & gợi ý phản hồi tức thì
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900/60 backdrop-blur-md border border-white/10 hover:border-emerald-400/30 transition">
              <p className="text-emerald-300 font-bold text-base">Verified Agent</p>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Định danh sinh trắc học khuôn mặt chuyên viên thật
              </p>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          © 2026 OmniCare AI Customer Support System • Internal Staff Portal
        </p>
      </div>

      {/* Cột phải: Thẻ Form Kính Mờ Dark Glassmorphism */}
      <div className="flex-1 lg:w-1/2 flex items-center justify-center p-4 sm:p-6 relative z-10">
        <div className="w-full max-w-[430px] bg-slate-900/75 backdrop-blur-2xl rounded-3xl shadow-[0_20px_60px_rgba(0,0,0,0.65)] border border-white/15 p-6 sm:p-8 space-y-5 relative overflow-hidden">
          {/* Đường viền sáng trang trí trên đỉnh thẻ */}
          <div className="absolute top-0 inset-x-10 h-[2px] bg-gradient-to-r from-transparent via-cyan-400 to-transparent opacity-80" />

          {step === "CREDENTIALS" ? (
            <>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                    {isLogin ? "Đăng nhập Chuyên viên" : "Đăng ký Nhân viên"}
                  </h1>
                  <span className="shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-indigo-500/20 text-indigo-200 border border-indigo-400/30">
                    Bước 1/2
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1.5">
                  {isLogin
                    ? "Nhập tài khoản và mã Captcha để mở quét khuôn mặt."
                    : "Điền thông tin & Captcha, sau đó định danh khuôn mặt gốc."}
                </p>
              </div>

              <form onSubmit={handleStepOneSubmit} className="space-y-4">
                {!isLogin && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Họ và tên Chuyên viên
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="VD: Nguyễn Minh Anh"
                      className="w-full bg-slate-950/75 border border-white/15 text-white placeholder:text-slate-500 rounded-xl px-3.5 py-2.5 text-base sm:text-sm focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/20 transition"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Email công vụ
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-slate-950/75 border border-white/15 text-white placeholder:text-slate-500 rounded-xl px-3.5 py-2.5 text-base sm:text-sm focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/20 transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Mật khẩu truy cập
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-slate-950/75 border border-white/15 text-white placeholder:text-slate-500 rounded-xl px-3.5 py-2.5 text-base sm:text-sm pr-14 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/20 transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 hover:text-cyan-300 py-1 px-1.5 transition"
                    >
                      {showPassword ? "Ẩn" : "Hiện"}
                    </button>
                  </div>
                </div>

                {/* Khối Captcha tối ưu chiều ngang cho điện thoại */}
                <div className="p-3.5 rounded-2xl bg-indigo-950/40 border border-indigo-400/25 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-indigo-200 flex items-center gap-1.5">
                      🛡️ Mã bảo mật (Captcha)
                    </label>
                    <button
                      type="button"
                      onClick={fetchCaptcha}
                      className="text-[11px] font-semibold text-cyan-300 hover:text-cyan-200 active:scale-95 flex items-center gap-1 transition"
                    >
                      ↻ Đổi mã
                    </button>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <input
                      type="text"
                      required
                      maxLength={5}
                      value={captchaCode}
                      onChange={(e) => setCaptchaCode(e.target.value.toUpperCase())}
                      placeholder="5 ký tự"
                      className="min-w-0 flex-1 bg-slate-950/90 border border-indigo-400/30 text-white placeholder:text-slate-500 rounded-xl px-3 py-2 text-base sm:text-sm font-mono uppercase tracking-widest focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/20"
                    />
                    {captchaImage ? (
                      <img
                        src={captchaImage}
                        alt="Captcha"
                        onClick={fetchCaptcha}
                        className="shrink-0 h-[42px] w-[124px] rounded-xl border border-indigo-400/30 cursor-pointer select-none shadow-md bg-white"
                      />
                    ) : (
                      <div className="shrink-0 h-[42px] w-[124px] rounded-xl border border-white/10 bg-slate-950 flex items-center justify-center text-[11px] text-slate-400">
                        Đang tải...
                      </div>
                    )}
                  </div>
                </div>

                {message && (
                  <div
                    className={`p-3 rounded-xl text-xs font-medium border ${
                      isError
                        ? "bg-rose-500/15 border-rose-500/30 text-rose-200"
                        : "bg-emerald-500/15 border-emerald-500/30 text-emerald-200"
                    }`}
                  >
                    {message}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-500 hover:opacity-95 active:scale-[0.99] text-white font-bold py-3.5 rounded-2xl text-sm shadow-[0_0_25px_rgba(99,102,241,0.4)] transition"
                >
                  {loading
                    ? "Đang kiểm tra..."
                    : isLogin
                    ? "Tiếp tục Quét Khuôn mặt →"
                    : "Tiếp tục Định danh Khuôn mặt →"}
                </button>
              </form>

              <div className="pt-3 border-t border-white/10 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setIsLogin(!isLogin);
                    setMessage("");
                  }}
                  className="text-xs text-cyan-300 hover:text-cyan-200 font-semibold py-1 transition"
                >
                  {isLogin ? "Chưa có tài khoản chuyên viên? Đăng ký mới" : "Quay lại màn hình đăng nhập"}
                </button>
              </div>
            </>
          ) : (
            /* BƯỚC 2: QUÉT KHUÔN MẶT CHUẨN KHUNG HÌNH DI ĐỘNG */
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-white">
                    {!isLogin || kycMode === "REGISTER"
                      ? "Định danh Khuôn mặt Gốc"
                      : "Xác thực Khuôn mặt"}
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Đưa khuôn mặt vào chính giữa khung oval bên dưới.
                  </p>
                </div>
                <span className="shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                  Bước 2/2
                </span>
              </div>

              <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-[3/4] sm:aspect-[4/3] max-h-[340px] mx-auto border-2 border-cyan-400/40 shadow-[0_0_30px_rgba(34,211,238,0.15)]">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full h-full object-cover scale-x-[-1]"
                />
                <canvas ref={canvasRef} className="hidden" />

                <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                  <div className="w-44 h-56 rounded-full border-2 border-dashed border-emerald-400/90 shadow-[0_0_0_9999px_rgba(5,8,17,0.58)] flex items-end justify-center pb-3">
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

              {message && (
                <div
                  className={`p-2.5 rounded-xl text-xs font-medium border ${
                    isError
                      ? "bg-rose-500/15 border-rose-500/30 text-rose-200"
                      : "bg-emerald-500/15 border-emerald-500/30 text-emerald-200"
                  }`}
                >
                  {message}
                </div>
              )}

              <button
                type="button"
                disabled={!cameraReady || scanningFace}
                onClick={() => handleFaceAction(false)}
                className="w-full bg-gradient-to-r from-emerald-500 to-teal-500 hover:opacity-95 active:scale-[0.99] disabled:from-slate-700 disabled:to-slate-700 disabled:text-slate-400 text-slate-950 font-bold py-3.5 rounded-2xl text-sm shadow-[0_0_25px_rgba(16,185,129,0.35)] transition"
              >
                {scanningFace
                  ? "Đang phân tích sinh trắc học..."
                  : !isLogin
                  ? "📸 Quét Khuôn mặt & Hoàn tất Đăng ký"
                  : kycMode === "REGISTER"
                  ? "📸 Lưu Khuôn mặt gốc & Vào làm việc"
                  : "📸 Quét Khuôn mặt & Vào làm việc"}
              </button>

              <div className="flex items-center justify-between pt-2.5 border-t border-white/10 text-xs text-slate-400">
                <button
                  type="button"
                  onClick={() => {
                    setStep("CREDENTIALS");
                    setMessage("");
                    setFaceStatus("");
                  }}
                  className="hover:text-white font-medium py-1 transition"
                >
                  ← Quay lại
                </button>

                {isLogin && kycMode === "VERIFY" && (
                  <button
                    type="button"
                    disabled={!cameraReady || scanningFace}
                    onClick={() => handleFaceAction(true)}
                    className="text-cyan-300 hover:text-cyan-200 font-semibold py-1 transition"
                  >
                    Cập nhật khuôn mặt mẫu
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}