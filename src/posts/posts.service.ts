import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { MAX_TAGS_PER_POST, normalizeTag } from '../tags/tags.service.js';

const MAX_TITLE_LENGTH = 300;
const MAX_SEARCH_LENGTH = 100;

const VALID_FILTERS = new Set(['ALL', 'DISCUSSION', 'QA']);
const VALID_SORTS = new Set(['newest', 'top']);
const VALID_RESOLVED_FILTERS = new Set(['all', 'true', 'false']);
const VALID_REACTION_TYPES = new Set([
  'UPVOTE',
  'DOWNVOTE',
  'LIKE',
  'INSIGHTFUL',
  'CELEBRATE',
  'FUNNY',
]);

const postInclude = {
  author: {
    select: { id: true, username: true, avatarUrl: true, role: true },
  },
  course: true,
  reactions: true,
  documents: true,
  tags: {
    select: { id: true, name: true },
    orderBy: { name: 'asc' as const },
  },
  _count: { select: { comments: true } },
};

type DocumentInput = { fileName: string; url: string; size: number };

@Injectable()
export class PostsService {
  constructor(private prisma: PrismaService) { }

  private formatPost(post: any, viewerUserId: string) {
    const isOwner = post.authorId === viewerUserId;
    const { authorId: _authorId, ...rest } = post;

    return {
      ...rest,
      author: post.isAnonymous
        ? {
          id: 'hidden',
          username: 'Sinh viên ẩn danh',
          avatarUrl: null,
          role: 'STUDENT',
        }
        : post.author,
      isOwner,
    };
  }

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

  private sanitizeDocuments(rawDocs?: DocumentInput[]): DocumentInput[] {
    if (!Array.isArray(rawDocs)) return [];
    const result: DocumentInput[] = [];
    for (const doc of rawDocs) {
      if (!doc || typeof doc !== 'object') continue;
      if (typeof doc.fileName !== 'string' || typeof doc.url !== 'string') {
        continue;
      }
      const fileName = doc.fileName.trim();
      const url = doc.url.trim();
      const size = Number(doc.size);
      if (!fileName || !url || !Number.isFinite(size) || size < 0) continue;

      try {
        const parsed = new URL(url);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          continue;
        }
        result.push({
          fileName: fileName.slice(0, 255),
          url: parsed.toString(),
          size: Math.round(size),
        });
      } catch {
        continue;
      }
    }
    return result;
  }

  private hasContentOrDocs(content: string, docsCount: number): boolean {
    const plain = content.replace(/<[^>]*>/g, '').trim();
    const hasInlineImage = /<img\b/i.test(content);
    return plain.length > 0 || hasInlineImage || docsCount > 0;
  }

  async create(
    data: {
      title: string;
      content: string;
      isAnonymous: boolean;
      type: 'DISCUSSION' | 'QA';
      courseId?: string;
      documents?: DocumentInput[];
      tags?: string[];
    },
    authorId: string,
  ) {
    const title = typeof data.title === 'string' ? data.title.trim() : '';
    if (!title) {
      throw new BadRequestException('Tiêu đề bài viết không được để trống');
    }
    if (title.length > MAX_TITLE_LENGTH) {
      throw new BadRequestException(`Tiêu đề tối đa ${MAX_TITLE_LENGTH} ký tự`);
    }

    const type = data.type ?? 'DISCUSSION';
    if (type !== 'DISCUSSION' && type !== 'QA') {
      throw new BadRequestException('Loại bài viết không hợp lệ');
    }

    const content = typeof data.content === 'string' ? data.content : '';
    const documents = this.sanitizeDocuments(data.documents);
    if (!this.hasContentOrDocs(content, documents.length)) {
      throw new BadRequestException(
        'Vui lòng nhập nội dung hoặc đính kèm ít nhất 1 file',
      );
    }

    const cleanTags = this.normalizeTags(data.tags);

    const courseId =
      typeof data.courseId === 'string' && data.courseId.trim()
        ? data.courseId.trim()
        : null;

    let created;
    try {
      created = await this.prisma.post.create({
        relationLoadStrategy: 'join',
        data: {
          title,
          content,
          isAnonymous: Boolean(data.isAnonymous),
          type,
          courseId,
          authorId,
          documents: {
            create: documents,
          },
          tags: {
            connectOrCreate: cleanTags.map((name) => ({
              where: { name },
              create: { name },
            })),
          },
        },
        include: postInclude,
      });
    } catch (error: any) {
      if (
        error?.code === 'P2003' &&
        String(error?.meta?.field_name || '').includes('course')
      ) {
        throw new BadRequestException('Môn học không tồn tại');
      }
      throw error;
    }

    return this.formatPost(created, authorId);
  }

  async findAll(
    viewerUserId: string,
    filter?: string,
    page: number = 1,
    limit: number = 5,
    tag?: string,
    courseId?: string,
    q?: string,
    sort?: string,
    resolved?: string,
  ) {
    const safeFilter = filter?.trim() ? filter.trim().toUpperCase() : 'ALL';
    if (!VALID_FILTERS.has(safeFilter)) {
      throw new BadRequestException('Bộ lọc bài viết không hợp lệ');
    }

    const safeSort = sort?.trim() ? sort.trim().toLowerCase() : 'newest';
    if (!VALID_SORTS.has(safeSort)) {
      throw new BadRequestException('Kiểu sắp xếp không hợp lệ');
    }

    const safeResolved = resolved?.trim()
      ? resolved.trim().toLowerCase()
      : 'all';
    if (!VALID_RESOLVED_FILTERS.has(safeResolved)) {
      throw new BadRequestException('Bộ lọc trạng thái giải quyết không hợp lệ');
    }
    if (safeFilter === 'DISCUSSION' && safeResolved !== 'all') {
      throw new BadRequestException(
        'Bộ lọc trạng thái giải quyết chỉ áp dụng cho bài Hỏi & Đáp',
      );
    }

    const whereClause: any = {};

    if (safeFilter !== 'ALL') {
      whereClause.type = safeFilter;
    }

    if (safeResolved === 'true') {
      whereClause.type = 'QA';
      whereClause.isResolved = true;
    } else if (safeResolved === 'false') {
      whereClause.type = 'QA';
      whereClause.isResolved = false;
    }

    if (tag) {
      const normalizedTag = normalizeTag(tag);
      if (normalizedTag) {
        whereClause.tags = {
          some: { name: normalizedTag },
        };
      }
    }

    if (courseId && courseId.trim()) {
      whereClause.courseId = courseId.trim();
    }

    const searchQuery =
      typeof q === 'string' ? q.trim().slice(0, MAX_SEARCH_LENGTH) : '';
    if (searchQuery) {
      const tagQuery = searchQuery.replace(/^#+/, '').toLowerCase();
      whereClause.OR = [
        { title: { contains: searchQuery, mode: 'insensitive' } },
        { content: { contains: searchQuery, mode: 'insensitive' } },
        { course: { code: { contains: searchQuery, mode: 'insensitive' } } },
        { course: { name: { contains: searchQuery, mode: 'insensitive' } } },
        ...(tagQuery
          ? [
            {
              tags: {
                some: { name: { contains: tagQuery, mode: 'insensitive' } },
              },
            },
          ]
          : []),
      ];
    }

    const safePage = Number.isFinite(page) && page > 0 ? Math.floor(page) : 1;
    const safeLimit =
      Number.isFinite(limit) && limit > 0
        ? Math.min(Math.floor(limit), 50)
        : 5;
    const skip = (safePage - 1) * safeLimit;

    if (safeSort === 'top') {
      const candidates = await this.prisma.post.findMany({
        relationLoadStrategy: 'join',
        where: whereClause,
        select: {
          id: true,
          createdAt: true,
          reactions: {
            select: { type: true },
          },
        },
      });

      const scored = candidates.map((row) => {
        let score = 0;
        for (const r of row.reactions) {
          score += r.type === 'DOWNVOTE' ? -1 : 1;
        }
        return { id: row.id, createdAt: row.createdAt, score };
      });

      scored.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        const timeDiff = b.createdAt.getTime() - a.createdAt.getTime();
        if (timeDiff !== 0) return timeDiff;
        return b.id.localeCompare(a.id);
      });

      const sliced = scored.slice(skip, skip + safeLimit + 1);
      const hasMore = sliced.length > safeLimit;
      const pageIds = (hasMore ? sliced.slice(0, safeLimit) : sliced).map(
        (item) => item.id,
      );

      if (pageIds.length === 0) {
        return { items: [], hasMore: false, page: safePage, limit: safeLimit };
      }

      const posts = await this.prisma.post.findMany({
        relationLoadStrategy: 'join',
        where: { id: { in: pageIds } },
        include: postInclude,
      });

      const orderMap = new Map(pageIds.map((id, idx) => [id, idx]));
      posts.sort(
        (a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0),
      );

      return {
        items: posts.map((post) => this.formatPost(post, viewerUserId)),
        hasMore,
        page: safePage,
        limit: safeLimit,
      };
    }

    const posts = await this.prisma.post.findMany({
      relationLoadStrategy: 'join',
      where: whereClause,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: safeLimit + 1,
      skip,
      include: postInclude,
    });

    const hasMore = posts.length > safeLimit;
    const pageItems = hasMore ? posts.slice(0, safeLimit) : posts;

    return {
      items: pageItems.map((post) => this.formatPost(post, viewerUserId)),
      hasMore,
      page: safePage,
      limit: safeLimit,
    };
  }

  async findOne(id: string, viewerUserId: string) {
    const post = await this.prisma.post.findUnique({
      relationLoadStrategy: 'join',
      where: { id },
      include: postInclude,
    });

    if (!post) {
      throw new NotFoundException('Bài viết không tồn tại');
    }

    return this.formatPost(post, viewerUserId);
  }

  async update(
    id: string,
    userId: string,
    data: {
      title?: string;
      content?: string;
      isAnonymous?: boolean;
      type?: 'DISCUSSION' | 'QA';
      tags?: string[];
      keepDocumentIds?: string[];
      newDocuments?: DocumentInput[];
      courseId?: string | null;
    },
  ) {
    const existing = await this.prisma.post.findUnique({
      where: { id },
      include: {
        documents: { select: { id: true } },
        tags: { select: { name: true } },
      },
    });

    if (!existing) {
      throw new NotFoundException('Bài viết không tồn tại');
    }
    if (existing.authorId !== userId) {
      throw new ForbiddenException('Bạn không có quyền chỉnh sửa bài viết này');
    }

    let nextTitle = existing.title;
    if (data.title !== undefined) {
      if (typeof data.title !== 'string') {
        throw new BadRequestException('Tiêu đề bài viết không hợp lệ');
      }
      nextTitle = data.title.trim();
      if (!nextTitle) {
        throw new BadRequestException('Tiêu đề bài viết không được để trống');
      }
      if (nextTitle.length > MAX_TITLE_LENGTH) {
        throw new BadRequestException(
          `Tiêu đề tối đa ${MAX_TITLE_LENGTH} ký tự`,
        );
      }
    }

    let nextType = existing.type;
    if (data.type !== undefined) {
      if (data.type !== 'DISCUSSION' && data.type !== 'QA') {
        throw new BadRequestException('Loại bài viết không hợp lệ');
      }
      nextType = data.type;
    }

    const shouldResetResolution =
      existing.type === 'QA' &&
      nextType === 'DISCUSSION' &&
      (existing.isResolved || existing.acceptedCommentId !== null);

    let nextIsAnonymous = existing.isAnonymous;
    if (data.isAnonymous !== undefined) {
      if (typeof data.isAnonymous !== 'boolean') {
        throw new BadRequestException('Trạng thái ẩn danh không hợp lệ');
      }
      nextIsAnonymous = data.isAnonymous;
    }

    let nextContent = existing.content;
    if (data.content !== undefined) {
      if (typeof data.content !== 'string') {
        throw new BadRequestException('Nội dung bài viết không hợp lệ');
      }
      nextContent = data.content;
    }

    let docsToDelete: string[] = [];
    if (data.keepDocumentIds !== undefined) {
      if (!Array.isArray(data.keepDocumentIds)) {
        throw new BadRequestException('Danh sách tài liệu giữ lại không hợp lệ');
      }
      const keepSet = new Set(
        data.keepDocumentIds.filter((docId) => typeof docId === 'string'),
      );
      docsToDelete = existing.documents
        .filter((doc) => !keepSet.has(doc.id))
        .map((doc) => doc.id);
    }

    const newDocs = this.sanitizeDocuments(data.newDocuments);
    const remainingDocsCount =
      existing.documents.length - docsToDelete.length + newDocs.length;

    if (!this.hasContentOrDocs(nextContent, remainingDocsCount)) {
      throw new BadRequestException(
        'Vui lòng nhập nội dung hoặc đính kèm ít nhất 1 file',
      );
    }

    let nextCourseId = existing.courseId;
    if (data.courseId !== undefined) {
      if (data.courseId === null || data.courseId === '') {
        nextCourseId = null;
      } else if (typeof data.courseId === 'string') {
        nextCourseId = data.courseId.trim() || null;
      } else {
        throw new BadRequestException('Môn học không hợp lệ');
      }
    }

    const hasTagsUpdate = data.tags !== undefined;
    const cleanTags = hasTagsUpdate ? this.normalizeTags(data.tags) : undefined;

    const existingTagNames = existing.tags.map((t) => t.name).sort();
    const tagsChanged =
      cleanTags !== undefined &&
      (cleanTags.length !== existingTagNames.length ||
        [...cleanTags]
          .sort()
          .some((name, idx) => name !== existingTagNames[idx]));

    if (tagsChanged && cleanTags && cleanTags.length > 0) {
      await this.prisma.tag.createMany({
        data: cleanTags.map((name) => ({ name })),
        skipDuplicates: true,
      });
    }

    let updated;
    try {
      updated = await this.prisma.post.update({
        relationLoadStrategy: 'join',
        where: { id },
        data: {
          title: nextTitle,
          content: nextContent,
          type: nextType,
          isAnonymous: nextIsAnonymous,
          courseId: nextCourseId,
          ...(shouldResetResolution
            ? { isResolved: false, acceptedCommentId: null }
            : {}),
          ...(tagsChanged && cleanTags !== undefined
            ? { tags: { set: cleanTags.map((name) => ({ name })) } }
            : {}),
          ...(docsToDelete.length > 0 || newDocs.length > 0
            ? {
              documents: {
                ...(docsToDelete.length > 0
                  ? { deleteMany: { id: { in: docsToDelete } } }
                  : {}),
                ...(newDocs.length > 0 ? { create: newDocs } : {}),
              },
            }
            : {}),
        },
        include: postInclude,
      });
    } catch (error: any) {
      if (
        error?.code === 'P2003' &&
        String(error?.meta?.field_name || '').includes('course')
      ) {
        throw new BadRequestException('Môn học không tồn tại');
      }
      throw error;
    }

    return this.formatPost(updated, userId);
  }

  async remove(id: string, userId: string) {
    const existing = await this.prisma.post.findUnique({
      where: { id },
      select: { id: true, authorId: true },
    });

    if (!existing) {
      throw new NotFoundException('Bài viết không tồn tại');
    }
    if (existing.authorId !== userId) {
      throw new ForbiddenException('Bạn không có quyền xóa bài viết này');
    }

    await this.prisma.$transaction([
      this.prisma.post.update({
        where: { id },
        data: { acceptedCommentId: null, isResolved: false },
      }),
      this.prisma.comment.deleteMany({ where: { postId: id } }),
      this.prisma.reaction.deleteMany({ where: { postId: id } }),
      this.prisma.document.deleteMany({ where: { postId: id } }),
      this.prisma.post.delete({ where: { id } }),
    ]);

    return { deleted: true, id };
  }

  async acceptAnswer(postId: string, userId: string, commentId: unknown) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
      select: {
        id: true,
        authorId: true,
        type: true,
        isResolved: true,
        acceptedCommentId: true,
      },
    });

    if (!post) {
      throw new NotFoundException('Bài viết không tồn tại');
    }
    if (post.authorId !== userId) {
      throw new ForbiddenException(
        'Chỉ tác giả bài viết mới có thể đánh dấu câu trả lời được chấp nhận',
      );
    }
    if (post.type !== 'QA') {
      throw new BadRequestException(
        'Chỉ bài viết Hỏi & Đáp mới có thể đánh dấu câu trả lời được chấp nhận',
      );
    }

    if (commentId === null || commentId === undefined || commentId === '') {
      return this.prisma.post.update({
        where: { id: postId },
        data: { acceptedCommentId: null, isResolved: false },
        select: { id: true, isResolved: true, acceptedCommentId: true },
      });
    }

    if (typeof commentId !== 'string') {
      throw new BadRequestException('Mã bình luận không hợp lệ');
    }

    const cleanCommentId = commentId.trim();
    const comment = await this.prisma.comment.findUnique({
      where: { id: cleanCommentId },
      select: { id: true, postId: true },
    });

    if (!comment) {
      throw new NotFoundException('Bình luận không tồn tại');
    }
    if (comment.postId !== postId) {
      throw new BadRequestException(
        'Bình luận này không thuộc bài viết hiện tại',
      );
    }

    return this.prisma.post.update({
      where: { id: postId },
      data: { acceptedCommentId: cleanCommentId, isResolved: true },
      select: { id: true, isResolved: true, acceptedCommentId: true },
    });
  }

  async reactToPost(userId: string, postId: string, type: string) {
    if (typeof type !== 'string' || !VALID_REACTION_TYPES.has(type)) {
      throw new BadRequestException('Loại tương tác không hợp lệ');
    }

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

    try {
      return await this.prisma.reaction.create({
        data: { userId, postId, type: type as any },
      });
    } catch (error: any) {
      if (error?.code === 'P2003') {
        throw new NotFoundException('Bài viết không tồn tại hoặc đã bị xóa');
      }
      throw error;
    }
  }
}