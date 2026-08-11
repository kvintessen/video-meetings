export interface User {
  id: string;
  email: string;
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateUserData {
  email: string;
  passwordHash: string;
}

/**
 * Абстракция над хранилищем пользователей: auth-слой не знает про Prisma.
 * Реализация регистрируется по токену USERS_REPOSITORY.
 */
export interface UsersRepository {
  findByEmail(email: string): Promise<User | null>;
  create(data: CreateUserData): Promise<User>;
}

export const USERS_REPOSITORY = Symbol('USERS_REPOSITORY');
