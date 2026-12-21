import { type DynamicModule, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { JwtGuard } from './auth/jwt.guard.js';
import { JWT_VERIFIER, type JwtVerifier } from './auth/tokens.js';
import { HealthController } from './health/health.controller.js';
import { MeController } from './me/me.controller.js';

@Module({})
export class AppModule {
  static register(verifier: JwtVerifier): DynamicModule {
    return {
      module: AppModule,
      imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }])],
      controllers: [HealthController, MeController],
      providers: [
        { provide: JWT_VERIFIER, useValue: verifier },
        // Order matters: rate limit first, then authentication (deny by default).
        { provide: APP_GUARD, useClass: ThrottlerGuard },
        { provide: APP_GUARD, useClass: JwtGuard },
      ],
    };
  }
}
