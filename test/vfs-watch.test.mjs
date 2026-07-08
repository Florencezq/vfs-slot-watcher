import assert from "node:assert/strict";
import test from "node:test";
import { formatCheckFailureMessage, formatFatalFailureMessage } from "../src/vfs-watch.mjs";

test("check failure notification includes the underlying error", () => {
  assert.equal(
    formatCheckFailureMessage(new Error("Missing request/session fields. The page may have expired.")),
    "Check failed: Missing request/session fields. The page may have expired. Will retry later.",
  );
});

test("check failure notification handles non-Error values", () => {
  assert.equal(formatCheckFailureMessage("slotBlock HTTP 403"), "Check failed: slotBlock HTTP 403. Will retry later.");
});

test("fatal failure notification handles non-Error values", () => {
  assert.equal(formatFatalFailureMessage("Timed out waiting for the appointment detail page"), "Timed out waiting for the appointment detail page");
});
