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
    <main className="min-h-[100dvh] w-full flex flex-col lg:flex-row bg-slate-950 text-slate-800 overflow-x-hidden">
      {/* Thanh App Bar thu gọn dành riêng cho Điện thoại (Mobile App Header) */}
      <header className="lg:hidden flex items-center justify-between px-4 py-3.5 bg-slate-900/95 border-b border-white/10 text-white sticky top-0 z-20 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-orange-500 to-amber-400 flex items-center justify-center text-lg shadow">
            🐾
          </div>
          <div>
            <p className="font-bold text-sm leading-tight">OmniCare AI</p>
            <p className="text-[11px] text-slate-400">Staff Concierge App</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          eKYC 3 lớp
        </span>
      </header>

      {/* Cột trái: Giới thiệu thương hiệu (Chỉ hiện trên màn hình Desktop/Laptop lớn) */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-12 flex-col justify-between relative overflow-hidden">
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-orange-500/10 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-orange-500 to-amber-400 flex items-center justify-center text-2xl shadow-lg">
            🐾
          </div>
          <div>
            <span className="font-bold text-xl tracking-tight">OmniCare AI Enterprise</span>
            <p className="text-xs text-slate-400">Multi-Industry AI Support & Concierge Desk</p>
          </div>
        </div>

        <div className="relative z-10 space-y-6 max-w-md">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            Bảo mật 3 lớp: JWT + Captcha động + Face ID eKYC
          </div>
          <h2 className="text-3xl font-bold leading-snug">
            Trung tâm Chăm sóc Khách hàng & Tư vấn Đa lĩnh vực Thông minh
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Mỗi chuyên viên tư vấn đều phải định danh khuôn mặt ngay từ khâu đăng ký và quét xác thực trước mỗi ca trực nhằm đảm bảo minh bạch, nâng cao uy tín hệ thống.
          </p>

          <div className="grid grid-cols-2 gap-4 pt-2">
            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
              <p className="text-orange-400 font-bold text-lg">AI Triage</p>
              <p className="text-xs text-slate-400 mt-0.5">Phân tích ảnh & gợi ý phản hồi tức thì</p>
            </div>
            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
              <p className="text-emerald-400 font-bold text-lg">Verified Agent</p>
              <p className="text-xs text-slate-400 mt-0.5">Định danh khuôn mặt chuyên viên thật</p>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-500">
          © 2026 OmniCare AI Customer Support System • Internal Staff Portal
        </p>
      </div>

      {/* Khu vực Form chính: Căn giữa gọn gàng trên cả Mobile App lẫn Desktop */}
      <div className="flex-1 lg:w-1/2 flex items-center justify-center bg-slate-100 lg:bg-slate-50 p-4 sm:p-6">
        <div className="w-full max-w-[420px] bg-white rounded-3xl shadow-xl border border-slate-200/80 p-5 sm:p-8 space-y-5">
          {step === "CREDENTIALS" ? (
            <>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                    {isLogin ? "Đăng nhập Chuyên viên" : "Đăng ký Nhân viên"}
                  </h1>
                  <span className="shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
                    Bước 1/2
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {isLogin
                    ? "Nhập tài khoản và mã Captcha để mở quét khuôn mặt."
                    : "Điền thông tin & Captcha, sau đó định danh khuôn mặt gốc."}
                </p>
              </div>

              <form onSubmit={handleStepOneSubmit} className="space-y-3.5">
                {!isLogin && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Họ và tên Chuyên viên
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="VD: BS. Nguyễn Minh Anh"
                      className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email công vụ
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mật khẩu truy cập
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-base sm:text-sm pr-14 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 hover:text-slate-800 py-1 px-1.5"
                    >
                      {showPassword ? "Ẩn" : "Hiện"}
                    </button>
                  </div>
                </div>

                {/* Khối Captcha tối ưu chiều ngang cho điện thoại */}
                <div className="p-3 rounded-2xl bg-indigo-50/80 border border-indigo-200/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-indigo-950 flex items-center gap-1">
                      🛡️ Mã bảo mật (Captcha)
                    </label>
                    <button
                      type="button"
                      onClick={fetchCaptcha}
                      className="text-[11px] font-semibold text-indigo-600 active:scale-95 flex items-center gap-1"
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
                      className="min-w-0 flex-1 border border-indigo-300 bg-white rounded-xl px-3 py-2 text-base sm:text-sm font-mono uppercase tracking-widest focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    {captchaImage ? (
                      <img
                        src={captchaImage}
                        alt="Captcha"
                        onClick={fetchCaptcha}
                        className="shrink-0 h-[42px] w-[124px] rounded-xl border border-indigo-200 cursor-pointer select-none shadow-sm bg-white"
                      />
                    ) : (
                      <div className="shrink-0 h-[42px] w-[124px] rounded-xl border border-indigo-200 bg-white flex items-center justify-center text-[11px] text-slate-400">
                        Đang tải...
                      </div>
                    )}
                  </div>
                </div>

                {message && (
                  <div
                    className={`p-3 rounded-xl text-xs font-medium border ${
                      isError
                        ? "bg-red-50 border-red-200 text-red-700"
                        : "bg-emerald-50 border-emerald-200 text-emerald-700"
                    }`}
                  >
                    {message}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] text-white font-semibold py-3.5 rounded-2xl text-sm shadow-lg shadow-indigo-600/25 transition"
                >
                  {loading
                    ? "Đang kiểm tra..."
                    : isLogin
                    ? "Tiếp tục Quét Khuôn mặt →"
                    : "Tiếp tục Định danh Khuôn mặt →"}
                </button>
              </form>

              <div className="pt-2 border-t border-slate-100 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setIsLogin(!isLogin);
                    setMessage("");
                  }}
                  className="text-xs text-indigo-600 font-semibold py-1"
                >
                  {isLogin ? "Chưa có tài khoản chuyên viên? Đăng ký mới" : "Quay lại màn hình đăng nhập"}
                </button>
              </div>
            </>
          ) : (
            /* BƯỚC 2: QUÉT KHUÔN MẶT CHUẨN KHUNG HÌNH DI ĐỘNG */
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900">
                    {!isLogin || kycMode === "REGISTER"
                      ? "Định danh Khuôn mặt Gốc"
                      : "Xác thực Khuôn mặt"}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Đưa khuôn mặt vào chính giữa khung oval bên dưới.
                  </p>
                </div>
                <span className="shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Bước 2/2
                </span>
              </div>

              <div className="relative rounded-2xl overflow-hidden bg-slate-900 aspect-[3/4] sm:aspect-[4/3] max-h-[340px] mx-auto border-2 border-indigo-500/40 shadow-inner">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full h-full object-cover scale-x-[-1]"
                />
                <canvas ref={canvasRef} className="hidden" />

                <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                  <div className="w-44 h-56 rounded-full border-2 border-dashed border-emerald-400/90 shadow-[0_0_0_9999px_rgba(15,23,42,0.5)] flex items-end justify-center pb-3">
                    <span className="text-[10px] font-semibold bg-slate-900/85 text-emerald-300 px-2.5 py-0.5 rounded-full">
                      {cameraReady ? "Giữ thẳng khuôn mặt" : "Đang bật Camera..."}
                    </span>
                  </div>
                </div>
              </div>

              {faceStatus && (
                <div className="p-2.5 rounded-xl text-xs font-semibold bg-emerald-50 border border-emerald-200 text-emerald-700 text-center">
                  ✅ {faceStatus}
                </div>
              )}

              {message && (
                <div
                  className={`p-2.5 rounded-xl text-xs font-medium border ${
                    isError
                      ? "bg-red-50 border-red-200 text-red-700"
                      : "bg-emerald-50 border-emerald-200 text-emerald-700"
                  }`}
                >
                  {message}
                </div>
              )}

              <button
                type="button"
                disabled={!cameraReady || scanningFace}
                onClick={() => handleFaceAction(false)}
                className="w-full bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] disabled:bg-slate-400 text-white font-semibold py-3.5 rounded-2xl text-sm shadow-lg shadow-emerald-600/25 transition"
              >
                {scanningFace
                  ? "Đang phân tích sinh trắc học..."
                  : !isLogin
                  ? "📸 Quét Khuôn mặt & Hoàn tất Đăng ký"
                  : kycMode === "REGISTER"
                  ? "📸 Lưu Khuôn mặt gốc & Vào làm việc"
                  : "📷 Quét Khuôn mặt & Vào làm việc"}
              </button>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-500">
                <button
                  type="button"
                  onClick={() => {
                    setStep("CREDENTIALS");
                    setMessage("");
                    setFaceStatus("");
                  }}
                  className="hover:text-slate-800 font-medium py-1"
                >
                  ← Quay lại
                </button>

                {isLogin && kycMode === "VERIFY" && (
                  <button
                    type="button"
                    disabled={!cameraReady || scanningFace}
                    onClick={() => handleFaceAction(true)}
                    className="text-indigo-600 font-semibold py-1"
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