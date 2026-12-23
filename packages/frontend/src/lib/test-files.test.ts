import { describe, expect, it } from 'vitest';
import { pairTestFiles, parseJsonCases } from './test-files';

const files = (...paths: string[]) => paths.map((path) => ({ path, text: `<${path}>` }));
const summary = (...paths: string[]) => pairTestFiles(files(...paths)).cases.map((c) => [c.name, c.output]);

describe('pairTestFiles', () => {
  it('pairs 1.in with 1.out in numeric order', () => {
    expect(summary('10.in', '10.out', '2.out', '2.in')).toEqual([
      ['2.in', '<2.out>'],
      ['10.in', '<10.out>'],
    ]);
  });
  it('pairs input1.txt with output1.txt', () => {
    expect(summary('output1.txt', 'input1.txt')).toEqual([['input1.txt', '<output1.txt>']]);
  });
  it('pairs Polygon names', () => {
    expect(summary('tests/01', 'tests/01.a', 'tests/02', 'tests/02.a')).toEqual([
      ['tests/01', '<tests/01.a>'],
      ['tests/02', '<tests/02.a>'],
    ]);
  });
  it('pairs parallel folders', () => {
    expect(summary('data/input/3.txt', 'data/output/3.txt')).toEqual([['data/input/3.txt', '<data/output/3.txt>']]);
  });
  it('does not mistake words containing "in" for a role', () => {
    expect(summary('minimum1.in', 'minimum1.out')).toEqual([['minimum1.in', '<minimum1.out>']]);
  });
  it('reports missing halves and skips archive clutter', () => {
    const r = pairTestFiles(files('1.in', '9.out', '__MACOSX/._1.in', '.DS_Store'));
    expect(r.cases).toEqual([{ name: '1.in', input: '<1.in>', output: null, isSample: false }]);
    expect(r.orphans).toEqual(['9.out']);
  });
  it('flags samples by name', () => {
    expect(pairTestFiles(files('sample-1.in', 'sample-1.ans')).cases[0]).toMatchObject({ isSample: true, output: '<sample-1.ans>' });
  });
});

describe('parseJsonCases', () => {
  it('accepts both field spellings', () => {
    expect(parseJsonCases('[{"input":"1","output":"2"},{"input_data":"3","expected_output":"4","is_sample":true}]')).toMatchObject([
      { input: '1', output: '2', isSample: false },
      { input: '3', output: '4', isSample: true },
    ]);
  });
  it('explains what is wrong', () => {
    expect(() => parseJsonCases('nope')).toThrow('not valid JSON');
    expect(() => parseJsonCases('{"a":1}')).toThrow('array of cases');
    expect(() => parseJsonCases('[{"output":"2"}]')).toThrow('Case 1 has no "input"');
  });
});
