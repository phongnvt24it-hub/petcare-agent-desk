import { Controller, Post, Get, Body } from '@nestjs/common';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('captcha')
  getCaptcha() {
    return this.authService.generateCaptcha();
  }

  @Post('register')
  register(@Body() dto: any) {
    return this.authService.register(dto);
  }

  @Post('login')
  login(@Body() dto: any) {
    return this.authService.login(dto);
  }

  @Post('google')
  googleAuth(@Body() dto: any) {
    return this.authService.googleAuth(dto);
  }

  @Post('face-register')
  faceRegister(@Body() dto: any) {
    return this.authService.registerFace(dto);
  }

  @Post('face-verify')
  faceVerify(@Body() dto: any) {
    return this.authService.verifyFace(dto);
  }
}