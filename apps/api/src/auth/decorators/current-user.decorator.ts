import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { JwtPayload } from '../dto/auth-response.dto';
import { AuthenticatedRequest } from '../guards/jwt-auth.guard';

/** Достаёт payload JWT, положенный в request.user JwtAuthGuard'ом. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): JwtPayload => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    return request.user;
  },
);
