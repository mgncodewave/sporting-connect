import { Controller, Get, Req } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import type { AuthedRequest } from '../auth/jwt.guard.js';

@ApiBearerAuth()
@Controller('me')
export class MeController {
  /** Identity as seen by the API (M01). Business data comes in S1 via RLS-scoped queries. */
  @Get()
  me(@Req() req: AuthedRequest): { userId: string } {
    return { userId: req.user!.id };
  }
}
