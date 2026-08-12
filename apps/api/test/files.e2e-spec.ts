import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import jwt from 'jsonwebtoken';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';
import { setupApp } from './../src/setup-app';
import { decodeJwt } from './utils/jwt';

// Совпадает с JWT_SECRET из .env.test — нужен, чтобы подписать заведомо
// истёкший upload-токен напрямую, минуя UploadTokenService (единственный
// способ получить такой токен для теста «отклоняет истёкший upload-токен»).
const JWT_SECRET = 'e2e-test-secret';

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

  const issueUploadToken = async (
    accessToken: string,
    meetingId: string,
  ): Promise<string> => {
    const response = await request(app.getHttpServer())
      .post(`${MEETINGS_URL}/${meetingId}/upload-token`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(201);

    return (response.body as { uploadToken: string }).uploadToken;
  };

  const signExpiredUploadToken = (userId: string, meetingId: string): string =>
    jwt.sign({ sub: userId, meetingId, scope: 'file-upload' }, JWT_SECRET, {
      expiresIn: -1,
    });

  describe(`POST ${MEETINGS_URL}/:meetingId/files`, () => {
    it('возвращает 201 и сохраняет метаданные записи (RECORDING)', async () => {
      const organizer = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);
      const uploadToken = await issueUploadToken(
        organizer.accessToken,
        meetingId,
      );

      const response = await uploadFile(uploadToken, meetingId, 'RECORDING', {
        buffer: Buffer.from('fake audio content'),
        filename: 'call.mp3',
        contentType: 'audio/mpeg',
      }).expect(201);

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
      const uploadToken = await issueUploadToken(
        organizer.accessToken,
        meetingId,
      );

      const response = await uploadFile(uploadToken, meetingId, 'ATTACHMENT', {
        buffer: Buffer.from('%PDF-1.4 fake pdf content'),
        filename: 'slides.pdf',
        contentType: 'application/pdf',
      }).expect(201);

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
      const uploadToken = await issueUploadToken(
        organizer.accessToken,
        meetingId,
      );

      const response = await uploadFile(uploadToken, meetingId, 'ATTACHMENT', {
        buffer: Buffer.from('content'),
        filename: 'notes.pdf',
        contentType: 'application/pdf',
      }).expect(201);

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
      const uploadToken = await issueUploadToken(
        organizer.accessToken,
        meetingId,
      );

      // Лимит в .env.test — 1 МиБ (1048576 байт).
      const oversized = Buffer.alloc(1048577, 'a');

      await uploadFile(uploadToken, meetingId, 'ATTACHMENT', {
        buffer: oversized,
        filename: 'huge.pdf',
        contentType: 'application/pdf',
      }).expect(413);

      await expect(prisma.meetingFile.count()).resolves.toBe(0);
    });

    it('возвращает 400 и не сохраняет запись при неподдерживаемом mime-типе', async () => {
      const organizer = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);
      const uploadToken = await issueUploadToken(
        organizer.accessToken,
        meetingId,
      );

      await uploadFile(uploadToken, meetingId, 'ATTACHMENT', {
        buffer: Buffer.from('MZ fake exe content'),
        filename: 'virus.exe',
        contentType: 'application/x-msdownload',
      }).expect(400);

      await expect(prisma.meetingFile.count()).resolves.toBe(0);
    });

    it('удаляет файл с диска, если mime-тип отклонён', async () => {
      const organizer = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);
      const uploadToken = await issueUploadToken(
        organizer.accessToken,
        meetingId,
      );

      const beforeFiles = await fs.readdir(storageDir).catch(() => []);

      await uploadFile(uploadToken, meetingId, 'ATTACHMENT', {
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
      const uploadToken = await issueUploadToken(
        organizer.accessToken,
        meetingId,
      );

      await uploadFile(uploadToken, meetingId, 'ATTACHMENT').expect(400);
    });

    it('возвращает 400 при невалидной категории', async () => {
      const organizer = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);
      const uploadToken = await issueUploadToken(
        organizer.accessToken,
        meetingId,
      );

      await uploadFile(uploadToken, meetingId, 'NOT_A_CATEGORY', {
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

    it('возвращает 401 с полноценным access-токеном вместо upload-токена', async () => {
      const organizer = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);

      await uploadFile(organizer.accessToken, meetingId, 'ATTACHMENT', {
        buffer: Buffer.from('content'),
        filename: 'notes.pdf',
        contentType: 'application/pdf',
      }).expect(401);
    });

    it('возвращает 403, когда upload-токен выдан для другой встречи', async () => {
      const organizer = await registerUser();
      const outsider = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);
      const otherMeetingId = await createMeeting(outsider.accessToken);
      const uploadTokenForOtherMeeting = await issueUploadToken(
        outsider.accessToken,
        otherMeetingId,
      );

      await uploadFile(uploadTokenForOtherMeeting, meetingId, 'ATTACHMENT', {
        buffer: Buffer.from('content'),
        filename: 'notes.pdf',
        contentType: 'application/pdf',
      }).expect(403);
    });

    it('возвращает 401 с истёкшим upload-токеном', async () => {
      const organizer = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);
      const expiredUploadToken = signExpiredUploadToken(
        organizer.userId,
        meetingId,
      );

      await uploadFile(expiredUploadToken, meetingId, 'ATTACHMENT', {
        buffer: Buffer.from('content'),
        filename: 'notes.pdf',
        contentType: 'application/pdf',
      }).expect(401);
    });
  });

  describe(`GET ${MEETINGS_URL}/:meetingId/files`, () => {
    it('возвращает 200 и список метаданных файлов встречи', async () => {
      const organizer = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);
      const uploadToken = await issueUploadToken(
        organizer.accessToken,
        meetingId,
      );

      const upload1 = await uploadFile(uploadToken, meetingId, 'ATTACHMENT', {
        buffer: Buffer.from('content'),
        filename: 'notes.pdf',
        contentType: 'application/pdf',
      }).expect(201);

      const upload2 = await uploadFile(uploadToken, meetingId, 'RECORDING', {
        buffer: Buffer.from('fake audio content'),
        filename: 'call.mp3',
        contentType: 'audio/mpeg',
      }).expect(201);

      const response = await request(app.getHttpServer())
        .get(`${MEETINGS_URL}/${meetingId}/files`)
        .set('Authorization', `Bearer ${organizer.accessToken}`)
        .expect(200);

      const body = response.body as { id: string }[];
      expect(body).toHaveLength(2);
      expect(body.map((file) => file.id).sort()).toEqual(
        [
          (upload1.body as { id: string }).id,
          (upload2.body as { id: string }).id,
        ].sort(),
      );
      expect(body[0]).not.toHaveProperty('storagePath');
    });

    it('возвращает 200 и пустой список, если файлов ещё нет', async () => {
      const organizer = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);

      const response = await request(app.getHttpServer())
        .get(`${MEETINGS_URL}/${meetingId}/files`)
        .set('Authorization', `Bearer ${organizer.accessToken}`)
        .expect(200);

      expect(response.body).toEqual([]);
    });

    it('возвращает 401 без токена', async () => {
      const organizer = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);

      await request(app.getHttpServer())
        .get(`${MEETINGS_URL}/${meetingId}/files`)
        .expect(401);
    });

    it('возвращает 403, когда вызывающий не участник встречи', async () => {
      const organizer = await registerUser();
      const outsider = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);

      await request(app.getHttpServer())
        .get(`${MEETINGS_URL}/${meetingId}/files`)
        .set('Authorization', `Bearer ${outsider.accessToken}`)
        .expect(403);
    });

    it('возвращает 401 с upload-токеном вместо access-токена', async () => {
      const organizer = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);
      const uploadToken = await issueUploadToken(
        organizer.accessToken,
        meetingId,
      );

      await request(app.getHttpServer())
        .get(`${MEETINGS_URL}/${meetingId}/files`)
        .set('Authorization', `Bearer ${uploadToken}`)
        .expect(401);
    });

    it('возвращает 404 для несуществующей встречи', async () => {
      const organizer = await registerUser();

      await request(app.getHttpServer())
        .get(`${MEETINGS_URL}/00000000-0000-4000-8000-000000000000/files`)
        .set('Authorization', `Bearer ${organizer.accessToken}`)
        .expect(404);
    });
  });

  describe(`GET ${MEETINGS_URL}/:meetingId/files/:fileId`, () => {
    it('возвращает 200, содержимое файла и корректные заголовки', async () => {
      const organizer = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);
      const uploadToken = await issueUploadToken(
        organizer.accessToken,
        meetingId,
      );
      const content = '%PDF-1.4 fake pdf content';

      const upload = await uploadFile(uploadToken, meetingId, 'ATTACHMENT', {
        buffer: Buffer.from(content),
        filename: 'slides.pdf',
        contentType: 'application/pdf',
      }).expect(201);
      const fileId = (upload.body as { id: string }).id;

      const response = await request(app.getHttpServer())
        .get(`${MEETINGS_URL}/${meetingId}/files/${fileId}`)
        .set('Authorization', `Bearer ${organizer.accessToken}`)
        .buffer(true)
        .parse((res, callback) => {
          const chunks: Buffer[] = [];
          res.on('data', (chunk: Buffer) => chunks.push(chunk));
          res.on('end', () => callback(null, Buffer.concat(chunks)));
        })
        .expect(200);

      expect(response.headers['content-type']).toContain('application/pdf');
      expect(response.headers['content-disposition']).toContain('slides.pdf');
      expect((response.body as Buffer).toString('utf8')).toBe(content);
    });

    it('возвращает 401 без токена', async () => {
      const organizer = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);
      const uploadToken = await issueUploadToken(
        organizer.accessToken,
        meetingId,
      );
      const upload = await uploadFile(uploadToken, meetingId, 'ATTACHMENT', {
        buffer: Buffer.from('content'),
        filename: 'notes.pdf',
        contentType: 'application/pdf',
      }).expect(201);

      await request(app.getHttpServer())
        .get(
          `${MEETINGS_URL}/${meetingId}/files/${(upload.body as { id: string }).id}`,
        )
        .expect(401);
    });

    it('возвращает 401 с upload-токеном вместо access-токена', async () => {
      const organizer = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);
      const uploadToken = await issueUploadToken(
        organizer.accessToken,
        meetingId,
      );
      const upload = await uploadFile(uploadToken, meetingId, 'ATTACHMENT', {
        buffer: Buffer.from('content'),
        filename: 'notes.pdf',
        contentType: 'application/pdf',
      }).expect(201);

      await request(app.getHttpServer())
        .get(
          `${MEETINGS_URL}/${meetingId}/files/${(upload.body as { id: string }).id}`,
        )
        .set('Authorization', `Bearer ${uploadToken}`)
        .expect(401);
    });

    it('возвращает 403, когда вызывающий не участник встречи', async () => {
      const organizer = await registerUser();
      const outsider = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);
      const uploadToken = await issueUploadToken(
        organizer.accessToken,
        meetingId,
      );
      const upload = await uploadFile(uploadToken, meetingId, 'ATTACHMENT', {
        buffer: Buffer.from('content'),
        filename: 'notes.pdf',
        contentType: 'application/pdf',
      }).expect(201);

      await request(app.getHttpServer())
        .get(
          `${MEETINGS_URL}/${meetingId}/files/${(upload.body as { id: string }).id}`,
        )
        .set('Authorization', `Bearer ${outsider.accessToken}`)
        .expect(403);
    });

    it('возвращает 404 для несуществующего файла', async () => {
      const organizer = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);

      await request(app.getHttpServer())
        .get(
          `${MEETINGS_URL}/${meetingId}/files/00000000-0000-4000-8000-000000000000`,
        )
        .set('Authorization', `Bearer ${organizer.accessToken}`)
        .expect(404);
    });

    it('возвращает 404 для несуществующей встречи', async () => {
      const organizer = await registerUser();

      await request(app.getHttpServer())
        .get(
          `${MEETINGS_URL}/00000000-0000-4000-8000-000000000000/files/00000000-0000-4000-8000-000000000000`,
        )
        .set('Authorization', `Bearer ${organizer.accessToken}`)
        .expect(404);
    });

    it('возвращает 404, если файл принадлежит другой встрече', async () => {
      const organizer = await registerUser();
      const meetingId1 = await createMeeting(organizer.accessToken);
      const meetingId2 = await createMeeting(organizer.accessToken);
      const uploadToken1 = await issueUploadToken(
        organizer.accessToken,
        meetingId1,
      );

      const upload = await uploadFile(uploadToken1, meetingId1, 'ATTACHMENT', {
        buffer: Buffer.from('content'),
        filename: 'notes.pdf',
        contentType: 'application/pdf',
      }).expect(201);

      await request(app.getHttpServer())
        .get(
          `${MEETINGS_URL}/${meetingId2}/files/${(upload.body as { id: string }).id}`,
        )
        .set('Authorization', `Bearer ${organizer.accessToken}`)
        .expect(404);
    });
  });

  describe(`DELETE ${MEETINGS_URL}/:meetingId/files/:fileId`, () => {
    it('возвращает 204, удаляет запись из базы и файл с диска, если вызывающий — организатор', async () => {
      const organizer = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);
      const uploadToken = await issueUploadToken(
        organizer.accessToken,
        meetingId,
      );

      const upload = await uploadFile(uploadToken, meetingId, 'ATTACHMENT', {
        buffer: Buffer.from('content'),
        filename: 'notes.pdf',
        contentType: 'application/pdf',
      }).expect(201);
      const fileId = (upload.body as { id: string }).id;
      const stored = await prisma.meetingFile.findUniqueOrThrow({
        where: { id: fileId },
      });
      const storedPath = path.join(storageDir, stored.storagePath);
      await expect(fs.access(storedPath)).resolves.toBeUndefined();

      await request(app.getHttpServer())
        .delete(`${MEETINGS_URL}/${meetingId}/files/${fileId}`)
        .set('Authorization', `Bearer ${organizer.accessToken}`)
        .expect(204);

      await expect(
        prisma.meetingFile.findUnique({ where: { id: fileId } }),
      ).resolves.toBeNull();
      await expect(fs.access(storedPath)).rejects.toThrow();

      const listResponse = await request(app.getHttpServer())
        .get(`${MEETINGS_URL}/${meetingId}/files`)
        .set('Authorization', `Bearer ${organizer.accessToken}`)
        .expect(200);
      expect(listResponse.body).toEqual([]);
    });

    it('возвращает 403 и не удаляет файл, когда вызывающий — участник, но не организатор', async () => {
      const organizer = await registerUser();
      const participant = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);

      await request(app.getHttpServer())
        .post(`${MEETINGS_URL}/${meetingId}/participants`)
        .set('Authorization', `Bearer ${organizer.accessToken}`)
        .send({ email: participant.email })
        .expect(201);

      const uploadToken = await issueUploadToken(
        organizer.accessToken,
        meetingId,
      );
      const upload = await uploadFile(uploadToken, meetingId, 'ATTACHMENT', {
        buffer: Buffer.from('content'),
        filename: 'notes.pdf',
        contentType: 'application/pdf',
      }).expect(201);
      const fileId = (upload.body as { id: string }).id;

      await request(app.getHttpServer())
        .delete(`${MEETINGS_URL}/${meetingId}/files/${fileId}`)
        .set('Authorization', `Bearer ${participant.accessToken}`)
        .expect(403);

      await expect(
        prisma.meetingFile.findUnique({ where: { id: fileId } }),
      ).resolves.not.toBeNull();
    });

    it('возвращает 403 и не удаляет файл, когда вызывающий не участник встречи', async () => {
      const organizer = await registerUser();
      const outsider = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);
      const uploadToken = await issueUploadToken(
        organizer.accessToken,
        meetingId,
      );

      const upload = await uploadFile(uploadToken, meetingId, 'ATTACHMENT', {
        buffer: Buffer.from('content'),
        filename: 'notes.pdf',
        contentType: 'application/pdf',
      }).expect(201);
      const fileId = (upload.body as { id: string }).id;

      await request(app.getHttpServer())
        .delete(`${MEETINGS_URL}/${meetingId}/files/${fileId}`)
        .set('Authorization', `Bearer ${outsider.accessToken}`)
        .expect(403);

      await expect(
        prisma.meetingFile.findUnique({ where: { id: fileId } }),
      ).resolves.not.toBeNull();
    });

    it('возвращает 401 без токена', async () => {
      const organizer = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);
      const uploadToken = await issueUploadToken(
        organizer.accessToken,
        meetingId,
      );

      const upload = await uploadFile(uploadToken, meetingId, 'ATTACHMENT', {
        buffer: Buffer.from('content'),
        filename: 'notes.pdf',
        contentType: 'application/pdf',
      }).expect(201);
      const fileId = (upload.body as { id: string }).id;

      await request(app.getHttpServer())
        .delete(`${MEETINGS_URL}/${meetingId}/files/${fileId}`)
        .expect(401);
    });

    it('возвращает 401 с upload-токеном вместо access-токена', async () => {
      const organizer = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);
      const uploadToken = await issueUploadToken(
        organizer.accessToken,
        meetingId,
      );

      const upload = await uploadFile(uploadToken, meetingId, 'ATTACHMENT', {
        buffer: Buffer.from('content'),
        filename: 'notes.pdf',
        contentType: 'application/pdf',
      }).expect(201);
      const fileId = (upload.body as { id: string }).id;

      await request(app.getHttpServer())
        .delete(`${MEETINGS_URL}/${meetingId}/files/${fileId}`)
        .set('Authorization', `Bearer ${uploadToken}`)
        .expect(401);
    });

    it('возвращает 404 для несуществующего файла', async () => {
      const organizer = await registerUser();
      const meetingId = await createMeeting(organizer.accessToken);

      await request(app.getHttpServer())
        .delete(
          `${MEETINGS_URL}/${meetingId}/files/00000000-0000-4000-8000-000000000000`,
        )
        .set('Authorization', `Bearer ${organizer.accessToken}`)
        .expect(404);
    });

    it('возвращает 404 для несуществующей встречи', async () => {
      const organizer = await registerUser();

      await request(app.getHttpServer())
        .delete(
          `${MEETINGS_URL}/00000000-0000-4000-8000-000000000000/files/00000000-0000-4000-8000-000000000000`,
        )
        .set('Authorization', `Bearer ${organizer.accessToken}`)
        .expect(404);
    });

    it('возвращает 404, если файл принадлежит другой встрече', async () => {
      const organizer = await registerUser();
      const meetingId1 = await createMeeting(organizer.accessToken);
      const meetingId2 = await createMeeting(organizer.accessToken);
      const uploadToken1 = await issueUploadToken(
        organizer.accessToken,
        meetingId1,
      );

      const upload = await uploadFile(uploadToken1, meetingId1, 'ATTACHMENT', {
        buffer: Buffer.from('content'),
        filename: 'notes.pdf',
        contentType: 'application/pdf',
      }).expect(201);
      const fileId = (upload.body as { id: string }).id;

      await request(app.getHttpServer())
        .delete(`${MEETINGS_URL}/${meetingId2}/files/${fileId}`)
        .set('Authorization', `Bearer ${organizer.accessToken}`)
        .expect(404);

      await expect(
        prisma.meetingFile.findUnique({ where: { id: fileId } }),
      ).resolves.not.toBeNull();
    });
  });
});
