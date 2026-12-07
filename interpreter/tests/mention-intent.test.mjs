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
