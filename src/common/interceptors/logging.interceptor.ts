
import { Inject, Injectable } from '@nestjs/common';

import type {
  CallHandler,
  ExecutionContext,
  LoggerService,
  NestInterceptor,
} from '@nestjs/common';

import { WINSTON_MODULE_NEST_PROVIDER } from 'nest-winston';
import { Observable, tap } from 'rxjs';

const SLOW_REQUEST_MS = 1000;

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  constructor(
    @Inject(WINSTON_MODULE_NEST_PROVIDER)
    private readonly logger: LoggerService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const httpContext = context.switchToHttp();
    const req = httpContext.getRequest();
    const { method, url } = req;

    const start = Date.now();

    return next.handle().pipe(
      tap(() => {
        const res = httpContext.getResponse();
        const duration = Date.now() - start;
        const message = `${method} ${url} ${res.statusCode} - ${duration}ms`;

        if (duration >= SLOW_REQUEST_MS) {
          this.logger.warn(`Slow request detected: ${message}`, 'HTTP');
        } else {
          this.logger.log(message, 'HTTP');
        }
      }),
    );
  }
}
