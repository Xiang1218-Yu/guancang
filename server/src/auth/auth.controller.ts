import { Controller, Get, Post, Body, NotFoundException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { CurrentUser } from './current-user.decorator';
import { Public } from './public.decorator';
import { User } from '../database/entities/user.entity';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // 选择登录身份（演示环境：直接以用户 id 登录，前端在顶栏切换角色）
  @Public()
  @Post('login')
  async login(@Body() body: { userId: string }) {
    const user = await this.authService.findById(body.userId);
    if (!user) {
      throw new NotFoundException('用户不存在');
    }
    return user;
  }

  @Public()
  @Get('users')
  listUsers() {
    return this.authService.findAll();
  }

  @Get('me')
  me(@CurrentUser() user: User) {
    return user;
  }
}
