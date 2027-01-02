import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatSize } from '../calculators/format-size.js';

const validCases = [
  [0, '0 GB'],
  [0.0000005, '0.5 KB'],
  [0.0005, '500 KB'],
  [0.25, '250 MB'],
  [1, '1 GB'],
  [300, '300 GB'],
  [999.999, '1 TB'],
  [1500, '1.5 TB'],
  [2500000, '2.5 PB'],
  [5000000000, '5000 PB'],
];

for (const [gigabytes, expected] of validCases) {
  test(`formats ${gigabytes} GB as ${expected}`, () => {
    assert.equal(formatSize(gigabytes), expected);
  });
}

const invalidInputs = [-1, NaN, Infinity, -Infinity, '5'];
for (const input of invalidInputs) {
  test(`throws RangeError for ${String(input)}`, () => {
    assert.throws(() => formatSize(input), RangeError);
  });
}
