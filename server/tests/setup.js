// Runs before every test file. Forces a self-contained test environment so tests
// behave the same on a developer machine and on the CI runner (no .env needed).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
process.env.DATABASE_URL = '';
