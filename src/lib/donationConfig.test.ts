import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeDonorName,
  normalizeUtrReference,
  validateDonationInput,
} from './donationConfig.ts';

test('normalizeDonorName defaults blank or single-char input to Anonymous', () => {
  assert.equal(normalizeDonorName(''), 'Anonymous');
  assert.equal(normalizeDonorName('   '), 'Anonymous');
  assert.equal(normalizeDonorName('A'), 'Anonymous');
  assert.equal(normalizeDonorName('  Priya   Sharma  '), 'Priya Sharma');
});

test('normalizeUtrReference trims and strips internal whitespace', () => {
  assert.equal(normalizeUtrReference('  4123 5678 9012  '), '412356789012');
});

test('validateDonationInput accepts valid donation record with Anonymous default', () => {
  const result = validateDonationInput({
    donorName: '',
    amountInr: '250',
    utrReference: 'UTR123456789',
    note: 'For winter blankets',
  });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.data.donorName, 'Anonymous');
    assert.equal(result.data.amountInr, 250);
    assert.equal(result.data.utrReference, 'UTR123456789');
    assert.equal(result.data.note, 'For winter blankets');
  }
});

test('validateDonationInput rejects non-integer, zero, negative, or oversized amounts', () => {
  assert.equal(
    validateDonationInput({ donorName: 'Asha', amountInr: '0', utrReference: 'UTR1234' }).ok,
    false,
  );
  assert.equal(
    validateDonationInput({ donorName: 'Asha', amountInr: '-50', utrReference: 'UTR1234' }).ok,
    false,
  );
  assert.equal(
    validateDonationInput({ donorName: 'Asha', amountInr: '12.5', utrReference: 'UTR1234' }).ok,
    false,
  );
  assert.equal(
    validateDonationInput({ donorName: 'Asha', amountInr: '2000000', utrReference: 'UTR1234' }).ok,
    false,
  );
});

test('validateDonationInput rejects short or invalid UTR references', () => {
  assert.equal(
    validateDonationInput({ donorName: 'Asha', amountInr: 100, utrReference: '123' }).ok,
    false,
  );
  assert.equal(
    validateDonationInput({ donorName: 'Asha', amountInr: 100, utrReference: 'bad@ref!' }).ok,
    false,
  );
});
