import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { CommentsService } from './comments.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';

@Controller('comments')
@UseGuards(JwtAuthGuard)
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) { }

  @Post()
  create(
    @Request() req: any,
    @Body()
    createCommentDto: {
      content: string;
      postId: string;
      isAnonymous: boolean;
      parentId?: string | null;
    },
  ) {
    return this.commentsService.create(createCommentDto, req.user.userId);
  }

  @Get()
  findByPostId(@Query('postId') postId: string, @Request() req: any) {
    if (!postId) return [];
    return this.commentsService.findByPostId(postId, req.user.userId);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Request() req: any,
    @Body() updateCommentDto: { content: string; isAnonymous?: boolean },
  ) {
    return this.commentsService.update(id, req.user.userId, updateCommentDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Request() req: any) {
    return this.commentsService.remove(id, req.user.userId);
  }
}