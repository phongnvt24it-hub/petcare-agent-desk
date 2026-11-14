"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function StaffLoginPage() {
  const router = useRouter();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("test@gmail.com");
  const [password, setPassword] = useState("123456");
  const [name, setName] = useState("");
  const [staffPin, setStaffPin] = useState("2026");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage("");
    setIsError(false);

    // Lớp bảo mật nội bộ dành riêng cho Chuyên viên PetCare
    if (isLogin && staffPin.trim() !== "2026") {
      setIsError(true);
      setMessage("Mã bảo mật ca trực không chính xác! (Gợi ý demo: 2026)");
      return;
    }

    setLoading(true);
    const endpoint = isLogin ? "/auth/login" : "/auth/register";
    const body = isLogin ? { email, password } : { email, password, name };

    try {
      const res = await fetch(`http://localhost:3001${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await res.json();

      if (!res.ok) {
        setIsError(true);
        setMessage(data.message || "Xác thực thất bại. Vui lòng kiểm tra lại thông tin.");
        return;
      }

      if (isLogin && data.access_token) {
        localStorage.setItem("access_token", data.access_token);
        sessionStorage.setItem("staff_2fa_verified", "true");
        sessionStorage.setItem("staff_email", email);
        router.push("/dashboard");
      } else {
        setIsError(false);
        setMessage("Tạo tài khoản chuyên viên thành công! Vui lòng đăng nhập.");
        setIsLogin(true);
      }
    } catch {
      setIsError(true);
      setMessage("Không thể kết nối tới máy chủ xác thực (Cổng 3001).");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex bg-slate-950 text-slate-800">
      {/* Cột trái: Giới thiệu thương hiệu & Tiêu chuẩn bảo mật */}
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
            Hệ thống bảo mật JWT + Xác thực 2 lớp (2FA)
          </div>
          <h2 className="text-3xl font-bold leading-snug">
            Trung tâm Chăm sóc Khách hàng & Tư vấn Đa lĩnh vực Thông minh
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Hệ thống hỗ trợ khách hàng toàn diện đa ngành: Du lịch & Khách sạn, Chỉ đường, Thương mại điện tử, Dịch vụ Thú cưng và Tư vấn tổng hợp tích hợp trợ lý AI thời gian thực.
          </p>

          <div className="grid grid-cols-2 gap-4 pt-2">
            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
              <p className="text-orange-400 font-bold text-lg">AI Triage</p>
              <p className="text-xs text-slate-400 mt-0.5">Phân tích ảnh & gợi ý phản hồi tức thì</p>
            </div>
            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
              <p className="text-indigo-400 font-bold text-lg">End-to-End</p>
              <p className="text-xs text-slate-400 mt-0.5">Kiểm soát truy cập theo mã ca trực</p>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-500">
          © 2026 PetCare AI Customer Support System • Internal Staff Portal
        </p>
      </div>

      {/* Cột phải: Form đăng nhập bảo mật */}
      <div className="w-full lg:w-1/2 flex items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200/80 p-8 space-y-6">
          <div>
            <div className="flex items-center justify-between">
              <h1 className="text-2xl font-bold text-slate-900">
                {isLogin ? "Đăng nhập Chuyên viên" : "Đăng ký Nhân viên mới"}
              </h1>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-slate-100 text-slate-600">
                🔒 Staff Only
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1.5">
              {isLogin
                ? "Vui lòng nhập tài khoản và Mã bảo mật ca trực để mở bàn làm việc."
                : "Khởi tạo tài khoản chuyên viên tiếp nhận hỗ trợ khách hàng."}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Họ và tên Chuyên viên
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="VD: BS. Nguyễn Minh Anh"
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email công vụ
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Mật khẩu truy cập
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm pr-16 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-500 hover:text-slate-800"
                >
                  {showPassword ? "Ẩn" : "Hiện"}
                </button>
              </div>
            </div>

            {isLogin && (
              <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                    🛡️ Mã bảo mật ca trực (2FA PIN)
                  </label>
                  <span className="text-[11px] font-mono bg-white px-2 py-0.5 rounded border border-indigo-200 text-indigo-700">
                    Mã demo: 2026
                  </span>
                </div>
                <input
                  type="password"
                  required
                  maxLength={6}
                  value={staffPin}
                  onChange={(e) => setStaffPin(e.target.value)}
                  placeholder="Nhập mã PIN 4 số..."
                  className="w-full border border-indigo-300 bg-white rounded-lg px-3 py-2 text-sm font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            )}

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
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 rounded-xl text-sm shadow-md shadow-indigo-600/20 transition"
            >
              {loading
                ? "Đang xác thực bảo mật..."
                : isLogin
                ? "Xác thực & Vào bàn làm việc →"
                : "Đăng ký tài khoản"}
            </button>
          </form>

          <div className="pt-2 border-t text-center text-xs text-slate-500">
            <button
              type="button"
              onClick={() => {
                setIsLogin(!isLogin);
                setMessage("");
              }}
              className="text-indigo-600 hover:underline font-semibold"
            >
              {isLogin ? "Chưa có tài khoản chuyên viên? Đăng ký mới" : "Quay lại màn hình đăng nhập"}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}


