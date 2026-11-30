import * as winston from 'winston';
import 'winston-daily-rotate-file';
import { utilities as nestWinstonUtils } from 'nest-winston';

const isProd = process.env.NODE_ENV === 'production';

// Serverless platforms such as Vercel have no writable disk,
// so there we log to the terminal only.
const canWriteFiles = !process.env.VERCEL;

const consoleTransport = new winston.transports.Console({
  format: winston.format.combine(
    winston.format.timestamp(),
    nestWinstonUtils.format.nestLike('SocialApp', {
      colors: canWriteFiles,
      prettyPrint: canWriteFiles,
    }),
  ),
});

// All logs, rotated daily
const combinedFile = new winston.transports.DailyRotateFile({
  dirname: 'logs',
  filename: 'combined-%DATE%.log',
  datePattern: 'YYYY-MM-DD',
  maxFiles: '14d',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json(),
  ),
});

// Errors only
const errorFile = new winston.transports.DailyRotateFile({
  dirname: 'logs',
  filename: 'error-%DATE%.log',
  datePattern: 'YYYY-MM-DD',
  level: 'error',
  maxFiles: '30d',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json(),
  ),
});

export const winstonConfig: winston.LoggerOptions = {
  level: isProd ? 'info' : 'debug',
  transports: canWriteFiles
    ? [consoleTransport, combinedFile, errorFile]
    : [consoleTransport],
};
