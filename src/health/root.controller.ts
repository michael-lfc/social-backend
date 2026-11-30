import { Controller, Get } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../auth/decorators/public.decorator';

// The friendly answer at the bare address (no /api/v1 in front)
@ApiExcludeController()
@Public()
@SkipThrottle()
@Controller()
export class RootController {
  @Get()
  info() {
    return {
      name: 'Social App API',
      status: 'running',
      version: 'v1',
      docs: '/api/docs',
      health: '/api/v1/health',
    };
  }
}
