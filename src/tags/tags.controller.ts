import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { TagsService } from './tags.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';

@Controller('tags')
@UseGuards(JwtAuthGuard)
export class TagsController {
  constructor(private readonly tagsService: TagsService) {}

  @Get()
  findAll(@Query('q') q?: string, @Query('limit') limit?: string) {
    const limitNumber = limit ? parseInt(limit, 10) : 10;
    return this.tagsService.findAll(q, limitNumber);
  }
}