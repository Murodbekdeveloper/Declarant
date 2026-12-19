import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Response } from 'express';

/**
 * Xatolarni FastAPI formatida qaytaradi: `{ "detail": "..." }`.
 * Frontend va demo UI Python backend bilan bir xil javob oladi.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('HttpException');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      let detail: unknown = exception.message;
      if (typeof body === 'string') {
        detail = body;
      } else if (body && typeof body === 'object') {
        const b = body as Record<string, unknown>;
        if ('detail' in b) detail = b.detail;
        else if (Array.isArray(b.message)) detail = b.message;
        else if (typeof b.message === 'string') detail = b.message;
      }
      res.status(status).json({ detail });
      return;
    }

    // Multer xatolari (masalan, juda ko'p fayl)
    const err = exception as { name?: string; code?: string; message?: string };
    if (err && err.name === 'MulterError') {
      res.status(HttpStatus.BAD_REQUEST).json({ detail: err.message ?? 'Fayl yuklash xatosi' });
      return;
    }

    this.logger.error(err?.message ?? String(exception), (exception as Error)?.stack);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ detail: 'Internal Server Error' });
  }
}
