import {test} from "node:test";
import assert from "node:assert/strict";
import {semanticHistory} from "../src/lib/topicRetrieval.ts";
import {checkPrivateContext} from "../src/lib/privateContext.ts";

test("bilingual semantic retrieval only surfaces existing entries and responds to in-place edits", () => {
  const row = {id:"prior",name:"Varicela",note:"Original record"};
  const record = {conditions:[row]};
  const find = () => semanticHistory(record, "Had chickenpox as a child.", "en");
  const [card] = find();
  assert.equal(card.id, row.id);
  assert.equal(card.level, "relevant");
  assert.equal(card.detail, row.note);
  row.name = "Osteoporosis";
  assert.deepEqual(find(), []);
});

test("exclude a clearly attributed relative's medication from every private retrieval path", () => {
  const record = {allergies:[{id:"allergy",substance:"gabapentin",reaction:"rash"}]};
  const input = {record,doctorLang:"en",speaker:"patient",local:"US"};
  assert.deepEqual(checkPrivateContext({...input,text:"My father takes Gabarone."}).items,[]);
  assert.equal(checkPrivateContext({...input,text:"My father takes aspirin but I take Gabarone."}).items[0].level,"alert");
});
