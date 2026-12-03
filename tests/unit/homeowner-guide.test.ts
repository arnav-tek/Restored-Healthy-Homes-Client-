import assert from "node:assert/strict";
import { test } from "node:test";
import {
  guideCategories,
  parseGuideSection,
} from "../../src/domain/homeowner-guide";
import { emptyContent } from "../../src/domain/site-content";
import {
  parseContentFields,
  parseContentMutation,
  projectPublishedContent,
} from "../../src/validation/site-content";

const intro = "Specialty introduction.";
const credentials = [
  "## Credentials",
  "One | First meaning\nTwo | Second meaning",
];
const questions = [
  "## Ask before hiring",
  "- First question?\n- Second question?",
  "A closing note.",
];
const regular = [intro, ...credentials, ...questions].join("\n\n");
const trades = [
  intro,
  ...credentials,
  "## Trades notes",
  "- One trade note.",
  ...questions,
].join("\n\n");

test("guide separates ordered credentials, questions, trades notes and closing copy", () => {
  assert.deepEqual(parseGuideSection(trades.replaceAll("\n", "\r\n"), true), {
    introduction: intro,
    credentialsHeading: "Credentials",
    credentials: [
      { name: "One", meaning: "First meaning" },
      { name: "Two", meaning: "Second meaning" },
    ],
    questionsHeading: "Ask before hiring",
    questions: ["First question?", "Second question?"],
    trades: { heading: "Trades notes", items: ["One trade note."] },
    closing: "A closing note.",
  });
  assert.equal(parseGuideSection(regular, true), null);
  assert.equal(
    parseGuideSection(
      regular.replace("Two | Second meaning", "No meaning"),
      false,
    ),
    null,
  );
});

test("guide CMS permits incomplete drafts and requires every specialty for publication", () => {
  const kind = "homeowner-guide";
  const fields = {
    ...emptyContent(kind),
    title: "Guide title",
    introduction: "Guide introduction.",
    ...Object.fromEntries(
      guideCategories.map(([id]) => [
        id,
        id === "healthy-trades" ? trades : regular,
      ]),
    ),
  };
  const create = {
    kind,
    action: "create",
    key: kind,
    reason: "Editorial draft",
    fields,
  };
  assert.deepEqual(parseContentMutation(create), create);
  assert.equal(
    parseContentMutation({ ...create, key: "mold-inspection" }),
    null,
  );
  assert(parseContentFields(kind, emptyContent(kind)));
  assert.equal(
    parseContentFields(
      kind,
      { ...fields, "mold-inspection": "Draft fragment" },
      true,
    ),
    null,
  );
  assert.equal(
    projectPublishedContent({
      kind,
      key: kind,
      fields: { ...fields, privateNote: "Do not project" },
    }),
    null,
  );
  assert.deepEqual(
    projectPublishedContent({
      kind,
      key: kind,
      fields,
      privateNote: "Do not project",
    }),
    { kind, key: kind, fields },
  );
});
