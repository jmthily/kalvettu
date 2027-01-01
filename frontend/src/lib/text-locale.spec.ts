import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isMostlyEnglish, needsEnglishTranslation } from "./text-locale";

describe("text-locale", () => {
  it("flags Tamil text", () => {
    assert.equal(needsEnglishTranslation("அவர் ஒரு அன்பான தாய்."), true);
  });

  it("skips English text", () => {
    assert.equal(isMostlyEnglish("A loving mother and grandmother."), true);
  });
});