import type { Config } from 'jest';
import nextJest from 'next/jest.js';

const withNext = nextJest({ dir: './' });

const shared: Config = {
  clearMocks: true,
  testEnvironment: 'node',
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  setupFiles: ['<rootDir>/tests/env.ts'],
};

// published as es modules only, which jest has to translate
const modules = ['/node_modules/(?!(@auth|@panva|oauth4webapi|jose|preact|uqr)/)'];

export default async function config(): Promise<Config> {
  const unit = await withNext({ ...shared, testMatch: ['<rootDir>/tests/unit/**/*.test.ts'] })();
  const db = await withNext({
    ...shared,
    testMatch: ['<rootDir>/tests/db/**/*.test.ts'],
    globalSetup: '<rootDir>/tests/db/create.ts',
    setupFilesAfterEnv: ['<rootDir>/tests/db/clean.ts'],
  })();
  return {
    projects: [
      { ...unit, displayName: 'unit', transformIgnorePatterns: modules },
      { ...db, displayName: 'db', transformIgnorePatterns: modules },
    ],
    // on github what fails is written next to the line it failed on
    reporters: process.env.GITHUB_ACTIONS ? ['default', 'github-actions'] : ['default'],
    coverageDirectory: 'coverage',
    coverageReporters: ['text-summary', 'lcov'],
    collectCoverageFrom: [
      'src/{lib,server,stencil,tryon,flash-art}/**/*.ts',
      'src/app/**/route.ts',
    ],
  };
}
