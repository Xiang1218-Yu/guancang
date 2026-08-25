import { UserRole } from '../entities/enums';

/** JWT payload 结构，守卫校验后挂到 request.user 上 */
export interface AuthUser {
  sub: string;
  username: string;
  displayName: string;
  role: UserRole;
}
