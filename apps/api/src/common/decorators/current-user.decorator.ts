import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { UserRole } from '@prisma/client';
import type { Request } from 'express';

export interface AuthUser {
  sub: string;
  tenantId: string;
  role: UserRole;
  email: string;
  name: string;
}

/**
 * The single source of truth for tenant identity on staff routes.
 * The value always comes from the verified JWT — never from a client header.
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => {
    const request = ctx.switchToHttp().getRequest<Request & { user: AuthUser }>();
    return request.user;
  },
);
