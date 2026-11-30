import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/types/jwt-payload.type';
import { ListReactionsQueryDto } from './dto/list-reactions-query.dto';
import { ReactDto } from './dto/react.dto';
import { ReactionsService } from './reactions.service';

@ApiTags('Reactions')
@ApiBearerAuth()
@Controller('posts/:postId')
export class ReactionsController {
  constructor(private readonly reactionsService: ReactionsService) {}

  @Put('reaction')
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @ApiOperation({ summary: 'React to a post, or change my reaction' })
  react(
    @Param('postId', ParseUUIDPipe) postId: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: ReactDto,
  ) {
    return this.reactionsService.react(postId, user.sub, dto.type);
  }

  @Delete('reaction')
  @ApiOperation({ summary: 'Remove my reaction from a post' })
  remove(
    @Param('postId', ParseUUIDPipe) postId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.reactionsService.remove(postId, user.sub);
  }

  @Get('reactions')
  @ApiOperation({ summary: 'Reaction totals for a post, plus my own reaction' })
  summary(
    @Param('postId', ParseUUIDPipe) postId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.reactionsService.summary(postId, user.sub);
  }

  @Get('reactions/users')
  @ApiOperation({ summary: 'Who reacted (paginated, optional type filter)' })
  findUsers(
    @Param('postId', ParseUUIDPipe) postId: string,
    @Query() query: ListReactionsQueryDto,
  ) {
    return this.reactionsService.findUsers(postId, query);
  }
}