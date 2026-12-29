import test from 'node:test';
import assert from 'node:assert/strict';
import { isAuthorizedAdminEmail } from './adminConfig';

const ALLOWLIST = 'admin@example.com';

test('allows exact verified allowlisted email (case-insensitive)', () => {
  assert.equal(isAuthorizedAdminEmail('admin@example.com', true, ALLOWLIST), true);
  assert.equal(isAuthorizedAdminEmail('Admin@Example.com', true, ALLOWLIST), true);
  assert.equal(isAuthorizedAdminEmail('  admin@example.com  ', true, ALLOWLIST), true);
});

test('blocks unverified allowlisted email', () => {
  assert.equal(isAuthorizedAdminEmail('admin@example.com', false, ALLOWLIST), false);
  assert.equal(isAuthorizedAdminEmail('admin@example.com', null, ALLOWLIST), false);
  assert.equal(isAuthorizedAdminEmail('admin@example.com', undefined, ALLOWLIST), false);
});

test('blocks different Google account even when verified', () => {
  assert.equal(isAuthorizedAdminEmail('player@example.com', true, ALLOWLIST), false);
  assert.equal(isAuthorizedAdminEmail('admin@other.com', true, ALLOWLIST), false);
});

test('blocks missing email or empty allowlist', () => {
  assert.equal(isAuthorizedAdminEmail('', true, ALLOWLIST), false);
  assert.equal(isAuthorizedAdminEmail(null, true, ALLOWLIST), false);
  assert.equal(isAuthorizedAdminEmail('admin@example.com', true, ''), false);
});
