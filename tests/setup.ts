import '@testing-library/jest-dom/vitest';

/**
 * Global test setup.
 *
 * Kept deliberately small: tests import what they need explicitly (vitest globals are
 * off in vitest.config.ts) so every file states its own dependencies.
 */
