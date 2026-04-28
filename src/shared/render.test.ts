import { test, expect } from "bun:test";
import { renderFragment } from "./render";

test("renderFragment renders template with data", () => {
  const result = renderFragment("Hello {{name}}!", { name: "World" });
  expect(result).toBe("Hello World!");
});

test("renderFragment resolves extra partials", () => {
  const result = renderFragment(
    "{{> greeting}} {{name}}!",
    { name: "World" },
    { greeting: "Hello" },
  );
  expect(result).toBe("Hello World!");
});

test("renderFragment escapes HTML in data by default", () => {
  const result = renderFragment("{{value}}", { value: "<b>bold</b>" });
  expect(result).toBe("&lt;b&gt;bold&lt;&#x2F;b&gt;");
});

test("renderFragment renders unescaped HTML with triple mustache", () => {
  const result = renderFragment("{{{value}}}", { value: "<b>bold</b>" });
  expect(result).toBe("<b>bold</b>");
});
