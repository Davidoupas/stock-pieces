import { decode, normalize } from "./oem.ts";
import assert from "node:assert/strict";

assert.equal(normalize("A 204 820 12 45"), "A2048201245");
assert.equal(normalize("a204.820.12.45"), "A2048201245");
assert.equal(normalize("2048201245"), "A2048201245");
assert.equal(normalize("A20482012459051"), "A2048201245");
assert.equal(normalize("Q0001234V001"), "Q0001234V001");
assert.equal(normalize("0 281 030 218"), "A0281030218"); // 10 chiffres -> A ajouté (Bosch aussi 10 chiffres : l'utilisateur corrige si besoin)

const d = decode("A 204 820 12 45");
assert.equal(d.pretty, "A 204 820 12 45");
assert.equal(d.code, "204");
assert.match(d.designedFor ?? "", /W204/);
assert.match(d.family ?? "", /éclairage/);

assert.match(decode("A4518200061").designedFor ?? "", /Smart Fortwo 451/);
assert.match(decode("A6420101234").designedFor ?? "", /OM642/);
assert.equal(decode("XYZ123").designedFor, undefined);
console.log("OK — décodeur OEM");
