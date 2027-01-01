import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import type {
  CreateAchievementInput,
  CreateEnrollmentInput,
  UpdateEnrollmentInput,
  UpdateProfileInput,
} from './users.service.js';
import { UsersService } from './users.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) { }

  @Get('me')
  getMyProfile(@Request() req: any) {
    return this.usersService.getProfile(req.user.userId, req.user.userId);
  }

  @Patch('me')
  updateMyProfile(@Request() req: any, @Body() body: UpdateProfileInput) {
    return this.usersService.updateProfile(req.user.userId, body);
  }

  @Post('me/achievements')
  addAchievement(@Request() req: any, @Body() body: CreateAchievementInput) {
    return this.usersService.addAchievement(req.user.userId, body);
  }

  @Delete('me/achievements/:achievementId')
  deleteAchievement(
    @Request() req: any,
    @Param('achievementId') achievementId: string,
  ) {
    return this.usersService.deleteAchievement(req.user.userId, achievementId);
  }

  @Post('me/enrollments')
  addEnrollment(@Request() req: any, @Body() body: CreateEnrollmentInput) {
    return this.usersService.addEnrollment(req.user.userId, body);
  }

  @Patch('me/enrollments/:enrollmentId')
  updateEnrollment(
    @Request() req: any,
    @Param('enrollmentId') enrollmentId: string,
    @Body() body: UpdateEnrollmentInput,
  ) {
    return this.usersService.updateEnrollment(
      req.user.userId,
      enrollmentId,
      body,
    );
  }

  @Delete('me/enrollments/:enrollmentId')
  deleteEnrollment(
    @Request() req: any,
    @Param('enrollmentId') enrollmentId: string,
  ) {
    return this.usersService.deleteEnrollment(req.user.userId, enrollmentId);
  }

  @Get(':id')
  getUserProfile(@Request() req: any, @Param('id') id: string) {
    return this.usersService.getProfile(id, req.user.userId);
  }
}