import { test } from "node:test";
import assert from "node:assert/strict";
import { patientDialogue } from "../server/dialogueScope.mjs";

test("scope follows an explicit medication owner, including in mixed utterances", () => {
  assert.equal(patientDialogue("My father uses X, but I take Y."), "I take Y");
  assert.equal(patientDialogue("Mi hermano toma X y yo tomo Y."), "yo tomo Y");
  assert.equal(patientDialogue("My mother says I should take X."), "My mother says I should take X.");
  assert.equal(patientDialogue("Mi hija me da X."), "Mi hija me da X.");
  assert.equal(patientDialogue("My dad takes me to the pharmacy."), "My dad takes me to the pharmacy.");
  assert.equal(patientDialogue("I take 0.5 mg."), "I take 0.5 mg.");
});
