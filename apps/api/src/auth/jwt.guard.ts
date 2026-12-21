import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { type AuthUser, IS_PUBLIC, JWT_VERIFIER, type JwtVerifier } from './tokens.js';

export type AuthedRequest = Request & { user?: AuthUser };

@Injectable()
export class JwtGuard implements CanActivate {
  private readonly logger = new Logger(JwtGuard.name);

  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(JWT_VERIFIER) private readonly verify: JwtVerifier,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()]);
    if (isPublic) return true;

    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const [scheme, token] = (req.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException();

    try {
      const claims = await this.verify(token);
      if (typeof claims.sub !== 'string') throw new Error('missing sub');
      req.user = { id: claims.sub, role: typeof claims.role === 'string' ? claims.role : 'authenticated' };
      return true;
    } catch (err) {
      // Security event: log the reason class only, never the token.
      this.logger.warn(`auth.token_rejected: ${err instanceof Error ? err.name : 'unknown'}`);
      throw new UnauthorizedException();
    }
  }
}
