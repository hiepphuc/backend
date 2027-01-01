import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

const courseSelect = {
  id: true,
  code: true,
  name: true,
  faculty: true,
  _count: {
    select: {
      posts: true,
      enrollments: true,
    },
  },
};

@Injectable()
export class CoursesService {
  constructor(private readonly prisma: PrismaService) { }

  async create(data: { code: string; name: string; faculty: string }) {
    const code =
      typeof data.code === 'string'
        ? data.code.trim().replace(/\s+/g, '').toUpperCase()
        : '';
    const name = typeof data.name === 'string' ? data.name.trim() : '';
    const faculty = typeof data.faculty === 'string' ? data.faculty.trim() : '';

    if (code.length < 2 || code.length > 20) {
      throw new BadRequestException('Mã môn học phải từ 2 đến 20 ký tự');
    }
    if (!name || name.length > 150) {
      throw new BadRequestException('Tên môn học không hợp lệ (tối đa 150 ký tự)');
    }
    if (!faculty || faculty.length > 100) {
      throw new BadRequestException('Tên khoa không hợp lệ (tối đa 100 ký tự)');
    }

    try {
      return await this.prisma.course.create({
        data: { code, name, faculty },
        select: courseSelect,
      });
    } catch (error: any) {
      if (error?.code === 'P2002') {
        throw new ConflictException(`Mã môn học "${code}" đã tồn tại`);
      }
      throw error;
    }
  }

  async findAll(q?: string, faculty?: string) {
    const where: any = {};
    const query = q?.trim();
    const fac = faculty?.trim();

    if (fac) {
      where.faculty = { equals: fac, mode: 'insensitive' };
    }
    if (query) {
      where.OR = [
        { code: { contains: query, mode: 'insensitive' } },
        { name: { contains: query, mode: 'insensitive' } },
        { faculty: { contains: query, mode: 'insensitive' } },
      ];
    }

    return this.prisma.course.findMany({
      where: Object.keys(where).length > 0 ? where : undefined,
      orderBy: [{ faculty: 'asc' }, { code: 'asc' }],
      select: courseSelect,
    });
  }

  async findOne(id: string) {
    const course = await this.prisma.course.findUnique({
      where: { id },
      select: courseSelect,
    });
    if (!course) {
      throw new NotFoundException('Môn học không tồn tại');
    }
    return course;
  }
}