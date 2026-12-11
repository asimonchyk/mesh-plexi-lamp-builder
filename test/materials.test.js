import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MESHES, phys, fbm } from '../src/materials.js';

const mesh = (id, extra = {}) => {
  const m = MESHES.find((x) => x.id === id);
  return { kind: 'mesh', shape: 'rect', w: 100, d: 100, ap: m.a, wire: m.d, ...extra };
};
const plexi = (t, extra = {}) => ({ kind: 'plexi', shape: 'rect', w: 100, d: 100, thick: t, finish: 'opal', form: 'heat', ...extra });

test('catalogue mesh counts match their names (wires per inch = 25.4 / pitch)', () => {
  for (const m of MESHES.filter((x) => x.id !== 'custom')) {
    const named = Number(m.id.slice(1));
    const real = phys(mesh(m.id)).meshNo;
    assert.ok(Math.abs(real - named) / named < 0.05, `${m.id}: ${real}`);
  }
});

test('open area follows (a / p)^2', () => {
  const p = phys(mesh('m60'));
  assert.ok(Math.abs(p.OA - (0.25 / 0.42) ** 2) < 1e-9);
});

test('Mesh 60 areal weight is close to supplier data (~0.87 kg/m²)', () => {
  const g = phys(mesh('m60')).gsm;
  assert.ok(g > 780 && g < 980, `${g} g/m²`);
});

test('coarser, thicker-wire mesh is stiffer and holds a longer overhang', () => {
  const fine = phys(mesh('m60')), coarse = phys(mesh('m10'));
  assert.ok(coarse.D > fine.D);
  assert.ok(coarse.over > fine.over);
  assert.ok(coarse.rMin > fine.rMin);
});

test('acrylic stiffness scales with thickness cubed', () => {
  const r = phys(plexi(4)).D / phys(plexi(2)).D;
  assert.ok(Math.abs(r - 8) < 1e-9);
});

test('cold-bent acrylic needs a far larger radius than heat-formed', () => {
  assert.equal(phys(plexi(3, { form: 'cold' })).rMin, 540);
  assert.equal(phys(plexi(3, { form: 'heat' })).rMin, 9);
});

test('disc area is π·w·d/4', () => {
  const p = phys(mesh('m60', { shape: 'disc', w: 40, d: 40 }));
  assert.ok(Math.abs(p.area - Math.PI * 400) < 1e-9);
});

test('noise is deterministic and bounded', () => {
  const a = fbm(1.3, 2.7, 0.4, 5), b = fbm(1.3, 2.7, 0.4, 5);
  assert.equal(a, b);
  for (let i = 0; i < 500; i++) {
    const v = fbm(i * 0.37, i * 0.11, i * 0.07, 3);
    assert.ok(v >= -1.1 && v <= 1.1);
  }
});
