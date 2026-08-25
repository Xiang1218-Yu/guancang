import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../database/entities/user.entity';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  findAll(): Promise<User[]> {
    return this.userRepo.find({ order: { role: 'ASC', name: 'ASC' } });
  }

  async findById(id: string): Promise<User | null> {
    if (!id) return null;
    return this.userRepo.findOne({ where: { id } });
  }
}
