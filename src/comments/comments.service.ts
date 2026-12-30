import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

const MAX_COMMENT_LENGTH = 2000;

const commentInclude = {
  author: {
    select: { id: true, username: true, avatarUrl: true, role: true },
  },
};

@Injectable()
export class CommentsService {
  constructor(private prisma: PrismaService) { }

  private formatComment(comment: any, viewerUserId: string) {
    const isOwner = comment.authorId === viewerUserId;
    const { authorId: _authorId, ...rest } = comment;

    return {
      ...rest,
      author: comment.isAnonymous
        ? {
          id: 'hidden',
          username: 'Sinh viên ẩn danh',
          avatarUrl: null,
          role: 'STUDENT',
        }
        : comment.author,
      isOwner,
    };
  }

  private normalizeContent(rawContent: unknown): string {
    const content = typeof rawContent === 'string' ? rawContent.trim() : '';
    if (!content) {
      throw new BadRequestException('Nội dung bình luận không được để trống');
    }
    if (content.length > MAX_COMMENT_LENGTH) {
      throw new BadRequestException(
        `Bình luận tối đa ${MAX_COMMENT_LENGTH} ký tự`,
      );
    }
    return content;
  }

  async create(
    data: { content: string; postId: string; isAnonymous: boolean },
    authorId: string,
  ) {
    const content = this.normalizeContent(data.content);

    const post = await this.prisma.post.findUnique({
      where: { id: data.postId },
      select: { id: true },
    });
    if (!post) {
      throw new NotFoundException('Bài viết không tồn tại');
    }

    const created = await this.prisma.comment.create({
      data: {
        content,
        isAnonymous: Boolean(data.isAnonymous),
        postId: data.postId,
        authorId,
      },
      include: commentInclude,
    });

    return this.formatComment(created, authorId);
  }

  async findByPostId(postId: string, viewerUserId: string) {
    const comments = await this.prisma.comment.findMany({
      where: { postId },
      include: commentInclude,
      orderBy: { createdAt: 'asc' },
    });

    return comments.map((comment) => this.formatComment(comment, viewerUserId));
  }

  async update(
    id: string,
    userId: string,
    data: { content: string; isAnonymous?: boolean },
  ) {
    const existing = await this.prisma.comment.findUnique({
      where: { id },
      select: { id: true, authorId: true, isAnonymous: true },
    });

    if (!existing) {
      throw new NotFoundException('Bình luận không tồn tại');
    }
    if (existing.authorId !== userId) {
      throw new ForbiddenException('Bạn không có quyền chỉnh sửa bình luận này');
    }

    const content = this.normalizeContent(data.content);
    const isAnonymous =
      typeof data.isAnonymous === 'boolean'
        ? data.isAnonymous
        : existing.isAnonymous;

    const updated = await this.prisma.comment.update({
      where: { id },
      data: { content, isAnonymous },
      include: commentInclude,
    });

    return this.formatComment(updated, userId);
  }

  async remove(id: string, userId: string) {
    const existing = await this.prisma.comment.findUnique({
      where: { id },
      select: { id: true, authorId: true, postId: true },
    });

    if (!existing) {
      throw new NotFoundException('Bình luận không tồn tại');
    }
    if (existing.authorId !== userId) {
      throw new ForbiddenException('Bạn không có quyền xóa bình luận này');
    }

    await this.prisma.comment.delete({ where: { id } });

    return { deleted: true, id, postId: existing.postId };
  }
}