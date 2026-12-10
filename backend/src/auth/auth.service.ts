import { Injectable, BadRequestException, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';

@Injectable()
export class AuthService {
  private captchaStore = new Map<string, { code: string; expiresAt: number }>();

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  generateCaptcha() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    const captchaId = randomUUID();
    this.captchaStore.set(captchaId, {
      code,
      expiresAt: Date.now() + 3 * 60 * 1000,
    });

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="132" height="42" viewBox="0 0 132 42">
      <rect width="132" height="42" rx="8" fill="#eef2ff"/>
      <line x1="8" y1="10" x2="124" y2="33" stroke="#818cf8" stroke-width="1.5"/>
      <line x1="12" y1="35" x2="120" y2="9" stroke="#c7d2fe" stroke-width="1.5"/>
      <circle cx="28" cy="14" r="2" fill="#a5b4fc"/>
      <circle cx="104" cy="28" r="2" fill="#a5b4fc"/>
      <text x="50%" y="55%" dominant-baseline="middle" text-anchor="middle"
            font-family="monospace" font-size="21" font-weight="bold" letter-spacing="4" fill="#1e1b4b">
        ${code}
      </text>
    </svg>`;

    return {
      captchaId,
      image: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`,
    };
  }

  verifyCaptcha(captchaId: string, captchaCode: string) {
    if (!captchaId || !captchaCode) {
      throw new BadRequestException('Vui lòng nhập mã xác thực Captcha!');
    }
    const record = this.captchaStore.get(captchaId);
    this.captchaStore.delete(captchaId);

    if (!record || Date.now() > record.expiresAt) {
      throw new BadRequestException('Mã Captcha đã hết hạn, vui lòng tải mã mới!');
    }
    if (record.code !== captchaCode.trim().toUpperCase()) {
      throw new BadRequestException('Mã Captcha không chính xác!');
    }
  }

  private cosineSimilarity(vecA: number[], vecB: number[]): number {
    if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length !== vecB.length) {
      return 0;
    }
    let dot = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < vecA.length; i++) {
      dot += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }
    if (normA === 0 || normB === 0) return 0;
    return dot / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  async register(dto: any) {
    this.verifyCaptcha(dto.captchaId, dto.captchaCode);

    if (!Array.isArray(dto.descriptor) || dto.descriptor.length < 64) {
      throw new BadRequestException('Vui lòng quét khuôn mặt định danh trước khi hoàn tất đăng ký!');
    }

    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existingUser) {
      throw new BadRequestException('Email công vụ này đã tồn tại trong hệ thống!');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        password: hashedPassword,
        name: dto.name,
        role: dto.role || 'AGENT',
        faceDescriptor: JSON.stringify(dto.descriptor),
        isFaceVerified: true,
      },
    });

    const { password, faceDescriptor, ...result } = user;
    void password;
    void faceDescriptor;
    return {
      ...result,
      message: 'Đăng ký chuyên viên & định danh khuôn mặt thành công!',
    };
  }

  async login(dto: any) {
    this.verifyCaptcha(dto.captchaId, dto.captchaCode);

    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (!user) {
      throw new UnauthorizedException('Email hoặc mật khẩu không chính xác!');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Email hoặc mật khẩu không chính xác!');
    }

    const payload = { sub: user.id, email: user.email, role: user.role };
    const token = await this.jwtService.signAsync(payload);

    const { password, faceDescriptor, ...result } = user;
    void password;
    return {
      access_token: token,
      hasFaceRegistered: Boolean(faceDescriptor),
      user: result,
    };
  }

  async registerFace(dto: any) {
    if (!dto.email || !Array.isArray(dto.descriptor) || dto.descriptor.length < 64) {
      throw new BadRequestException('Dữ liệu khuôn mặt không hợp lệ, vui lòng thử lại!');
    }

    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (!user) {
      throw new UnauthorizedException('Không tìm thấy tài khoản chuyên viên!');
    }

    await this.prisma.user.update({
      where: { email: dto.email },
      data: {
        faceDescriptor: JSON.stringify(dto.descriptor),
        isFaceVerified: true,
      },
    });

    return {
      verified: true,
      similarity: 100,
      message: 'Đã cập nhật mẫu sinh trắc học khuôn mặt thành công!',
    };
  }

  async verifyFace(dto: any) {
    if (!dto.email || !Array.isArray(dto.descriptor)) {
      throw new BadRequestException('Không nhận được khung hình khuôn mặt từ camera!');
    }

    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (!user || !user.faceDescriptor) {
      throw new BadRequestException('Tài khoản chưa đăng ký khuôn mặt mẫu!');
    }

    const storedDescriptor: number[] = JSON.parse(user.faceDescriptor);
    const similarity = this.cosineSimilarity(storedDescriptor, dto.descriptor);
    const matchPercent = Math.round(similarity * 1000) / 10;

    if (similarity < 0.78) {
      throw new UnauthorizedException(
        `Khuôn mặt không khớp với hồ sơ đăng ký (Độ tương đồng: ${matchPercent}%). Truy cập bị từ chối!`,
      );
    }

    await this.prisma.user.update({
      where: { email: dto.email },
      data: { isFaceVerified: true },
    });

    return {
      verified: true,
      similarity: matchPercent,
      message: `Xác thực danh tính thành công (Độ khớp: ${matchPercent}%)`,
    };
  }

  async googleAuth(dto: { idToken?: string; email?: string; name?: string }) {
    let email = (dto.email || '').trim().toLowerCase();
    let name = (dto.name || '').trim();

    if (dto.idToken) {
      const verifyRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(dto.idToken)}`,
      );
      if (!verifyRes.ok) {
        throw new Error('Token Google không hợp lệ hoặc đã hết hạn.');
      }
      const payload: any = await verifyRes.json();
      email = (payload.email || '').toLowerCase();
      name = payload.name || email.split('@')[0];
    }

    if (!email) {
      throw new Error('Không lấy được địa chỉ Gmail từ tài khoản Google.');
    }

    let user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      user = await this.prisma.user.create({
        data: {
          email,
          name: name || email.split('@')[0],
          password: `GOOGLE_OAUTH_${Date.now()}_${Math.random().toString(36).slice(2)}`,
          role: 'CUSTOMER',
        },
      });
    }

    const token = this.jwtService.sign({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      access_token: token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
      hasFaceRegistered: Boolean(user.faceDescriptor && user.isFaceVerified),
    };
  }
}