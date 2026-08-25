import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '../../entities/enums';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { AuthUser } from '../auth-user';

/** 全局角色守卫：接口声明了 @Roles 时校验当前用户角色 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!roles || roles.length === 0) return true;

    const request = context.switchToHttp().getRequest();
    const user: AuthUser | undefined = request.user;
    if (!user) throw new ForbiddenException('未登录');
    if (!roles.includes(user.role)) {
      throw new ForbiddenException('当前角色无权执行该操作');
    }
    return true;
  }
}
