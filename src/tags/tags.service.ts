import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export const MAX_TAGS_PER_POST = 5;
export const MAX_TAG_LENGTH = 30;

export function normalizeTag(raw: string): string {
  return raw
    .trim()
    .replace(/^#+/, '') // Bỏ dấu # ở đầu (ví dụ: #react -> react, vẫn giữ được c#)
    .toLowerCase()
    .replace(/\s+/g, '-') // Khoảng trắng -> dấu gạch ngang (google chrome -> google-chrome)
    .replace(/[^a-z0-9\u00C0-\u024F\u1E00-\u1EFF.+#-]/g, '') // Giữ chữ (kể cả tiếng Việt), số, . + # -
    .replace(/-+/g, '-') // Gộp nhiều dấu - liên tiếp
    .replace(/^-+|-+$/g, '') // Bỏ dấu - ở đầu và cuối
    .slice(0, MAX_TAG_LENGTH);
}

@Injectable()
export class TagsService {
  constructor(private prisma: PrismaService) { }

  async findAll(q?: string, limit: number = 10) {
    const safeLimit = Number.isFinite(limit)
      ? Math.min(Math.max(limit, 1), 50)
      : 10;
    const query = q ? q.trim().replace(/^#+/, '').toLowerCase() : '';

    return this.prisma.tag.findMany({
      where: query
        ? { name: { contains: query, mode: 'insensitive' } }
        : undefined,
      orderBy: [
        { posts: { _count: 'desc' } }, // Ưu tiên thẻ phổ biến như StackOverflow
        { name: 'asc' },
      ],
      take: safeLimit,
      select: {
        id: true,
        name: true,
        _count: {
          select: { posts: true },
        },
      },
    });
  }
}