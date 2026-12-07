import { test } from "node:test";
import assert from "node:assert/strict";
import { mentionIntent } from "../server/mentionIntent.mjs";

for (const [sentence, expected] of [
  ["Do not take amoxicillin.", "avoided"],
  ["Antes tomaba amoxicillin.", "past"],
  ["What if we use amoxicillin?", "hypothetical"],
  ["Voy a recetar amoxicillin.", "planned"],
  ["I used to take aspirin, but will start amoxicillin.", "planned"],
  ["I might try to avoid amoxicillin.", "unspecified"],
  ["We could try to avoid amoxicillin.", "unspecified"],
  ["I heard about amoxicillin.", "unspecified"],
]) {
  test(sentence, () => {
    const start = sentence.indexOf("amoxicillin");
    assert.equal(mentionIntent(sentence, start, start + 11), expected);
  });
}

test("avoidance of one substance does not negate a different plan", () => {
  const line = "Avoid aspirin and prescribe gabapentin";
  assert.equal(mentionIntent(line, line.indexOf("gabapentin"), line.length), "unspecified");
  const prompt = "Should I avoid gabapentin?";
  assert.equal(mentionIntent(prompt, prompt.indexOf("gabapentin"), prompt.length-1), "hypothetical");
  const next = "Without delay start gabapentin";
  assert.notEqual(mentionIntent(next, next.indexOf("gabapentin"), next.length), "avoided");
});
