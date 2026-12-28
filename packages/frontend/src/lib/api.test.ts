import { expect, it } from 'vitest';
import { ApiError, describeError } from './api';

it('says once when to try again', () => {
  const text = describeError(new ApiError(429, 'RATE_LIMITED', 'Too many requests, try again in 30 s', [], 30));
  expect(text.match(/try again/gi)).toHaveLength(1);
});
it('names the field that is wrong', () => {
  expect(describeError(new ApiError(400, 'VALIDATION', 'Some fields are invalid', [{ path: 'bio', message: 'Too long' }]))).toBe('bio: Too long');
});
