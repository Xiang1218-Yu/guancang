import { Body, Controller, Get, Post } from '@nestjs/common';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUser } from '../../common/auth-user';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** 登录，无需 Token */
  @Public()
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  /** 获取当前登录用户信息 */
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return {
      id: user.sub,
      username: user.username,
      displayName: user.displayName,
      role: user.role,
    };
  }
}
