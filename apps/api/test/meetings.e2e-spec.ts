import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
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

describe('Meetings (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let userCounter: number;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    setupApp(app);
    await app.init();

    prisma = app.get(PrismaService);
  });

  // Тесты работают с реальной базой (.env.test) — порядок важен из-за FK:
  // сначала участники, потом встречи, потом пользователи.
  beforeEach(async () => {
    await prisma.meetingParticipant.deleteMany();
    await prisma.meeting.deleteMany();
    await prisma.user.deleteMany();
    userCounter = 0;
  });

  afterAll(async () => {
    await app.close();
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

  const createMeeting = (
    token: string,
    body: unknown = { title: 'Sprint planning' },
  ) =>
    request(app.getHttpServer())
      .post(MEETINGS_URL)
      .set('Authorization', `Bearer ${token}`)
      .send(body);

  const getMeeting = (token: string | undefined, meetingId: string) => {
    const req = request(app.getHttpServer()).get(
      `${MEETINGS_URL}/${meetingId}`,
    );

    return token ? req.set('Authorization', `Bearer ${token}`) : req;
  };

  const addParticipant = (
    token: string | undefined,
    meetingId: string,
    body: unknown,
  ) => {
    const req = request(app.getHttpServer())
      .post(`${MEETINGS_URL}/${meetingId}/participants`)
      .send(body);

    return token ? req.set('Authorization', `Bearer ${token}`) : req;
  };

  const issueUploadToken = (token: string | undefined, meetingId: string) => {
    const req = request(app.getHttpServer()).post(
      `${MEETINGS_URL}/${meetingId}/upload-token`,
    );

    return token ? req.set('Authorization', `Bearer ${token}`) : req;
  };

  describe(`POST ${MEETINGS_URL}`, () => {
    it('возвращает 201 и создаёт встречу для аутентифицированного пользователя', async () => {
      const organizer = await registerUser();

      const response = await createMeeting(organizer.accessToken, {
        title: 'Sprint planning',
      }).expect(201);

      expect(response.body).toMatchObject({
        id: expect.any(String) as string,
        title: 'Sprint planning',
        organizerId: organizer.userId,
      });
    });

    it('делает создателя организатором и первым участником', async () => {
      const organizer = await registerUser();

      const response = await createMeeting(organizer.accessToken).expect(201);

      expect(response.body).toMatchObject({
        organizerId: organizer.userId,
        participants: [{ userId: organizer.userId, email: organizer.email }],
      });
    });

    it('сохраняет встречу и участника в базе', async () => {
      const organizer = await registerUser();

      const response = await createMeeting(organizer.accessToken).expect(201);
      const meetingId = (response.body as { id: string }).id;

      const meeting = await prisma.meeting.findUnique({
        where: { id: meetingId },
        include: { participants: true },
      });

      expect(meeting).not.toBeNull();
      expect(meeting!.organizerId).toBe(organizer.userId);
      expect(meeting!.participants).toHaveLength(1);
      expect(meeting!.participants[0].userId).toBe(organizer.userId);
    });

    it('возвращает 401 без токена', async () => {
      await request(app.getHttpServer())
        .post(MEETINGS_URL)
        .send({ title: 'Sprint planning' })
        .expect(401);
    });

    it('возвращает 401 с невалидным токеном', async () => {
      await request(app.getHttpServer())
        .post(MEETINGS_URL)
        .set('Authorization', 'Bearer not-a-real-token')
        .send({ title: 'Sprint planning' })
        .expect(401);
    });

    it('возвращает 401 с upload-токеном вместо access-токена', async () => {
      const organizer = await registerUser();
      const created = await createMeeting(organizer.accessToken).expect(201);
      const meetingId = (created.body as { id: string }).id;

      const { uploadToken } = (
        await issueUploadToken(organizer.accessToken, meetingId).expect(201)
      ).body as { uploadToken: string };

      await createMeeting(uploadToken, { title: 'Another meeting' }).expect(
        401,
      );
    });

    it('не создаёт встречу без токена', async () => {
      await request(app.getHttpServer())
        .post(MEETINGS_URL)
        .send({ title: 'Sprint planning' })
        .expect(401);

      await expect(prisma.meeting.count()).resolves.toBe(0);
    });

    it.each([
      ['пустой title', { title: '' }],
      ['отсутствующий title', {}],
      ['title не строка', { title: 42 }],
    ])('возвращает 400 при невалидном теле: %s', async (_case, body) => {
      const organizer = await registerUser();

      await createMeeting(organizer.accessToken, body).expect(400);
    });
  });

  describe(`GET ${MEETINGS_URL}/:meetingId`, () => {
    it('возвращает 200 с данными встречи и списком участников для организатора', async () => {
      const organizer = await registerUser();
      const created = await createMeeting(organizer.accessToken).expect(201);
      const meetingId = (created.body as { id: string }).id;

      const response = await getMeeting(
        organizer.accessToken,
        meetingId,
      ).expect(200);

      expect(response.body).toMatchObject({
        id: meetingId,
        title: 'Sprint planning',
        organizerId: organizer.userId,
        participants: [{ userId: organizer.userId, email: organizer.email }],
      });
    });

    it('возвращает 200 для участника, добавленного после создания', async () => {
      const organizer = await registerUser();
      const participant = await registerUser();
      const created = await createMeeting(organizer.accessToken).expect(201);
      const meetingId = (created.body as { id: string }).id;

      await addParticipant(organizer.accessToken, meetingId, {
        email: participant.email,
      }).expect(201);

      const response = await getMeeting(
        participant.accessToken,
        meetingId,
      ).expect(200);

      expect(
        (response.body as { participants: { userId: string }[] }).participants,
      ).toHaveLength(2);
    });

    it('возвращает 401 без токена', async () => {
      const organizer = await registerUser();
      const created = await createMeeting(organizer.accessToken).expect(201);
      const meetingId = (created.body as { id: string }).id;

      await getMeeting(undefined, meetingId).expect(401);
    });

    it('возвращает 403 для аутентифицированного пользователя, не являющегося участником', async () => {
      const organizer = await registerUser();
      const outsider = await registerUser();
      const created = await createMeeting(organizer.accessToken).expect(201);
      const meetingId = (created.body as { id: string }).id;

      await getMeeting(outsider.accessToken, meetingId).expect(403);
    });

    it('возвращает 401 с upload-токеном вместо access-токена', async () => {
      const organizer = await registerUser();
      const created = await createMeeting(organizer.accessToken).expect(201);
      const meetingId = (created.body as { id: string }).id;

      const { uploadToken } = (
        await issueUploadToken(organizer.accessToken, meetingId).expect(201)
      ).body as { uploadToken: string };

      await getMeeting(uploadToken, meetingId).expect(401);
    });

    it('возвращает 404 для несуществующей встречи', async () => {
      const user = await registerUser();

      await getMeeting(
        user.accessToken,
        '00000000-0000-4000-8000-000000000000',
      ).expect(404);
    });
  });

  describe(`POST ${MEETINGS_URL}/:meetingId/participants`, () => {
    it('возвращает 201 и добавляет участника, когда вызывающий — участник встречи', async () => {
      const organizer = await registerUser();
      const newParticipant = await registerUser();
      const created = await createMeeting(organizer.accessToken).expect(201);
      const meetingId = (created.body as { id: string }).id;

      const response = await addParticipant(organizer.accessToken, meetingId, {
        email: newParticipant.email,
      }).expect(201);

      expect(
        (response.body as { participants: { userId: string }[] }).participants,
      ).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ userId: newParticipant.userId }),
        ]),
      );
    });

    it('сохраняет нового участника в базе', async () => {
      const organizer = await registerUser();
      const newParticipant = await registerUser();
      const created = await createMeeting(organizer.accessToken).expect(201);
      const meetingId = (created.body as { id: string }).id;

      await addParticipant(organizer.accessToken, meetingId, {
        email: newParticipant.email,
      }).expect(201);

      const participants = await prisma.meetingParticipant.findMany({
        where: { meetingId },
      });

      expect(participants).toHaveLength(2);
      expect(participants.map((p) => p.userId)).toContain(
        newParticipant.userId,
      );
    });

    it('возвращает 401 без токена', async () => {
      const organizer = await registerUser();
      const newParticipant = await registerUser();
      const created = await createMeeting(organizer.accessToken).expect(201);
      const meetingId = (created.body as { id: string }).id;

      await addParticipant(undefined, meetingId, {
        email: newParticipant.email,
      }).expect(401);
    });

    it('возвращает 403, когда вызывающий не участник встречи', async () => {
      const organizer = await registerUser();
      const outsider = await registerUser();
      const newParticipant = await registerUser();
      const created = await createMeeting(organizer.accessToken).expect(201);
      const meetingId = (created.body as { id: string }).id;

      await addParticipant(outsider.accessToken, meetingId, {
        email: newParticipant.email,
      }).expect(403);
    });

    it('возвращает 404 для несуществующей встречи', async () => {
      const organizer = await registerUser();

      await addParticipant(
        organizer.accessToken,
        '00000000-0000-4000-8000-000000000000',
        { email: organizer.email },
      ).expect(404);
    });

    it('возвращает 404, если пользователь с таким e-mail не найден', async () => {
      const organizer = await registerUser();
      const created = await createMeeting(organizer.accessToken).expect(201);
      const meetingId = (created.body as { id: string }).id;

      await addParticipant(organizer.accessToken, meetingId, {
        email: 'nobody@example.com',
      }).expect(404);
    });

    it('возвращает 409, если пользователь уже участник встречи', async () => {
      const organizer = await registerUser();
      const created = await createMeeting(organizer.accessToken).expect(201);
      const meetingId = (created.body as { id: string }).id;

      await addParticipant(organizer.accessToken, meetingId, {
        email: organizer.email,
      }).expect(409);
    });

    it('не добавляет дубликат участника при 409', async () => {
      const organizer = await registerUser();
      const created = await createMeeting(organizer.accessToken).expect(201);
      const meetingId = (created.body as { id: string }).id;

      await addParticipant(organizer.accessToken, meetingId, {
        email: organizer.email,
      }).expect(409);

      const participants = await prisma.meetingParticipant.findMany({
        where: { meetingId },
      });

      expect(participants).toHaveLength(1);
    });

    it.each([
      ['e-mail без @', { email: 'not-an-email' }],
      ['отсутствующий e-mail', {}],
    ])('возвращает 400 при невалидном теле: %s', async (_case, body) => {
      const organizer = await registerUser();
      const created = await createMeeting(organizer.accessToken).expect(201);
      const meetingId = (created.body as { id: string }).id;

      await addParticipant(organizer.accessToken, meetingId, body).expect(400);
    });
  });

  describe(`POST ${MEETINGS_URL}/:meetingId/upload-token`, () => {
    it('возвращает 201 и upload-токен с claims sub/meetingId/scope для участника', async () => {
      const organizer = await registerUser();
      const created = await createMeeting(organizer.accessToken).expect(201);
      const meetingId = (created.body as { id: string }).id;

      const response = await issueUploadToken(
        organizer.accessToken,
        meetingId,
      ).expect(201);

      const body = response.body as { uploadToken: string; expiresAt: string };

      expect(body.uploadToken).toEqual(expect.any(String));
      expect(new Date(body.expiresAt).toString()).not.toBe('Invalid Date');

      const { payload } = decodeJwt(body.uploadToken);

      expect(payload).toMatchObject({
        sub: organizer.userId,
        meetingId,
        scope: 'file-upload',
      });
    });

    it('возвращает upload-токен, срок жизни которого короче access-токена', async () => {
      const organizer = await registerUser();
      const created = await createMeeting(organizer.accessToken).expect(201);
      const meetingId = (created.body as { id: string }).id;

      const response = await issueUploadToken(
        organizer.accessToken,
        meetingId,
      ).expect(201);

      const { payload: accessPayload } = decodeJwt(organizer.accessToken);
      const { payload: uploadPayload } = decodeJwt(
        (response.body as { uploadToken: string }).uploadToken,
      );

      const accessTtl = accessPayload.exp - accessPayload.iat;
      const uploadTtl = uploadPayload.exp - uploadPayload.iat;

      expect(uploadTtl).toBeLessThan(accessTtl);
    });

    it('возвращает 201 для участника, добавленного после создания', async () => {
      const organizer = await registerUser();
      const participant = await registerUser();
      const created = await createMeeting(organizer.accessToken).expect(201);
      const meetingId = (created.body as { id: string }).id;

      await addParticipant(organizer.accessToken, meetingId, {
        email: participant.email,
      }).expect(201);

      await issueUploadToken(participant.accessToken, meetingId).expect(201);
    });

    it('возвращает 401 без токена', async () => {
      const organizer = await registerUser();
      const created = await createMeeting(organizer.accessToken).expect(201);
      const meetingId = (created.body as { id: string }).id;

      await issueUploadToken(undefined, meetingId).expect(401);
    });

    it('возвращает 403 для аутентифицированного пользователя, не являющегося участником', async () => {
      const organizer = await registerUser();
      const outsider = await registerUser();
      const created = await createMeeting(organizer.accessToken).expect(201);
      const meetingId = (created.body as { id: string }).id;

      await issueUploadToken(outsider.accessToken, meetingId).expect(403);
    });

    it('возвращает 404 для несуществующей встречи', async () => {
      const user = await registerUser();

      await issueUploadToken(
        user.accessToken,
        '00000000-0000-4000-8000-000000000000',
      ).expect(404);
    });
  });
});
