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
import { PostsService } from './posts.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';

@Controller('posts')
@UseGuards(JwtAuthGuard)
export class PostsController {
  constructor(private readonly postsService: PostsService) { }

  @Post()
  create(
    @Request() req: any,
    @Body()
    createPostDto: {
      title: string;
      content: string;
      isAnonymous: boolean;
      type: 'DISCUSSION' | 'QA';
      courseId?: string;
      documents?: { fileName: string; url: string; size: number }[];
      tags?: string[];
    },
  ) {
    return this.postsService.create(createPostDto, req.user.userId);
  }

  @Get()
  findAll(
    @Request() req: any,
    @Query('filter') filter?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('tag') tag?: string,
    @Query('courseId') courseId?: string,
    @Query('q') q?: string,
    @Query('sort') sort?: string,
    @Query('resolved') resolved?: string,
  ) {
    const pageNumber = page ? parseInt(page, 10) : 1;
    const limitNumber = limit ? parseInt(limit, 10) : 5;

    return this.postsService.findAll(
      req.user.userId,
      filter,
      pageNumber,
      limitNumber,
      tag,
      courseId,
      q,
      sort,
      resolved,
    );
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Request() req: any) {
    return this.postsService.findOne(id, req.user.userId);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Request() req: any,
    @Body()
    updatePostDto: {
      title?: string;
      content?: string;
      isAnonymous?: boolean;
      type?: 'DISCUSSION' | 'QA';
      courseId?: string | null;
      tags?: string[];
      keepDocumentIds?: string[];
      newDocuments?: { fileName: string; url: string; size: number }[];
    },
  ) {
    return this.postsService.update(id, req.user.userId, updatePostDto);
  }

  @Patch(':id/accept-answer')
  acceptAnswer(
    @Param('id') id: string,
    @Request() req: any,
    @Body() body: { commentId?: string | null },
  ) {
    return this.postsService.acceptAnswer(
      id,
      req.user.userId,
      body?.commentId ?? null,
    );
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Request() req: any) {
    return this.postsService.remove(id, req.user.userId);
  }

  @Post(':id/react')
  reactToPost(
    @Param('id') postId: string,
    @Request() req: any,
    @Body('type') type: string,
  ) {
    return this.postsService.reactToPost(req.user.userId, postId, type);
  }
}