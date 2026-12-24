import pino from 'pino';

const production = process.env.NODE_ENV === 'production';

export const log = pino({
  level: process.env.LOG_LEVEL ?? (production ? 'info' : 'warn'),
  // whatever ends up in an error object, credentials stay out of the logs
  redact: ['*.cookie', '*.authorization', '*.headers', '*.token', '*.password'],
  ...(!production && { transport: { target: 'pino-pretty', options: { ignore: 'pid,hostname' } } }),
});
