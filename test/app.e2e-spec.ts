import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, VersioningType } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const prismaServiceMock = {
      restaurant: {
        count: vi.fn().mockResolvedValue(0),
        findMany: vi.fn().mockResolvedValue([]),
        findUnique: vi.fn().mockResolvedValue(null),
      },
      province: {
        findMany: vi.fn().mockResolvedValue([]),
      },
    };
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaServiceMock)
      .compile();

    app = moduleFixture.createNestApplication();
    app.enableVersioning({ type: VersioningType.URI });
    await app.init();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  it('lists books with validated pagination and metadata', async () => {
    await request(app.getHttpServer())
      .get('/v1/books?page=1&limit=3')
      .expect(200)
      .expect(({ body }) => {
        expect(body.data).toHaveLength(3);
        expect(body.meta).toEqual({
          page: 1,
          limit: 3,
          total: 10,
          totalPages: 4,
        });
      });
  });

  it.each([
    ['/v1/books?page=0', 'page'],
    ['/v1/books?limit=100', 'limit'],
    ['/v1/books?category=unknown', 'category'],
    ['/v1/books/search?q=', 'q'],
    ['/v1/restaurants?hasInstagram=yes', 'hasInstagram'],
  ])('rejects invalid query %s', async (path, field) => {
    await request(app.getHttpServer())
      .get(path)
      .expect(400)
      .expect(({ body }) => {
        expect(body.statusCode).toBe(400);
        expect(body.message).toBe('ข้อมูลที่ส่งมาไม่ถูกต้อง');
        expect(body.errors).toEqual(
          expect.arrayContaining([expect.objectContaining({ field })]),
        );
      });
  });

  it('validates restaurant pagination and returns empty-page metadata', async () => {
    await request(app.getHttpServer())
      .get('/v1/restaurants?page=1&limit=20')
      .expect(200)
      .expect(({ body }) => {
        expect(body).toEqual({
          data: [],
          meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
        });
      });
  });

  it('validates, creates, updates, searches, finds, and removes books', async () => {
    const created = await request(app.getHttpServer())
      .post('/v1/books')
      .send({
        title: '  Test Book  ',
        author: 'Test Author',
        category: 'programming',
        price: 250,
        year: 2567,
      })
      .expect(201);

    expect(created.body).toMatchObject({
      id: 11,
      title: 'Test Book',
      author: 'Test Author',
    });

    await request(app.getHttpServer())
      .get('/v1/books/search?q=Test')
      .expect(200)
      .expect(({ body }) => expect(body.data).toHaveLength(1));

    await request(app.getHttpServer())
      .get('/v1/books/11')
      .expect(200)
      .expect(({ body }) => expect(body.id).toBe(11));

    await request(app.getHttpServer())
      .patch('/v1/books/11')
      .send({ price: 300 })
      .expect(200)
      .expect(({ body }) => expect(body.price).toBe(300));

    await request(app.getHttpServer()).delete('/v1/books/11').expect(204);
    await request(app.getHttpServer()).get('/v1/books/11').expect(404);
  });

  it.each([
    [
      {
        title: '',
        author: 'Test Author',
        category: 'programming',
        price: -1,
        year: 2567,
      },
    ],
    [
      {
        id: 1,
        title: 'Test',
        author: 'Test Author',
        category: 'programming',
        price: 250,
        year: 2567,
      },
    ],
  ])('rejects invalid create data', async (body) => {
    await request(app.getHttpServer())
      .post('/v1/books')
      .send(body)
      .expect(400)
      .expect(({ body: response }) => {
        expect(response.statusCode).toBe(400);
        expect(response.message).toBe('ข้อมูลที่ส่งมาไม่ถูกต้อง');
        expect(response.errors.length).toBeGreaterThan(0);
      });
  });

  it.each([{}, { id: 99 }])('rejects invalid update data', async (body) => {
    await request(app.getHttpServer())
      .patch('/v1/books/3')
      .send(body)
      .expect(400)
      .expect(({ body: response }) => {
        expect(response.statusCode).toBe(400);
        expect(response.message).toBe('ข้อมูลที่ส่งมาไม่ถูกต้อง');
        expect(response.errors.length).toBeGreaterThan(0);
      });
  });

  it('keeps ParseIntPipe and missing-book errors distinct', async () => {
    const invalidId = await request(app.getHttpServer())
      .get('/v1/books/abc')
      .expect(400);
    expect(invalidId.body.errors).toBeUndefined();

    await request(app.getHttpServer()).get('/v1/books/99').expect(404);
  });

  afterAll(async () => {
    await app.close();
  });
});
