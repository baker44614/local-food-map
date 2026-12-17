import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { unknownRequirements } from "../types/food-source";
import { isHttpUrl, requirementLines, toTelHref } from "./contact";

describe("contact formatting", () => {
  it("builds a tel link from a published phone number", () => {
    assert.equal(toTelHref("(330) 555-0100"), "tel:3305550100");
    assert.equal(toTelHref("+1 330-555-0100"), "tel:+13305550100");
    assert.equal(toTelHref("call the office"), null);
  });

  it("accepts http(s) appointment links only", () => {
    assert.equal(isHttpUrl("https://example.org/schedule"), true);
    assert.equal(isHttpUrl("http://example.org/schedule"), true);
    assert.equal(isHttpUrl("javascript:alert(1)"), false);
    assert.equal(isHttpUrl("not a url"), false);
  });

  it("lists published requirements and skips rules the source left blank", () => {
    const lines = requirementLines({
      ...unknownRequirements(),
      residency: "Stark County residents",
      zipCodes: ["44702", "44703"],
      requiresChurchService: true,
      idNotes: "Photo ID",
      letterOfProxyNotes: "A signed letter lets someone else pick up.",
    });
    assert.deepEqual(
      lines.map((line) => line.label),
      ["Residency", "ZIP codes", "Church service", "Identification", "Letter of proxy"],
    );
    assert.equal(requirementLines(unknownRequirements()).length, 0);
  });
});
