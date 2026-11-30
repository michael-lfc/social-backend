import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { HealthController } from './health.controller';
import { PrismaHealthIndicator } from './prisma.health';
import { RootController } from './root.controller';

@Module({
  imports: [TerminusModule],
  controllers: [HealthController, RootController],
  providers: [PrismaHealthIndicator],
})
export class HealthModule {}
