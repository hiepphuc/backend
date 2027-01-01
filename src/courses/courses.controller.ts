import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CoursesService } from './courses.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';

@Controller('courses')
@UseGuards(JwtAuthGuard)
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) { }

  @Post()
  create(
    @Body() createCourseDto: { code: string; name: string; faculty: string },
  ) {
    return this.coursesService.create(createCourseDto);
  }

  @Get()
  findAll(@Query('q') q?: string, @Query('faculty') faculty?: string) {
    return this.coursesService.findAll(q, faculty);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.coursesService.findOne(id);
  }
}