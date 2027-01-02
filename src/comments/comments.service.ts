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
    data: {
      content: string;
      postId: string;
      isAnonymous: boolean;
      parentId?: string | null;
    },
    authorId: string,
  ) {
    const content = this.normalizeContent(data.content);
    const postId = typeof data.postId === 'string' ? data.postId.trim() : '';
    if (!postId) {
      throw new BadRequestException('Thiếu mã bài viết');
    }

    const post = await this.prisma.post.findUnique({
      where: { id: postId },
      select: { id: true },
    });
    if (!post) {
      throw new NotFoundException('Bài viết không tồn tại');
    }

    let parentId: string | null = null;
    if (data.parentId !== undefined && data.parentId !== null) {
      if (typeof data.parentId !== 'string') {
        throw new BadRequestException('Bình luận cha không hợp lệ');
      }
      const trimmedParentId = data.parentId.trim();
      if (trimmedParentId) {
        const parent = await this.prisma.comment.findUnique({
          where: { id: trimmedParentId },
          select: { id: true, postId: true },
        });
        if (!parent) {
          throw new NotFoundException('Bình luận cha không tồn tại');
        }
        if (parent.postId !== postId) {
          throw new BadRequestException(
            'Bình luận cha không thuộc bài viết này',
          );
        }
        parentId = parent.id;
      }
    }

    const created = await this.prisma.comment.create({
      data: {
        content,
        isAnonymous: Boolean(data.isAnonymous),
        postId,
        parentId,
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
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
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
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.comment.findUnique({
        where: { id },
        select: { id: true, authorId: true, postId: true },
      });

      if (!existing) {
        throw new NotFoundException('Bình luận không tồn tại');
      }
      if (existing.authorId !== userId) {
        throw new ForbiddenException('Bạn không có quyền xóa bình luận này');
      }

      // Thu thập toàn bộ nhánh con để đếm chính xác và kiểm tra đáp án được chấp nhận
      const allIds = new Set<string>([id]);
      let frontier = [id];
      while (frontier.length > 0) {
        const children = await tx.comment.findMany({
          where: {
            postId: existing.postId,
            parentId: { in: frontier },
          },
          select: { id: true },
        });

        frontier = [];
        for (const child of children) {
          if (!allIds.has(child.id)) {
            allIds.add(child.id);
            frontier.push(child.id);
          }
        }
      }

      const post = await tx.post.findUnique({
        where: { id: existing.postId },
        select: { isResolved: true, acceptedCommentId: true },
      });

      let isResolved = post?.isResolved ?? false;
      let acceptedCommentId = post?.acceptedCommentId ?? null;

      if (acceptedCommentId && allIds.has(acceptedCommentId)) {
        await tx.post.update({
          where: { id: existing.postId },
          data: { acceptedCommentId: null, isResolved: false },
        });
        isResolved = false;
        acceptedCommentId = null;
      }

      await tx.comment.delete({ where: { id } });

      return {
        deleted: true,
        id,
        postId: existing.postId,
        deletedCount: allIds.size,
        isResolved,
        acceptedCommentId,
      };
    });
  }
}