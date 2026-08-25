import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { User, UserRole } from '../../entities';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly jwtService: JwtService,
  ) {}

  async validateUser(username: string, password: string): Promise<User> {
    const user = await this.userRepo.findOne({ where: { username } });
    if (!user) throw new UnauthorizedException('用户名或密码错误');
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('用户名或密码错误');
    return user;
  }

  async login(username: string, password: string) {
    const user = await this.validateUser(username, password);
    const payload = { sub: user.id, username: user.username, roles: user.roles };
    return {
      accessToken: this.jwtService.sign(payload),
      user: {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        roles: user.roles,
        department: user.department,
        email: user.email,
      },
    };
  }

  async selfRegister(data: {
    username: string;
    password: string;
    displayName: string;
    department?: string;
    email?: string;
  }) {
    return this.createUser({
      ...data,
      roles: [UserRole.RESTORER],
    });
  }

  async adminCreateUser(data: {
    username: string;
    password: string;
    displayName: string;
    roles: UserRole[];
    department?: string;
    email?: string;
  }) {
    return this.createUser(data);
  }

  private async createUser(data: {
    username: string;
    password: string;
    displayName: string;
    roles: UserRole[];
    department?: string;
    email?: string;
  }) {
    const existing = await this.userRepo.findOne({ where: { username: data.username } });
    if (existing) throw new ConflictException('用户名已存在');
    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = this.userRepo.create({
      username: data.username,
      passwordHash,
      displayName: data.displayName,
      roles: data.roles,
      department: data.department,
      email: data.email,
    });
    await this.userRepo.save(user);
    return this.login(data.username, data.password);
  }

  async findById(id: string): Promise<User | null> {
    return this.userRepo.findOne({ where: { id } });
  }

  async ensureSeedUsers() {
    const count = await this.userRepo.count();
    if (count > 0) return;
    const seed = [
      {
        username: 'restorer',
        password: 'restorer123',
        displayName: '李修复师',
        roles: [UserRole.RESTORER],
        department: '修复部',
        email: 'restorer@museum.cn',
      },
      {
        username: 'manager',
        password: 'manager123',
        displayName: '王管理员',
        roles: [UserRole.COLLECTION_MANAGER],
        department: '藏品管理部',
        email: 'manager@museum.cn',
      },
      {
        username: 'committee',
        password: 'committee123',
        displayName: '张委员',
        roles: [UserRole.COMMITTEE_MEMBER],
        department: '学术委员会',
        email: 'committee@museum.cn',
      },
      {
        username: 'admin',
        password: 'admin123',
        displayName: '系统管理员',
        roles: [UserRole.ADMIN, UserRole.RESTORER, UserRole.COLLECTION_MANAGER, UserRole.COMMITTEE_MEMBER],
        department: '信息中心',
        email: 'admin@museum.cn',
      },
    ];
    for (const u of seed) {
      const passwordHash = await bcrypt.hash(u.password, 10);
      await this.userRepo.save(
        this.userRepo.create({ ...u, passwordHash }),
      );
    }
    console.log('Seed users created');
  }

  async listUsers() {
    const users = await this.userRepo.find({ order: { createdAt: 'DESC' } });
    return users.map(({ passwordHash, ...rest }) => rest);
  }
}
