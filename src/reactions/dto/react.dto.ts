import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { ReactionType } from '../../generated/prisma/client';

export class ReactDto {
  @ApiProperty({ enum: ReactionType, example: ReactionType.LOVE })
  @IsEnum(ReactionType)
  type!: ReactionType;
}