import { expect, it } from 'vitest';
import { createReportSchema, usernameSchema } from '../src';

it('keeps names that look official for whoever runs the site, and lets similar ones pass', () => {
  const ok = (name: string) => usernameSchema.safeParse(name).success;
  for (const name of ['admin', 'Admin_1', '_moderator_', 'CodeDuel', 'support24', 'Ghost', 'adm1n', 'moderators', 'admin_team', 'the_admin', 'Support_Team', 'codeduel_staff', 'C0deDuel_1']) expect(ok(name), name).toBe(false);
  for (const name of ['admiral', 'ghostly', 'supporter', 'systematic', 'badminton', 'system_of_a_down', 'mod_1e9', 'ghost_rider']) expect(ok(name), name).toBe(true);
});
it('takes the reasons of a duel for a duel and those of a problem for a problem', () => {
  const ok = (r: object) => createReportSchema.safeParse(r).success;
  expect(ok({ duel: 'K7QX2M', about: 'ada', reason: 'idle' })).toBe(true);
  expect(ok({ problem: 'touch-count', reason: 'unclear', note: '' })).toBe(true);
  expect(ok({ duel: 'K7QX2M', about: 'ada', reason: 'unclear' })).toBe(false);
  expect(ok({ problem: 'touch-count', reason: 'other' })).toBe(false);
  expect(ok({ problem: 'touch-count', reason: 'other', note: 'The picture is missing' })).toBe(true);
});
