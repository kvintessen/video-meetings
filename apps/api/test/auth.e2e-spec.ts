import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';
import { setupApp } from './../src/setup-app';
import {
  USERS_REPOSITORY,
  UsersRepository,
} from './../src/users/users.repository';
import { decodeJwt } from './utils/jwt';

const REGISTER_URL = '/auth/register';
const LOGIN_URL = '/auth/login';

const credentials = {
  email: 'user@example.com',
  password: 'correct-password',
  confirmPassword: 'correct-password',
};

describe('Auth (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let users: UsersRepository;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    // Тот же набор глобальных middleware/pipes, что и в main.ts
    setupApp(app);
    await app.init();

    prisma = app.get(PrismaService);
    users = app.get<UsersRepository>(USERS_REPOSITORY);
  });

  // Тесты работают с реальной базой (.env.test), поэтому каждый кейс
  // стартует с пустой таблицей пользователей. meetings/meeting_participants
  // ссылаются на users по FK — чистим их первыми, иначе delete пользователей
  // упадёт, если meetings.e2e-spec.ts оставил встречи с этими организаторами.
  beforeEach(async () => {
    await prisma.meetingParticipant.deleteMany();
    await prisma.meeting.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await app.close();
  });

  const register = (body: unknown) =>
    request(app.getHttpServer()).post(REGISTER_URL).send(body);

  const login = (body: unknown) =>
    request(app.getHttpServer()).post(LOGIN_URL).send(body);

  const accessTokenOf = (response: { body: unknown }): string =>
    (response.body as { accessToken: string }).accessToken;

  describe(`POST ${REGISTER_URL}`, () => {
    it('возвращает 201 и accessToken для нового e-mail', async () => {
      const response = await register(credentials).expect(201);

      expect(response.body).toEqual({
        accessToken: expect.any(String) as string,
      });
    });

    it('возвращает подписанный JWT с id и e-mail пользователя в payload', async () => {
      const response = await register(credentials).expect(201);

      const { header, payload, signature } = decodeJwt(accessTokenOf(response));

      const user = await users.findByEmail(credentials.email);

      expect(header.alg).toBe('HS256');
      expect(signature.length).toBeGreaterThan(0);
      expect(payload).toMatchObject({
        sub: user!.id,
        email: credentials.email,
      });
      expect(payload.exp).toBeGreaterThan(payload.iat);
    });

    it('создаёт пользователя в базе', async () => {
      await expect(users.findByEmail(credentials.email)).resolves.toBeNull();

      await register(credentials).expect(201);

      const user = await users.findByEmail(credentials.email);

      expect(user).not.toBeNull();
      expect(user!.id).toEqual(expect.any(String));
      expect(user!.email).toBe(credentials.email);
    });

    it('хранит пароль только в виде хэша', async () => {
      await register(credentials).expect(201);

      const user = await users.findByEmail(credentials.email);

      expect(user!.passwordHash).toEqual(expect.any(String));
      expect(user!.passwordHash).not.toBe(credentials.password);
      expect(user!.passwordHash).not.toContain(credentials.password);
    });

    it('не возвращает пароль или хэш в ответе', async () => {
      const response = await register(credentials).expect(201);

      expect(JSON.stringify(response.body)).not.toContain(credentials.password);
      expect(response.body).not.toHaveProperty('password');
      expect(response.body).not.toHaveProperty('passwordHash');
    });

    it('выдаёт разным пользователям разные id в токене', async () => {
      const first = await register(credentials).expect(201);
      const second = await register({
        email: 'another@example.com',
        password: credentials.password,
        confirmPassword: credentials.password,
      }).expect(201);

      expect(decodeJwt(accessTokenOf(first)).payload.sub).not.toBe(
        decodeJwt(accessTokenOf(second)).payload.sub,
      );
    });

    it('возвращает 409, если e-mail уже занят, и не создаёт второго пользователя', async () => {
      await register(credentials).expect(201);
      const created = await users.findByEmail(credentials.email);

      const response = await register({
        email: credentials.email,
        password: 'another-password',
        confirmPassword: 'another-password',
      }).expect(409);

      expect(response.body).not.toHaveProperty('accessToken');
      // тот же самый пользователь, повторная регистрация ничего не перезаписала
      const user = await users.findByEmail(credentials.email);
      expect(user!.id).toBe(created!.id);
      expect(user!.passwordHash).toBe(created!.passwordHash);
    });

    it('нормализует e-mail: регистр и пробелы не создают второго пользователя', async () => {
      await register(credentials).expect(201);

      await register({
        email: `  ${credentials.email.toUpperCase()}  `,
        password: credentials.password,
        confirmPassword: credentials.password,
      }).expect(409);
    });

    it.each([
      [
        'e-mail без @',
        {
          email: 'not-an-email',
          password: 'correct-password',
          confirmPassword: 'correct-password',
        },
      ],
      [
        'пустой e-mail',
        {
          email: '',
          password: 'correct-password',
          confirmPassword: 'correct-password',
        },
      ],
      [
        'отсутствующий e-mail',
        { password: 'correct-password', confirmPassword: 'correct-password' },
      ],
      [
        'слишком короткий пароль',
        {
          email: 'a@example.com',
          password: 'short',
          confirmPassword: 'short',
        },
      ],
      [
        'отсутствующий пароль',
        { email: 'a@example.com', confirmPassword: 'correct-password' },
      ],
      [
        'подтверждение пароля не совпадает с паролем',
        {
          email: 'a@example.com',
          password: 'correct-password',
          confirmPassword: 'another-password',
        },
      ],
      [
        'отсутствующее подтверждение пароля',
        { email: 'a@example.com', password: 'correct-password' },
      ],
      ['пустое тело', {}],
    ])('возвращает 400 при невалидном теле: %s', async (_case, body) => {
      const response = await register(body).expect(400);

      expect(response.body).not.toHaveProperty('accessToken');
    });

    it('не создаёт пользователя при невалидном теле', async () => {
      await register({
        email: 'a@example.com',
        password: 'short',
        confirmPassword: 'short',
      }).expect(400);

      await expect(users.findByEmail('a@example.com')).resolves.toBeNull();
    });

    it('не создаёт пользователя, если подтверждение пароля не совпадает', async () => {
      await register({
        email: 'a@example.com',
        password: 'correct-password',
        confirmPassword: 'another-password',
      }).expect(400);

      await expect(users.findByEmail('a@example.com')).resolves.toBeNull();
    });
  });

  describe(`POST ${LOGIN_URL}`, () => {
    it('возвращает 200 и accessToken для зарегистрированного пользователя', async () => {
      await register(credentials).expect(201);

      const response = await login(credentials).expect(200);

      expect(response.body).toEqual({
        accessToken: expect.any(String) as string,
      });
    });

    it('выдаёт токен того же пользователя, что и при регистрации', async () => {
      const registered = await register(credentials).expect(201);
      const loggedIn = await login(credentials).expect(200);

      expect(decodeJwt(accessTokenOf(loggedIn)).payload).toMatchObject({
        sub: decodeJwt(accessTokenOf(registered)).payload.sub,
        email: credentials.email,
      });
    });

    it('находит пользователя по e-mail без учёта регистра и пробелов', async () => {
      await register(credentials).expect(201);

      await login({
        email: `  ${credentials.email.toUpperCase()}  `,
        password: credentials.password,
      }).expect(200);
    });

    it('не создаёт пользователя: логин с незнакомым e-mail оставляет базу пустой', async () => {
      await login(credentials).expect(401);

      await expect(users.findByEmail(credentials.email)).resolves.toBeNull();

      // e-mail по-прежнему свободен — значит логин действительно ничего не создал
      await register(credentials).expect(201);
    });

    it('возвращает 401 при неверном пароле', async () => {
      await register(credentials).expect(201);

      const response = await login({
        email: credentials.email,
        password: 'wrong-password',
      }).expect(401);

      expect(response.body).not.toHaveProperty('accessToken');
    });

    it('не меняет пользователя при неудачном логине', async () => {
      await register(credentials).expect(201);
      const before = await users.findByEmail(credentials.email);

      await login({
        email: credentials.email,
        password: 'wrong-password',
      }).expect(401);

      await expect(users.findByEmail(credentials.email)).resolves.toEqual(
        before,
      );
    });

    it('отвечает одинаково на неверный пароль и несуществующий e-mail', async () => {
      await register(credentials).expect(201);

      const wrongPassword = await login({
        email: credentials.email,
        password: 'wrong-password',
      }).expect(401);

      const unknownEmail = await login({
        email: 'nobody@example.com',
        password: credentials.password,
      }).expect(401);

      expect(unknownEmail.body).toEqual(wrongPassword.body);
    });

    it.each([
      ['e-mail без @', { email: 'not-an-email', password: 'correct-password' }],
      ['отсутствующий e-mail', { password: 'correct-password' }],
      ['отсутствующий пароль', { email: 'user@example.com' }],
      ['пустое тело', {}],
    ])('возвращает 400 при невалидном теле: %s', async (_case, body) => {
      const response = await login(body).expect(400);

      expect(response.body).not.toHaveProperty('accessToken');
    });
  });
});
