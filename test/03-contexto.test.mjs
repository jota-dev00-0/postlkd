import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contextBudget } from '../dist/core/context-budget.js';

test('03-contexto AC 01 desconta instruções, preferências, resposta e delimitadores', () => {
  assert.deepEqual(contextBudget({ instruction: 'ABC', answer: 50, cap: 200, providerCap: 120, modelWindow: 110 }),
    { available: 25, conservative: false, answer: 50 });
  assert.throws(() => contextBudget({ instruction: 'preferências demais', answer: 80, cap: 90 }), /Reduza/);
});

test('03-contexto AC 07 sem janela conhecida usa o limite conservador configurado', () => {
  assert.deepEqual(contextBudget({ instruction: '', answer: 50, cap: 100 }),
    { available: 18, conservative: true, answer: 50 });
});
