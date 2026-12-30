#!/usr/bin/env node
// Pure-Node mathematical & DRC verification for Pack-S3 《灵凫 · 翼下藏光》.
import assert from 'node:assert/strict';
import {
  ARTIFACT_SPEC,
  BOARD_METRICS,
  EDGE_POLYGON,
  MOUNTING_HOLES,
  INTERFACES,
  PCB_STACK,
  polygonAreaMm2,
  pointInPolygon,
  distToEdgeMm,
  evalLinkage,
  evaluateRevision,
  validateGpioSafety,
  checkSilkscreenDRC,
  generateOneToOneSVG,
  generateKiCadSchematic,
  generateKiCadPCB,
  generateBomCSV
} from '../../../labs/wing-pcb-fit/pcb-kernel.mjs';

// 1. Artifact proportion honesty check (0.85 ratio)
assert(ARTIFACT_SPEC.ratioErrorPct < 0.25, `Ratio error too large: ${ARTIFACT_SPEC.ratioErrorPct}%`);

// 2. Shaped PCB polygon area & closed-loop sanity
const area = polygonAreaMm2(EDGE_POLYGON);
assert(area > 1200 && area < 2400, `Unexpected feather-wing PCB area: ${area} mm^2`);
assert(EDGE_POLYGON.length >= 120, 'Edge contour must be densely sampled');

// 3. Mounting holes & all interface boxes strictly inside PCB
for (const h of MOUNTING_HOLES) {
  assert(pointInPolygon(h.x, h.y, EDGE_POLYGON), `Hole ${h.id} outside Edge.Cuts`);
  const edgeClear = distToEdgeMm(h.x, h.y, EDGE_POLYGON);
  assert(edgeClear >= 2.2, `Hole ${h.id} too close to board edge: ${edgeClear.toFixed(2)} mm`);
}
for (const f of INTERFACES) {
  for (const [cx, cy] of [
    [f.x - f.w / 2, f.y - f.h / 2], [f.x + f.w / 2, f.y - f.h / 2],
    [f.x - f.w / 2, f.y + f.h / 2], [f.x + f.w / 2, f.y + f.h / 2],
    [f.labelBox.x, f.labelBox.y], [f.labelBox.x + f.labelBox.w, f.labelBox.y],
    [f.labelBox.x, f.labelBox.y + f.labelBox.h], [f.labelBox.x + f.labelBox.w, f.labelBox.y + f.labelBox.h]
  ]) {
    assert(pointInPolygon(cx, cy, EDGE_POLYGON), `Interface ${f.id} corner (${cx.toFixed(1)}, ${cy.toFixed(1)}) outside Edge.Cuts`);
  }
}

// 4. 4-bar linkage 360-degree full-crank closure & 13.8 deg nod check
let validSteps = 0;
for (let i = 0; i < 360; i++) {
  const st = evalLinkage((i / 360) * Math.PI * 2);
  assert(st !== null && Number.isFinite(st.nodDeg), `Linkage failed at ${i} deg`);
  validSteps++;
}
assert.equal(validSteps, 360);
assert(BOARD_METRICS.linkage.nodDeg > 13.0 && BOARD_METRICS.linkage.nodDeg < 14.5, `Unexpected nod: ${BOARD_METRICS.linkage.nodDeg}`);
assert(BOARD_METRICS.linkage.gammaMin >= 40, `Transmission angle too low: ${BOARD_METRICS.linkage.gammaMin}`);

// 5. Rev.A collision vs Rev.B clearance (>= 3.60 mm)
const revA = evaluateRevision('A');
const revB = evaluateRevision('B');
assert.equal(revA.mechPass, false, 'Rev.A must fail mechanical clearance');
assert(revA.minClearanceMm < -1.5, `Rev.A must detect real linkage collision, got ${revA.minClearanceMm}`);
assert.equal(revB.mechPass, true, 'Rev.B must pass mechanical clearance');
assert(revB.minClearanceMm >= PCB_STACK.minMechClearanceTargetMm, `Rev.B clearance ${revB.minClearanceMm} < ${PCB_STACK.minMechClearanceTargetMm}`);

// 6. GPIO strapping pin exclusion (GPIO 2 / 8 / 9 strictly forbidden)
const gpio = validateGpioSafety();
assert.equal(gpio.passed, true, `GPIO strapping conflict: ${JSON.stringify(gpio.conflicts)}`);
const usedNums = new Set(gpio.used.map(u => u.gpio));
assert(usedNums.has(4) && usedNums.has(5) && usedNums.has(6) && usedNums.has(7), 'Expected GPIO 4/5/6/7');
assert(!usedNums.has(2) && !usedNums.has(8) && !usedNums.has(9), 'Forbidden strapping pins 2/8/9 must stay NC');

// 7. Silkscreen vs interface legend AABB zero-overlap DRC (clean at 0.58, alarms at 0.90)
const cleanSilk = checkSilkscreenDRC(0.58);
const denseSilk = checkSilkscreenDRC(0.90);
assert.equal(cleanSilk.passed, true, `Default silkscreen 0.58 collided with: ${cleanSilk.collisions}`);
assert.equal(denseSilk.passed, false, 'Over-dense silkscreen 0.90 must trigger keepout collision alarm');
assert(denseSilk.collisions.length >= 3, `Expected >=3 legend collisions at density 0.90, got ${denseSilk.collisions.length}`);

// 8. 1:1 SVG closed Edge.Cuts path + KiCad & BOM exports
const svg = generateOneToOneSVG({ density: 0.58 });
assert(svg.includes('mm"') && svg.includes('id="Edge.Cuts"') && svg.includes('id="F.SilkS"') && svg.includes('id="Drill"') && svg.includes(' Z"'), 'Invalid 1:1 SVG structure');
const sch = generateKiCadSchematic();
const pcb = generateKiCadPCB();
const bom = generateBomCSV();
assert(sch.startsWith('(kicad_sch') && sch.includes('GPIO6=I2C_SDA'), 'Invalid KiCad schematic');
assert(pcb.startsWith('(kicad_pcb') && pcb.includes('(layer "Edge.Cuts")') && pcb.includes('J2_SRV'), 'Invalid KiCad PCB');
assert(bom.includes('ESP32-C3') && bom.includes('470 μF') && bom.includes('1.0 A PTC'), 'Invalid BOM CSV');

console.log(
  `PASS Pack-S3 unit: area=${area.toFixed(1)}mm², 360° linkage nod=${BOARD_METRICS.linkage.nodDeg.toFixed(2)}° (γmin=${BOARD_METRICS.linkage.gammaMin.toFixed(1)}°), ` +
  `Rev.A=${revA.minClearanceMm}mm(撞) vs Rev.B=+${revB.minClearanceMm}mm(过), GPIO4/5/6/7 safe (2/8/9 NC), ` +
  `silkDRC(0.58)=0 / silkDRC(0.90)=${denseSilk.collisions.length} alarms, 1:1 SVG/KiCad/BOM OK.`
);
