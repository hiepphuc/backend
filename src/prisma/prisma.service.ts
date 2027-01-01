import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService
  extends PrismaClient<
    Prisma.PrismaClientOptions,
    'query' | 'warn' | 'error'
  >
  implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private readonly logQueries: boolean;
  private readonly slowQueryMs: number;

  constructor() {
    const logQueries = process.env.PRISMA_LOG_QUERIES === 'true';
    const rawSlowMs = Number(process.env.PRISMA_SLOW_QUERY_MS);
    const slowQueryMs =
      process.env.PRISMA_SLOW_QUERY_MS !== undefined &&
        Number.isFinite(rawSlowMs) &&
        rawSlowMs >= 0
        ? rawSlowMs
        : 0;

    const logConfig: Prisma.LogDefinition[] = [
      { emit: 'event', level: 'warn' },
      { emit: 'event', level: 'error' },
    ];

    if (logQueries || slowQueryMs > 0) {
      logConfig.push({ emit: 'event', level: 'query' });
    }

    super({ log: logConfig });

    this.logQueries = logQueries;
    this.slowQueryMs = slowQueryMs;

    this.$on('warn', (e) => {
      this.logger.warn(e.message);
    });

    this.$on('error', (e) => {
      this.logger.error(e.message);
    });

    if (this.logQueries || this.slowQueryMs > 0) {
      this.$on('query', (e) => {
        const compactSql = e.query.replace(/\s+/g, ' ').trim();
        const sqlPreview =
          compactSql.length > 260
            ? `${compactSql.slice(0, 260)}...`
            : compactSql;
        const isSlow = this.slowQueryMs > 0 && e.duration >= this.slowQueryMs;

        if (isSlow) {
          this.logger.warn(`[SLOW QUERY] ${e.duration}ms | ${sqlPreview}`);
        } else if (this.logQueries) {
          this.logger.log(`[QUERY] ${e.duration}ms | ${sqlPreview}`);
        }
      });
    }
  }

  async onModuleInit() {
    const connectStart = performance.now();
    await this.$connect();
    const connectMs = Math.round(performance.now() - connectStart);
    this.logger.log(`Đã kết nối database (${connectMs}ms)`);

    if (this.logQueries) {
      const ping1Start = performance.now();
      await this.$queryRaw`SELECT 1`;
      const ping1Ms = Math.round(performance.now() - ping1Start);

      const ping2Start = performance.now();
      await this.$queryRaw`SELECT 1`;
      const ping2Ms = Math.round(performance.now() - ping2Start);

      this.logger.log(
        `[PING] SELECT 1 lần 1: ${ping1Ms}ms | lần 2 (warm): ${ping2Ms}ms`,
      );
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}