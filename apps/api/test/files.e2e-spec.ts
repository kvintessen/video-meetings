import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';
import { setupApp } from './../src/setup-app';
import { decodeJwt } from './utils/jwt';

const MEETINGS_URL = '/meetings';

interface RegisteredUser {
  accessToken: string;
  userId: string;
  email: string;
}

describe('Files (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let storageDir: string;
  let userCounter: number;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    setupApp(app);
    await app.init();

    prisma = app.get(PrismaService);
    storageDir = app
      .get(ConfigService)
      .getOrThrow<string>('MEETING_FILES_STORAGE_DIR');
  });

  // Тесты работают с реальной базой (.env.test) — порядок важен из-за FK:
  // сначала файлы/участники, потом встречи, потом пользователи.
  beforeEach(async () => {
    await prisma.meetingFile.deleteMany();
    await prisma.meetingParticipant.deleteMany();
    await prisma.meeting.deleteMany();
    await prisma.user.deleteMany();
    userCounter = 0;
  });

  afterAll(async () => {
    await app.close();
    await fs.rm(storageDir, { recursive: true, force: true });
  });

  const registerUser = async (): Promise<RegisteredUser> => {
    userCounter += 1;
    const email = `user${userCounter}@example.com`;

    const response = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email,
        password: 'correct-password',
        confirmPassword: 'correct-password',
      })
      .expect(201);

    const accessToken = (response.body as { accessToken: string }).accessToken;

    return {
      accessToken,
      email,
      userId: decodeJwt(accessToken).payload.sub,
    };
  };

  const createMeeting = async (token: string): Promise<string> => {
    const response = await request(app.getHttpServer())
      .post(MEETINGS_URL)
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Sprint planning' })
      .expect(201);

    return (response.body as { id: string }).id;
  };

  const uploadFile = (
    token: string | undefined,
    meetingId: string,
    category: string | undefined,
    attach?: { buffer: Buffer; filename: string; contentType: string },
  ) => {
    const url = `${MEETINGS_URL}/${meetingId}/files${
      category !== undefined ? `?category=${category}` : ''
    }`;
    const req = request(app.getHttpServer()).post(url);
    const authed = token ? req.set('Authorization', `Bearer ${token}`) : req;

    return attach
      ? authed.attach('file', attach.buffer, {
          filename: attach.filename,
          contentType: attach.contentType,
        })
      : authed;
  };

  describe(`POST ${MEETINGS_URL}/:meetingId/files`, () => {
    it('возвращает 201 и сохраняет метаданные записи (RECORDING)', async () => {
      const organizer = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);

      const response = await uploadFile(
        organizer.accessToken,
        meetingId,
        'RECORDING',
        {
          buffer: Buffer.from('fake audio content'),
          filename: 'call.mp3',
          contentType: 'audio/mpeg',
        },
      ).expect(201);

      expect(response.body).toMatchObject({
        meetingId,
        uploadedById: organizer.userId,
        category: 'RECORDING',
        originalName: 'call.mp3',
        mimeType: 'audio/mpeg',
        sizeBytes: Buffer.from('fake audio content').length,
      });
      expect(response.body).not.toHaveProperty('storagePath');
    });

    it('возвращает 201 и сохраняет метаданные вложения (ATTACHMENT)', async () => {
      const organizer = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);

      const response = await uploadFile(
        organizer.accessToken,
        meetingId,
        'ATTACHMENT',
        {
          buffer: Buffer.from('%PDF-1.4 fake pdf content'),
          filename: 'slides.pdf',
          contentType: 'application/pdf',
        },
      ).expect(201);

      expect(response.body).toMatchObject({
        meetingId,
        category: 'ATTACHMENT',
        originalName: 'slides.pdf',
        mimeType: 'application/pdf',
      });
    });

    it('сохраняет файл на диске под сгенерированным именем и запись в базе', async () => {
      const organizer = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);

      const response = await uploadFile(
        organizer.accessToken,
        meetingId,
        'ATTACHMENT',
        {
          buffer: Buffer.from('content'),
          filename: 'notes.pdf',
          contentType: 'application/pdf',
        },
      ).expect(201);

      const fileId = (response.body as { id: string }).id;
      const stored = await prisma.meetingFile.findUnique({
        where: { id: fileId },
      });

      expect(stored).not.toBeNull();
      expect(stored!.storagePath).not.toBe('notes.pdf');

      const onDisk = await fs.readFile(
        path.join(storageDir, stored!.storagePath),
        'utf8',
      );
      expect(onDisk).toBe('content');
    });

    it('возвращает 413 и не сохраняет запись при превышении лимита размера', async () => {
      const organizer = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);

      // Лимит в .env.test — 1 МиБ (1048576 байт).
      const oversized = Buffer.alloc(1048577, 'a');

      await uploadFile(organizer.accessToken, meetingId, 'ATTACHMENT', {
        buffer: oversized,
        filename: 'huge.pdf',
        contentType: 'application/pdf',
      }).expect(413);

      await expect(prisma.meetingFile.count()).resolves.toBe(0);
    });

    it('возвращает 400 и не сохраняет запись при неподдерживаемом mime-типе', async () => {
      const organizer = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);

      await uploadFile(organizer.accessToken, meetingId, 'ATTACHMENT', {
        buffer: Buffer.from('MZ fake exe content'),
        filename: 'virus.exe',
        contentType: 'application/x-msdownload',
      }).expect(400);

      await expect(prisma.meetingFile.count()).resolves.toBe(0);
    });

    it('удаляет файл с диска, если mime-тип отклонён', async () => {
      const organizer = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);

      const beforeFiles = await fs.readdir(storageDir).catch(() => []);

      await uploadFile(organizer.accessToken, meetingId, 'ATTACHMENT', {
        buffer: Buffer.from('MZ fake exe content'),
        filename: 'virus.exe',
        contentType: 'application/x-msdownload',
      }).expect(400);

      const afterFiles = await fs.readdir(storageDir).catch(() => []);
      expect(afterFiles.length).toBe(beforeFiles.length);
    });

    it('возвращает 400 при отсутствии файла', async () => {
      const organizer = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);

      await uploadFile(organizer.accessToken, meetingId, 'ATTACHMENT').expect(
        400,
      );
    });

    it('возвращает 400 при невалидной категории', async () => {
      const organizer = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);

      await uploadFile(organizer.accessToken, meetingId, 'NOT_A_CATEGORY', {
        buffer: Buffer.from('content'),
        filename: 'notes.pdf',
        contentType: 'application/pdf',
      }).expect(400);
    });

    it('возвращает 401 без токена', async () => {
      const organizer = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);

      await uploadFile(undefined, meetingId, 'ATTACHMENT', {
        buffer: Buffer.from('content'),
        filename: 'notes.pdf',
        contentType: 'application/pdf',
      }).expect(401);
    });

    it('возвращает 403, когда вызывающий не участник встречи', async () => {
      const organizer = await registerUser();
      const outsider = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);

      await uploadFile(outsider.accessToken, meetingId, 'ATTACHMENT', {
        buffer: Buffer.from('content'),
        filename: 'notes.pdf',
        contentType: 'application/pdf',
      }).expect(403);
    });

    it('возвращает 404 для несуществующей встречи', async () => {
      const organizer = await registerUser();

      await uploadFile(
        organizer.accessToken,
        '00000000-0000-4000-8000-000000000000',
        'ATTACHMENT',
        {
          buffer: Buffer.from('content'),
          filename: 'notes.pdf',
          contentType: 'application/pdf',
        },
      ).expect(404);
    });
  });
});
