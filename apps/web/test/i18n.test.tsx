// @vitest-environment jsdom
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import ts from "typescript";
import { VIEWS } from "@cflow/contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { App } from "../src/App.js";
import en from "../src/i18n/locales/en.json";
import he from "../src/i18n/locales/he.json";

const SRC = join(import.meta.dirname, "../src");
const USER_VISIBLE_ATTRIBUTES = new Set(["title", "placeholder", "aria-label", "alt", "label"]);

function* sourceFiles(dir: string, extensions: readonly string[] = [".tsx"]): Generator<string> {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* sourceFiles(path, extensions);
    else if (extensions.some((ext) => path.endsWith(ext))) yield path;
  }
}

// A catalog flattened to its dotted key paths; objects are kept too, so a dynamic key's prefix can be checked.
function catalogPaths(catalog: object, prefix = ""): Map<string, "leaf" | "object"> {
  const paths = new Map<string, "leaf" | "object">();
  for (const [key, value] of Object.entries(catalog)) {
    const path = `${prefix}${key}`;
    if (typeof value === "object" && value !== null) {
      paths.set(path, "object");
      for (const [inner, kind] of catalogPaths(value as object, `${path}.`)) paths.set(inner, kind);
    } else paths.set(path, "leaf");
  }
  return paths;
}

// The keys the front end asks for: literal t("a.b") calls, the prefixes of t(`a.b.${x}`) calls, and the registry.
function usedKeys(): { leaves: Set<string>; prefixes: Set<string> } {
  const leaves = new Set<string>();
  const prefixes = new Set<string>();
  for (const file of sourceFiles(SRC, [".ts", ".tsx"])) {
    const text = readFileSync(file, "utf8");
    for (const m of text.matchAll(/\bt\(\s*"([a-zA-Z][\w]*(?:\.[\w]+)+)"/g)) leaves.add(m[1] ?? "");
    for (const m of text.matchAll(/\bt\(\s*`([a-zA-Z][\w]*(?:\.[\w]+)*)\.\$\{/g))
      prefixes.add(m[1] ?? "");
  }
  for (const view of VIEWS) {
    leaves.add(view.labelKey);
    for (const col of view.columns) {
      leaves.add(col.labelKey);
      if (col.valueLabelKey !== undefined) prefixes.add(col.valueLabelKey);
    }
  }
  return { leaves, prefixes };
}

// Step 1: literal user-visible strings in JSX (text children and text attributes) outside the catalog.
function literalStrings(file: string): string[] {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node) && node.text.trim() !== "") found.push(node.text.trim());
    if (ts.isJsxAttribute(node) && USER_VISIBLE_ATTRIBUTES.has(node.name.getText(source))) {
      const init = node.initializer;
      if (init !== undefined && ts.isStringLiteral(init) && /\p{L}/u.test(init.text))
        found.push(init.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  // Browser APIs that Mantine expects and jsdom lacks.
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    onchange: null,
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver = ResizeObserverStub;
});

const roots: Root[] = [];

// Mantine's AppShell starts a timer on mount (its transition duration, 200 ms by default) and
// never clears it. Unmount every screen and let those timers fire while jsdom still exists;
// otherwise a timer can fire after the environment is torn down ("window is not defined").
afterAll(async () => {
  await act(async () => {
    for (const root of roots) root.unmount();
  });
  await new Promise((resolve) => setTimeout(resolve, 300));
});

async function visibleTexts(path: string, signedIn: boolean): Promise<string[]> {
  window.history.pushState({}, "", `${path}?lng=qps`);
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  roots.push(root);
  await act(async () => {
    root.render(<App signedIn={signedIn} />);
  });
  const texts: string[] = [];
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const text = node.textContent?.trim() ?? "";
    const tag = node.parentElement?.tagName;
    if (text !== "" && tag !== "STYLE" && tag !== "SCRIPT") texts.push(text);
  }
  container.querySelectorAll("[aria-label], [title], [placeholder]").forEach((element) => {
    for (const name of ["aria-label", "title", "placeholder"]) {
      const value = element.getAttribute(name);
      if (value !== null && value.trim() !== "") texts.push(value);
    }
  });
  return texts;
}

describe("translatable text", () => {
  it("TC-SET-001 FR-SET-01#1 NFR-I18N-01 all user-visible text comes from the catalog", async () => {
    // (1) static scan: no literal user-visible string in the front-end source.
    const literals = [...sourceFiles(SRC)].flatMap((file) =>
      literalStrings(file).map((text) => `${file}: ${text}`),
    );
    expect(literals).toEqual([]);

    // (2) pseudo-locale: every visible word on every screen is marked.
    for (const [path, signedIn] of [
      ["/login", false],
      ["/", true],
      ["/settings", true],
    ] as const) {
      const texts = await visibleTexts(path, signedIn);
      expect(texts.length).toBeGreaterThan(0);
      for (const text of texts) {
        expect(text, `${path}: "${text}"`).toMatch(/^\[!!.+!!\]$/s);
      }
      document.body.innerHTML = "";
    }
  });

  it("TC-SET-001 FR-SET-01#1 every key the front end asks for exists in both catalogs", () => {
    const { leaves, prefixes } = usedKeys();
    expect(leaves.size).toBeGreaterThan(50);
    for (const [name, catalog] of [
      ["he", he],
      ["en", en],
    ] as const) {
      const paths = catalogPaths(catalog);
      expect(
        [...leaves].filter((key) => paths.get(key) !== "leaf"),
        name,
      ).toEqual([]);
      expect(
        [...prefixes].filter((key) => paths.get(key) !== "object"),
        name,
      ).toEqual([]);
    }
    expect([...catalogPaths(en).keys()].sort()).toEqual([...catalogPaths(he).keys()].sort());
  });
});
