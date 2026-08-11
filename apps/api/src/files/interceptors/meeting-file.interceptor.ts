import {
  BadRequestException,
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  PayloadTooLargeException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Request, Response } from 'express';
import multer from 'multer';
import { Observable } from 'rxjs';
import { MeetingFileCategory } from '../files.repository';
import { MeetingFilesConfigService } from '../meeting-files.config';

/**
 * Аналог FileInterceptor('file') из @nestjs/platform-express, но с опциями
 * multer (каталог, лимит размера), сконфигурированными через ConfigService —
 * встроенный FileInterceptor принимает опции только статически, на момент
 * объявления декоратора, до инициализации DI. Заодно проверяет query.category
 * до записи файла на диск — чтобы невалидная категория не оставляла
 * осиротевший файл (ValidationPipe для @Query() иначе отработает только
 * после интерцептора, когда файл уже сохранён).
 */
@Injectable()
export class MeetingFileInterceptor implements NestInterceptor {
  constructor(private readonly filesConfig: MeetingFilesConfigService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const httpContext = context.switchToHttp();
    const request = httpContext.getRequest<Request>();
    const response = httpContext.getResponse<Response>();

    const category = request.query.category;
    if (
      typeof category !== 'string' ||
      !Object.values(MeetingFileCategory).includes(
        category as MeetingFileCategory,
      )
    ) {
      throw new BadRequestException(
        'category должен быть RECORDING или ATTACHMENT',
      );
    }

    const upload = multer({
      storage: multer.diskStorage({
        destination: this.filesConfig.storageDir,
        filename: (_req, _file, callback) => callback(null, randomUUID()),
      }),
      limits: { fileSize: this.filesConfig.maxSizeBytes },
    }).single('file');

    return new Observable((subscriber) => {
      upload(request, response, (error: unknown) => {
        if (error instanceof multer.MulterError) {
          const httpError =
            error.code === 'LIMIT_FILE_SIZE'
              ? new PayloadTooLargeException('Файл превышает допустимый размер')
              : new BadRequestException(error.message);
          subscriber.error(httpError);
          return;
        }

        if (error) {
          subscriber.error(error);
          return;
        }

        next.handle().subscribe(subscriber);
      });
    });
  }
}
