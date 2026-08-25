import { SetMetadata } from '@nestjs/common';
import { UserRole } from '../../entities/enums';

export const ROLES_KEY = 'roles';

/** 角色控制装饰器，配合 RolesGuard 使用 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
