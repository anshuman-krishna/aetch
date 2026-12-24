import { defineConfig } from 'prisma/config';

try {
  process.loadEnvFile();
} catch {
  // no .env: ci and hosts set real environment variables
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations', seed: 'tsx prisma/seed.ts' },
  // migrations take locks and need a real session, so prefer the unpooled url when there is one
  datasource: { url: process.env.DATABASE_URL_DIRECT || process.env.DATABASE_URL || '' },
});
