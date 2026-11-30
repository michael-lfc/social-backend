import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { ReactionType } from '../../generated/prisma/client';

export class ListReactionsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ReactionType, description: 'Only show this reaction type' })
  @IsOptional()
  @IsEnum(ReactionType)
  type?: ReactionType;
}