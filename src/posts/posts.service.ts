import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { MAX_TAGS_PER_POST, normalizeTag } from '../tags/tags.service.js';

@Injectable()
export class PostsService {
  constructor(private prisma: PrismaService) { }

  private normalizeTags(rawTags?: string[]): string[] {
    if (!Array.isArray(rawTags)) return [];
    const unique = new Set<string>();
    for (const raw of rawTags) {
      if (typeof raw !== 'string') continue;
      const clean = normalizeTag(raw);
      if (clean) unique.add(clean);
      if (unique.size >= MAX_TAGS_PER_POST) break;
    }
    return Array.from(unique);
  }

  async create(
    data: {
      title: string;
      content: string;
      isAnonymous: boolean;
      type: 'DISCUSSION' | 'QA';
      courseId?: string;
      documents?: { fileName: string; url: string; size: number }[];
      tags?: string[];
    },
    authorId: string,
  ) {
    const cleanTags = this.normalizeTags(data.tags);

    return this.prisma.post.create({
      data: {
        title: data.title,
        content: data.content,
        isAnonymous: data.isAnonymous,
        type: data.type,
        courseId: data.courseId || null,
        authorId: authorId,
        documents: {
          create: data.documents || [],
        },
        tags: {
          connectOrCreate: cleanTags.map((name) => ({
            where: { name },
            create: { name },
          })),
        },
      },
      include: {
        tags: {
          select: { id: true, name: true },
          orderBy: { name: 'asc' },
        },
      },
    });
  }

  async findAll(
    filter?: 'ALL' | 'DISCUSSION' | 'QA',
    page: number = 1,
    limit: number = 5,
    tag?: string,
  ) {
    const whereClause: any = {};

    if (filter && filter !== 'ALL') {
      whereClause.type = filter;
    }

    if (tag) {
      const normalizedTag = normalizeTag(tag);
      if (normalizedTag) {
        whereClause.tags = {
          some: { name: normalizedTag },
        };
      }
    }

    const skip = (page - 1) * limit;

    const posts = await this.prisma.post.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: skip,
      include: {
        author: {
          select: { id: true, username: true, avatarUrl: true, role: true },
        },
        course: true,
        reactions: true,
        documents: true,
        tags: {
          select: { id: true, name: true },
          orderBy: { name: 'asc' },
        },
        _count: { select: { comments: true } },
      },
    });

    return posts.map((post) => {
      let finalAuthor = post.author;
      if (post.isAnonymous) {
        finalAuthor = {
          id: 'hidden',
          username: 'Sinh viên ẩn danh',
          avatarUrl: null,
          role: 'STUDENT',
        };
      }
      return { ...post, author: finalAuthor };
    });
  }

  async reactToPost(userId: string, postId: string, type: string) {
    const existing = await this.prisma.reaction.findUnique({
      where: { userId_postId: { userId, postId } },
    });

    if (existing && existing.type === type) {
      return this.prisma.reaction.delete({ where: { id: existing.id } });
    }

    if (existing) {
      return this.prisma.reaction.update({
        where: { id: existing.id },
        data: { type: type as any },
      });
    }

    return this.prisma.reaction.create({
      data: { userId, postId, type: type as any },
    });
  }
}