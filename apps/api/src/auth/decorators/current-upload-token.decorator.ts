import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { UploadTokenPayload } from '../dto/upload-token.dto';
import { UploadTokenRequest } from '../guards/upload-token.guard';

/** Достаёт payload upload-токена, положенный в request.user UploadTokenGuard'ом. */
export const CurrentUploadToken = createParamDecorator(
  (_data: unknown, context: ExecutionContext): UploadTokenPayload => {
    const request = context.switchToHttp().getRequest<UploadTokenRequest>();

    return request.user;
  },
);
