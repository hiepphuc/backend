import {
  CanActivate,
  ExecutionContext,
  Injectable,
  InternalServerErrorException,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  createRemoteJWKSet,
  decodeProtectedHeader,
  jwtVerify,
  type JWTPayload,
} from 'jose';

const ASYMMETRIC_ALGS = ['ES256', 'RS256'] as const;

const INVALID_TOKEN_CODES = new Set([
  'ERR_JWT_INVALID',
  'ERR_JWT_CLAIM_VALIDATION_FAILED',
  'ERR_JWS_INVALID',
  'ERR_JWS_SIGNATURE_VERIFICATION_FAILED',
  'ERR_JWKS_NO_MATCHING_KEY',
  'ERR_JWKS_MULTIPLE_MATCHING_KEYS',
  'ERR_JOSE_ALG_NOT_ALLOWED',
  'ERR_JOSE_NOT_SUPPORTED',
]);

// Cache ở module scope để mọi controller/module dùng chung 1 bộ JWKS
let cachedJwksUrl: string | undefined;
let cachedJwks: ReturnType<typeof createRemoteJWKSet> | undefined;

function getRemoteJwks(baseUrl: string) {
  const nextUrl = `${baseUrl}/auth/v1/.well-known/jwks.json`;
  if (!cachedJwks || cachedJwksUrl !== nextUrl) {
    cachedJwksUrl = nextUrl;
    cachedJwks = createRemoteJWKSet(new URL(nextUrl), {
      cacheMaxAge: 24 * 60 * 60 * 1000, // 24 giờ
      cooldownDuration: 30_000,         // tối thiểu 30s giữa 2 lần refetch khi gặp kid lạ
    });
  }
  return cachedJwks;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  private readonly logger = new Logger(JwtAuthGuard.name);

  private getSupabaseBaseUrl(): string {
    const raw = process.env.SUPABASE_URL?.trim();
    if (!raw) {
      this.logger.error('Thiếu biến môi trường SUPABASE_URL');
      throw new InternalServerErrorException('Cấu hình xác thực chưa sẵn sàng');
    }
    return raw.replace(/\/+$/, '');
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const authStart = performance.now();
    const request = context.switchToHttp().getRequest();
    const authHeader: string | undefined = request.headers?.authorization;

    const match = /^Bearer\s+(\S+)$/i.exec(authHeader?.trim() ?? '');
    if (!match) {
      throw new UnauthorizedException('Thiếu token xác thực');
    }

    const token = match[1];
    const baseUrl = this.getSupabaseBaseUrl();
    const issuer = `${baseUrl}/auth/v1`;

    let alg: string | undefined;
    try {
      alg = decodeProtectedHeader(token).alg;
    } catch {
      throw new UnauthorizedException('Token không hợp lệ');
    }

    let payload: JWTPayload;
    try {
      if (alg === 'HS256') {
        const jwtSecret = process.env.SUPABASE_JWT_SECRET?.trim();
        if (!jwtSecret) {
          this.logger.error(
            'Token dùng HS256 nhưng thiếu biến môi trường SUPABASE_JWT_SECRET',
          );
          throw new InternalServerErrorException(
            'Cấu hình xác thực chưa sẵn sàng',
          );
        }
        const secretKey = new TextEncoder().encode(jwtSecret);
        ({ payload } = await jwtVerify(token, secretKey, {
          issuer,
          audience: 'authenticated',
          algorithms: ['HS256'],
        }));
      } else if (alg && (ASYMMETRIC_ALGS as readonly string[]).includes(alg)) {
        const jwks = getRemoteJwks(baseUrl);
        ({ payload } = await jwtVerify(token, jwks, {
          issuer,
          audience: 'authenticated',
          algorithms: [...ASYMMETRIC_ALGS],
        }));
      } else {
        throw new UnauthorizedException('Thuật toán token không được hỗ trợ');
      }
    } catch (error: any) {
      if (
        error instanceof UnauthorizedException ||
        error instanceof InternalServerErrorException
      ) {
        throw error;
      }

      const code: string | undefined = error?.code;
      if (code === 'ERR_JWT_EXPIRED') {
        throw new UnauthorizedException(
          'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
        );
      }
      if (code && INVALID_TOKEN_CODES.has(code)) {
        throw new UnauthorizedException('Token không hợp lệ');
      }

      this.logger.error(
        `Lỗi khi xác thực JWT (code=${code ?? 'unknown'}): ${error?.message}`,
      );
      throw new ServiceUnavailableException(
        'Không thể xác thực phiên đăng nhập lúc này',
      );
    }

    if (typeof payload.sub !== 'string' || !payload.sub) {
      throw new UnauthorizedException('Token thiếu định danh người dùng');
    }

    // Đối chiếu với file cũ: giữ lại thêm field nào nếu controller khác đang đọc
    request.user = {
      userId: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : undefined,
      role: typeof payload.role === 'string' ? payload.role : undefined,
    };

    request.authMs = Math.round((performance.now() - authStart) * 10) / 10; //
    return true;
  }
}