import test from "node:test";
import assert from "node:assert/strict";
import {checkPrivateContext} from "../src/lib/privateContext.ts";
import {record} from "./evaluation/private-context-cases.mjs";

function cards(text, patient = record) {
  return checkPrivateContext({text, record:patient, speaker:"patient", local:"US", doctorLang:"en"}).items;
}

test("chest symptoms surface documented history without assigning a cause", () => {
  for (const text of ["I have chest pain.", "Me duele el pecho."]) {
    const card = cards(text).find(item => item.id === "c2");
    assert.equal(card?.level, "relevant");
    assert.match(card.why, /cause remains undetermined/);
  }
  for (const text of ["My father has chest pain.", "No tengo dolor de pecho."]) {
    assert.equal(cards(text).some(item => item.id === "c2"),false);
  }
  assert.deepEqual(cards("My chest hurts.",{}),[]);
});

test("proposed CT distinguishes unknown, excluded and explicit contrast", () => {
  for (const text of ["We are ordering a CT scan.", "Vamos a pedir una tomografía."]) {
    const card = cards(text).find(item => item.id === "c4");
    assert.equal(card?.level,"relevant");
    assert.match(card.why,/whether IV contrast is planned/);
  }
  assert.ok(cards("We will order a CT with contrast.").some(item => item.id === "c4" && item.level === "alert"));
  for (const text of ["We will order a CT without contrast.", "Vamos a pedir una TAC sin contraste.", "We are not ordering a CT scan."]) {
    assert.equal(cards(text).some(item => item.id === "c4"),false);
  }
});
