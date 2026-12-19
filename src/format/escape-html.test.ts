import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { escapeHtml } from "./escape-html";

describe("escapeHtml", () => {
  it("neutralizes markup that a tooltip sink would otherwise treat as HTML", () => {
    assert.equal(
      escapeHtml(`Pantry <img src=x onerror=alert(1)> & "Hall"`),
      "Pantry &lt;img src=x onerror=alert(1)&gt; &amp; &quot;Hall&quot;",
    );
  });
});
