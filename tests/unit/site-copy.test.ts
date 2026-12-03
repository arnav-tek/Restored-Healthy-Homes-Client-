import assert from "node:assert/strict";
import { test } from "node:test";
import {
  isLegalEmailParagraph,
  legalListItems,
  splitContactCopy,
  splitDisclaimerCopy,
} from "../../src/domain/site-copy";

test("contact preview separates the email response from saved reason descriptions", () => {
  assert.deepEqual(
    splitContactCopy(
      "## Email Us\r\n\r\nA response note.\r\n\r\n## For Clients\r\n\r\nA description.",
    ),
    {
      heading: "Email Us",
      response: ["A response note."],
      reasons: [{ heading: "For Clients", paragraphs: ["A description."] }],
    },
  );
  assert.deepEqual(splitContactCopy("Existing plain text."), {
    heading: "Email Us",
    response: ["Existing plain text."],
    reasons: [],
  });
});

test("disclaimer uses its saved revision and recognizes only standalone lists and email addresses", () => {
  const body = "## Directory Purpose\n\nA paragraph.";
  assert.deepEqual(
    splitDisclaimerCopy(`Last updated: December 2, 2026\n\n${body}`),
    {
      revision: "Last updated: December 2, 2026",
      body,
    },
  );
  assert.deepEqual(splitDisclaimerCopy(body), { revision: null, body });
  assert.deepEqual(legalListItems("- One\n- Two"), ["One", "Two"]);
  assert.equal(legalListItems("- One\nThis is not a list item."), null);
  assert(isLegalEmailParagraph("help@example.invalid"));
  for (const invalid of [
    "help@example.invalid?bcc=other",
    "javascript:alert(1)",
    "<a>help@example.invalid</a>",
  ])
    assert.equal(isLegalEmailParagraph(invalid), false);
});
