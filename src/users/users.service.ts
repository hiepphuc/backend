import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

const MAX_SKILLS = 20;
const MAX_SKILL_LENGTH = 30;

export interface CreateEnrollmentInput {
  courseId: string;
  semester: string;
  grade?: string | null;
}

export interface UpdateEnrollmentInput {
  semester?: string;
  grade?: string | null;
}

export interface UpdateProfileInput {
  username?: string;
  studentId?: string | null;
  bio?: string | null;
  major?: string | null;
  githubUrl?: string | null;
  linkedinUrl?: string | null;
  avatarUrl?: string | null;
  skills?: string[];
}

export interface CreateAchievementInput {
  title: string;
  description?: string | null;
  date?: string | null;
}

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) { }

  private normalizeOptionalText(
    value: string | null | undefined,
    maxLength: number,
    fieldLabel: string,
  ): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value !== 'string') {
      throw new BadRequestException(`${fieldLabel} không hợp lệ`);
    }
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (trimmed.length > maxLength) {
      throw new BadRequestException(
        `${fieldLabel} tối đa ${maxLength} ký tự`,
      );
    }
    return trimmed;
  }

  private normalizeOptionalUrl(
    value: string | null | undefined,
    fieldLabel: string,
  ): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value !== 'string') {
      throw new BadRequestException(`${fieldLabel} không hợp lệ`);
    }
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (trimmed.length > 500) {
      throw new BadRequestException(`${fieldLabel} quá dài`);
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error('Invalid protocol');
      }
      return parsed.toString();
    } catch {
      throw new BadRequestException(
        `${fieldLabel} không hợp lệ (cần bắt đầu bằng http:// hoặc https://)`,
      );
    }
  }

  private normalizeSkills(rawSkills?: string[]): string[] | undefined {
    if (rawSkills === undefined) return undefined;
    if (!Array.isArray(rawSkills)) {
      throw new BadRequestException('Danh sách kỹ năng không hợp lệ');
    }

    const seen = new Set<string>();
    const result: string[] = [];

    for (const raw of rawSkills) {
      if (typeof raw !== 'string') continue;
      const clean = raw.trim().replace(/\s+/g, ' ').slice(0, MAX_SKILL_LENGTH);
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(clean);
      if (result.length >= MAX_SKILLS) break;
    }

    return result;
  }

  private handleUniqueError(error: any): never {
    if (error?.code === 'P2002') {
      const targetRaw = error?.meta?.target;
      const target = Array.isArray(targetRaw)
        ? targetRaw.join(',')
        : String(targetRaw || '');

      if (target.includes('username')) {
        throw new ConflictException('Tên hiển thị (username) đã được sử dụng');
      }
      if (target.includes('studentId')) {
        throw new ConflictException('Mã số sinh viên đã được tài khoản khác dùng');
      }
      throw new ConflictException('Dữ liệu bị trùng lặp với tài khoản khác');
    }
    throw error;
  }

  async getProfile(targetUserId: string, viewerUserId: string) {
    const isOwner = targetUserId === viewerUserId;

    const [user, publicPostCount] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: targetUserId },
        select: {
          id: true,
          email: true,
          studentId: true,
          username: true,
          avatarUrl: true,
          role: true,
          bio: true,
          major: true,
          githubUrl: true,
          linkedinUrl: true,
          skills: true,
          createdAt: true,
          achievements: {
            orderBy: { date: 'desc' },
          },
          enrollments: {
            include: { course: true },
            orderBy: { semester: 'desc' },
          },
          posts: {
            where: { isAnonymous: false },
            orderBy: { createdAt: 'desc' },
            take: 5,
            select: {
              id: true,
              type: true,
              title: true,
              content: true,
              createdAt: true,
              tags: {
                select: { id: true, name: true },
                orderBy: { name: 'asc' },
              },
              _count: {
                select: { comments: true, reactions: true },
              },
            },
          },
        },
      }),
      this.prisma.post.count({
        where: { authorId: targetUserId, isAnonymous: false },
      }),
    ]);

    if (!user) throw new NotFoundException('Người dùng không tồn tại');

    const { email, studentId, ...publicFields } = user;

    return {
      ...publicFields,
      ...(isOwner ? { email, studentId } : {}),
      isOwner,
      publicPostCount,
    };
  }

  async updateProfile(userId: string, body: UpdateProfileInput) {
    const data: {
      username?: string;
      studentId?: string | null;
      bio?: string | null;
      major?: string | null;
      githubUrl?: string | null;
      linkedinUrl?: string | null;
      avatarUrl?: string | null;
      skills?: string[];
    } = {};

    if (body.username !== undefined) {
      if (typeof body.username !== 'string') {
        throw new BadRequestException('Tên hiển thị không hợp lệ');
      }
      const trimmedUsername = body.username.trim();
      if (trimmedUsername.length < 2 || trimmedUsername.length > 30) {
        throw new BadRequestException('Tên hiển thị phải từ 2 đến 30 ký tự');
      }
      data.username = trimmedUsername;
    }

    const studentId = this.normalizeOptionalText(
      body.studentId,
      30,
      'Mã số sinh viên',
    );
    if (studentId !== undefined) data.studentId = studentId;

    const bio = this.normalizeOptionalText(body.bio, 500, 'Giới thiệu bản thân');
    if (bio !== undefined) data.bio = bio;

    const major = this.normalizeOptionalText(body.major, 100, 'Chuyên ngành');
    if (major !== undefined) data.major = major;

    const githubUrl = this.normalizeOptionalUrl(body.githubUrl, 'Link GitHub');
    if (githubUrl !== undefined) data.githubUrl = githubUrl;

    const linkedinUrl = this.normalizeOptionalUrl(
      body.linkedinUrl,
      'Link LinkedIn',
    );
    if (linkedinUrl !== undefined) data.linkedinUrl = linkedinUrl;

    const avatarUrl = this.normalizeOptionalUrl(body.avatarUrl, 'Ảnh đại diện');
    if (avatarUrl !== undefined) data.avatarUrl = avatarUrl;

    const skills = this.normalizeSkills(body.skills);
    if (skills !== undefined) data.skills = skills;

    try {
      await this.prisma.user.update({
        where: { id: userId },
        data,
      });
    } catch (error) {
      this.handleUniqueError(error);
    }

    return this.getProfile(userId, userId);
  }

  async addAchievement(userId: string, body: CreateAchievementInput) {
    if (typeof body.title !== 'string') {
      throw new BadRequestException('Tiêu đề thành tích không hợp lệ');
    }
    const title = body.title.trim();
    if (!title) {
      throw new BadRequestException('Vui lòng nhập tiêu đề thành tích');
    }
    if (title.length > 120) {
      throw new BadRequestException('Tiêu đề thành tích tối đa 120 ký tự');
    }

    const description =
      this.normalizeOptionalText(body.description, 500, 'Mô tả thành tích') ??
      null;

    let parsedDate: Date | null = null;
    if (body.date !== undefined && body.date !== null && body.date !== '') {
      const candidate = new Date(body.date);
      if (Number.isNaN(candidate.getTime())) {
        throw new BadRequestException('Ngày đạt thành tích không hợp lệ');
      }
      parsedDate = candidate;
    }

    return this.prisma.achievement.create({
      data: {
        title,
        description,
        date: parsedDate,
        userId,
      },
    });
  }

  async deleteAchievement(userId: string, achievementId: string) {
    const deleted = await this.prisma.achievement.deleteMany({
      where: {
        id: achievementId,
        userId,
      },
    });

    if (deleted.count === 0) {
      throw new NotFoundException(
        'Không tìm thấy thành tích hoặc bạn không có quyền xóa',
      );
    }

    return { deleted: true, id: achievementId };
  }

  private normalizeSemester(raw: unknown): string {
    if (typeof raw !== 'string') {
      throw new BadRequestException('Học kỳ không hợp lệ');
    }
    const trimmed = raw.trim();
    if (trimmed.length < 2 || trimmed.length > 40) {
      throw new BadRequestException('Học kỳ phải từ 2 đến 40 ký tự');
    }
    return trimmed;
  }

  async addEnrollment(userId: string, body: CreateEnrollmentInput) {
    const courseId =
      typeof body.courseId === 'string' ? body.courseId.trim() : '';
    if (!courseId) {
      throw new BadRequestException('Vui lòng chọn môn học');
    }
    const semester = this.normalizeSemester(body.semester);
    const grade = this.normalizeOptionalText(body.grade, 10, 'Điểm số') ?? null;

    try {
      return await this.prisma.enrollment.create({
        data: { userId, courseId, semester, grade },
        include: { course: true },
      });
    } catch (error: any) {
      if (error?.code === 'P2002') {
        throw new ConflictException(
          'Bạn đã thêm môn học này trong học kỳ đó rồi',
        );
      }
      if (error?.code === 'P2003') {
        throw new NotFoundException('Môn học không tồn tại');
      }
      throw error;
    }
  }

  async updateEnrollment(
    userId: string,
    enrollmentId: string,
    body: UpdateEnrollmentInput,
  ) {
    const existing = await this.prisma.enrollment.findUnique({
      where: { id: enrollmentId },
      select: { id: true, userId: true, semester: true, grade: true },
    });

    if (!existing || existing.userId !== userId) {
      throw new NotFoundException(
        'Không tìm thấy học phần hoặc bạn không có quyền chỉnh sửa',
      );
    }

    const data: { semester?: string; grade?: string | null } = {};
    if (body.semester !== undefined) {
      data.semester = this.normalizeSemester(body.semester);
    }
    const grade = this.normalizeOptionalText(body.grade, 10, 'Điểm số');
    if (grade !== undefined) {
      data.grade = grade;
    }

    try {
      return await this.prisma.enrollment.update({
        where: { id: enrollmentId },
        data,
        include: { course: true },
      });
    } catch (error: any) {
      if (error?.code === 'P2002') {
        throw new ConflictException(
          'Môn học này đã tồn tại trong học kỳ bạn vừa nhập',
        );
      }
      throw error;
    }
  }

  async deleteEnrollment(userId: string, enrollmentId: string) {
    const deleted = await this.prisma.enrollment.deleteMany({
      where: { id: enrollmentId, userId },
    });

    if (deleted.count === 0) {
      throw new NotFoundException(
        'Không tìm thấy học phần hoặc bạn không có quyền xóa',
      );
    }

    return { deleted: true, id: enrollmentId };
  }
}