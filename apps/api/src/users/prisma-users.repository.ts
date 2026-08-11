import { ConflictException, Injectable } from '@nestjs/common';
import { isUniqueConstraintViolation } from '../prisma/prisma-errors';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserData, User, UsersRepository } from './users.repository';

@Injectable()
export class PrismaUsersRepository implements UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async create(data: CreateUserData): Promise<User> {
    try {
      return await this.prisma.user.create({ data });
    } catch (error) {
      // Гонка между проверкой занятости e-mail и вставкой: последнее слово
      // за уникальным индексом в базе.
      if (isUniqueConstraintViolation(error)) {
        throw new ConflictException(
          'Пользователь с таким e-mail уже существует',
        );
      }

      throw error;
    }
  }
}
