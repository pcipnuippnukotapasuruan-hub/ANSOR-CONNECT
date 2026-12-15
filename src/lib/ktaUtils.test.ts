import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_MEMBERS } from '../data/seedData';
import {
  buildKtaVerificationPayload,
  buildKtaVerificationUrl,
  encodeKtaPayload,
  findMemberForKtaScan,
  formatKtaStatusLabel,
  parseKtaScanInput,
  verifyKtaSignature,
} from './ktaUtils';

test('buildKtaVerificationPayload creates valid signed payloads for Ansor, Banser, and dual-role cadres', () => {
  const ansorMember = SEED_MEMBERS.find((m) => m.memberCategory === 'Ansor');
  const banserMember = SEED_MEMBERS.find((m) => m.memberCategory === 'Banser');
  const dualMember = SEED_MEMBERS.find((m) => m.memberCategory === 'Ansor & Banser');

  assert.ok(ansorMember);
  assert.ok(banserMember);
  assert.ok(dualMember);

  const pAnsor = buildKtaVerificationPayload(ansorMember);
  assert.equal(pAnsor.cat, 'Ansor');
  assert.equal(pAnsor.nba, undefined);
  assert.equal(verifyKtaSignature(pAnsor), true);

  const pBanser = buildKtaVerificationPayload(banserMember);
  assert.equal(pBanser.cat, 'Banser');
  assert.equal(pBanser.nba, banserMember.banserNba);
  assert.equal(pBanser.satuan, banserMember.banserSatuan);
  assert.equal(verifyKtaSignature(pBanser), true);

  const pDual = buildKtaVerificationPayload(dualMember);
  assert.equal(pDual.cat, 'Ansor & Banser');
  assert.equal(verifyKtaSignature(pDual), true);
});

test('buildKtaVerificationUrl round-trips through parseKtaScanInput and detects tampering', () => {
  const banserMember = SEED_MEMBERS.find((m) => m.memberCategory === 'Banser')!;
  const url = buildKtaVerificationUrl(banserMember, 'https://ansor-kota-pasuruan.vercel.app');
  assert.ok(url.startsWith('https://ansor-kota-pasuruan.vercel.app/?kta='));

  const parsed = parseKtaScanInput(url);
  assert.equal(parsed.kind, 'signed_payload');
  assert.equal(parsed.signatureValid, true);
  assert.equal(parsed.payload.name, banserMember.fullName);
  assert.equal(parsed.payload.nba, banserMember.banserNba);

  const matched = findMemberForKtaScan(parsed, SEED_MEMBERS);
  assert.equal(matched?.id, banserMember.id);

  // Tamper test: mutate name after signing
  const tamperedPayload = { ...parsed.payload, name: 'Nama Palsu' };
  assert.equal(verifyKtaSignature(tamperedPayload), false);

  const tamperedToken = encodeKtaPayload(tamperedPayload);
  const tamperedParsed = parseKtaScanInput(`https://example.com/?kta=${tamperedToken}`);
  assert.equal(tamperedParsed.kind, 'signed_payload');
  assert.equal(tamperedParsed.signatureValid, false);
});

test('parseKtaScanInput handles raw KTA numbers, NBA Banser codes, and empty inputs', () => {
  const banserMember = SEED_MEMBERS.find((m) => m.memberCategory === 'Banser')!;

  const byKta = parseKtaScanInput(banserMember.memberNo);
  assert.equal(byKta.kind, 'code_lookup');
  assert.equal(findMemberForKtaScan(byKta, SEED_MEMBERS)?.id, banserMember.id);

  const byNba = parseKtaScanInput(banserMember.banserNba!);
  assert.equal(byNba.kind, 'code_lookup');
  assert.equal(findMemberForKtaScan(byNba, SEED_MEMBERS)?.id, banserMember.id);

  const emptyScan = parseKtaScanInput('   ');
  assert.equal(emptyScan.kind, 'invalid');

  assert.equal(formatKtaStatusLabel('active'), 'AKTIF');
  assert.equal(formatKtaStatusLabel('alumni'), 'ALUMNI');
});
