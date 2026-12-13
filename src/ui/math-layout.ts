/** Parse TeX with KaTeX and typeset the generated MathML into terminal cells.
 * No browser, subprocess, network access, font downloads or graphics protocol.
 * Original TeX remains in the transcript. Unsupported input falls back to it. */
import { createRequire } from "node:module";
import type { Element } from "@xmldom/xmldom";

const require = createRequire(import.meta.url);
const MAX_SOURCE = 4096;
const MAX_NODES = 1024;
const MAX_WIDTH = 384;
const MAX_HEIGHT = 80;
const MAX_AREA = 16000;
const CACHE_BYTES = 512 * 1024;
const CACHE_ENTRIES = 256;
type Mode = "inline" | "display";
type MathBox = { rows: string[]; width: number; baseline: number };
const cache = new Map<string, { value: string | undefined; bytes: number }>();
let cacheBytes = 0;

const width = (s: string) => Bun.stringWidth(s);
function pad(s: string, n: number, align: "left" | "center" | "right" = "left"): string {
	const extra = Math.max(0, n - width(s));
	const left = align === "right" ? extra : align === "center" ? Math.floor(extra / 2) : 0;
	return " ".repeat(left) + s + " ".repeat(extra - left);
}
function box(rows: string[], baseline = 0): MathBox {
	const w = Math.max(0, ...rows.map(width));
	if (rows.length > MAX_HEIGHT || w > MAX_WIDTH || w * rows.length > MAX_AREA)
		throw new Error("Math layout limit");
	return { rows: rows.map(s => pad(s, w)), width: w, baseline };
}
const leaf = (s: string) => box([s]);
function join(parts: MathBox[], gap = ""): MathBox {
	if (!parts.length) return leaf("");
	const top = Math.max(...parts.map(p => p.baseline));
	const bottom = Math.max(...parts.map(p => p.rows.length - p.baseline - 1));
	if (parts.reduce((sum, p) => sum + p.width, 0) + gap.length * (parts.length - 1) > MAX_WIDTH)
		throw new Error("Math width limit");
	return box(Array.from({ length: top + bottom + 1 }, (_, row) =>
		parts.map(p => p.rows[row - top + p.baseline] ?? " ".repeat(p.width)).join(gap)), top);
}
function stack(base: MathBox, above?: MathBox, below?: MathBox): MathBox {
	const w = Math.max(base.width, above?.width ?? 0, below?.width ?? 0);
	return box([...(above?.rows ?? []), ...base.rows, ...(below?.rows ?? [])]
		.map(row => pad(row, w, "center")), (above?.rows.length ?? 0) + base.baseline);
}
function fraction(a: MathBox, b: MathBox, bar: boolean): MathBox {
	const w = Math.max(a.width, b.width, 1) + 2;
	return box([...a.rows.map(s => pad(s, w, "center")), (bar ? "─" : " ").repeat(w),
		...b.rows.map(s => pad(s, w, "center"))], a.rows.length);
}
function script(base: MathBox, sup?: MathBox, sub?: MathBox): MathBox {
	const w = Math.max(sup?.width ?? 0, sub?.width ?? 0);
	const top = Math.max(base.baseline, sup?.rows.length ?? 0);
	const bottom = Math.max(base.rows.length - base.baseline - 1, sub?.rows.length ?? 0);
	const rows = Array.from({ length: top + bottom + 1 }, (_, y) => {
		const baseRow = base.rows[y - top + base.baseline] ?? " ".repeat(base.width);
		const scriptRow = y < top ? sup?.rows[y - top + (sup?.rows.length ?? 0)] :
			y > top ? sub?.rows[y - top - 1] : undefined;
		return baseRow + pad(scriptRow ?? "", w);
	});
	return box(rows, top);
}
const supers = new Map(Array.from("0123456789+-=()in").map((c, i) => [c, Array.from("⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁱⁿ")[i]!]));
const subs = new Map(Array.from("0123456789+-=()aeoxhklmnpstijruv").map((c, i) => [c, Array.from("₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₒₓₕₖₗₘₙₚₛₜᵢⱼᵣᵤᵥ")[i]!]));
function inlineScript(s: string, kind: "sup" | "sub"): string {
	const chars = Array.from(s.trim().replaceAll("−", "-"));
	const map = kind === "sup" ? supers : subs;
	// Do not discard grouping or flatten a nested script into a different exponent.
	if (chars.length && chars.every(c => map.has(c))) return chars.map(c => map.get(c)).join("");
	return (kind === "sup" ? "^(" : "_(") + s.trim() + ")";
}

const variantOffsets: Record<string, [number, number, number?]> = {
	"bold": [0x1d400, 0x1d41a, 0x1d7ce],
	"italic": [0x1d434, 0x1d44e],
	"bold-italic": [0x1d468, 0x1d482],
	"double-struck": [0x1d538, 0x1d552, 0x1d7d8],
	"script": [0x1d49c, 0x1d4b6],
	"bold-script": [0x1d4d0, 0x1d4ea],
	"fraktur": [0x1d504, 0x1d51e],
	"bold-fraktur": [0x1d56c, 0x1d586],
	"sans-serif": [0x1d5a0, 0x1d5ba, 0x1d7e2],
	"bold-sans-serif": [0x1d5d4, 0x1d5ee, 0x1d7ec],
	"sans-serif-italic": [0x1d608, 0x1d622],
	"sans-serif-bold-italic": [0x1d63c, 0x1d656],
	"monospace": [0x1d670, 0x1d68a, 0x1d7f6],
};
const variantExceptions: Record<string, Record<string, string>> = {
	"italic": {h:"ℎ"},
	"double-struck": {C:"ℂ", H:"ℍ", N:"ℕ", P:"ℙ", Q:"ℚ", R:"ℝ", Z:"ℤ"},
	"script": {B:"ℬ", E:"ℰ", F:"ℱ", H:"ℋ", I:"ℐ", L:"ℒ", M:"ℳ", R:"ℛ", e:"ℯ", g:"ℊ", o:"ℴ"},
	"fraktur": {C:"ℭ", H:"ℌ", I:"ℑ", R:"ℜ", Z:"ℨ"},
};
function variant(s: string, style: string | null): string {
	if (!style || style === "normal") return s;
	const offsets = variantOffsets[style];
	if (!offsets) throw new Error("Unsupported math variant");
	const greekUpper = "ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡϴΣΤΥΦΧΨΩ";
	const greekLower = "αβγδεζηθικλμνξοπρςστυφχψω";
	const greekOffsets: Record<string, number> = {"bold":0x1d6a8, "italic":0x1d6e2, "bold-italic":0x1d71c,
		"bold-sans-serif":0x1d756, "sans-serif-bold-italic":0x1d790};
	return Array.from(s, c => {
		const exception = variantExceptions[style]?.[c];
		if (exception) return exception;
		const n = c.codePointAt(0)!;
		if (n >= 65 && n <= 90) return String.fromCodePoint(offsets[0] + n - 65);
		if (n >= 97 && n <= 122) return String.fromCodePoint(offsets[1] + n - 97);
		if (n >= 48 && n <= 57 && offsets[2]) return String.fromCodePoint(offsets[2] + n - 48);
		const gu = greekUpper.indexOf(c), gl = greekLower.indexOf(c);
		const g = greekOffsets[style];
		if (g !== undefined && gu >= 0) return String.fromCodePoint(g + gu);
		if (g !== undefined && gl >= 0) return String.fromCodePoint(g + 26 + gl);
		if (gu >= 0 || gl >= 0) throw new Error("Unsupported Greek variant");
		return c;
	}).join("");
}
const operatorSpaces = /^[=+−±∓×÷⋅·<>≤≥≠≈≃≅≡∝∈∉∋⊂⊃⊆⊇∪∩∧∨→←↔⇒⇔↦∣]+$/u;
const fences: Record<string, [string,string,string]> = {
	"(":["⎛","⎜","⎝"], ")":["⎞","⎟","⎠"],
	"[":["⎡","⎢","⎣"], "]":["⎤","⎥","⎦"],
	"{":["⎧","⎨","⎩"], "}":["⎫","⎬","⎭"],
	"|":["│","│","│"], "∣":["│","│","│"], "‖":["‖","‖","‖"], "∥":["‖","‖","‖"],
	"⟨":["╱","│","╲"], "⟩":["╲","│","╱"],
};
function stretchFence(c: string, top: number, bottom: number): MathBox {
	const h = top + bottom + 1;
	const glyph = fences[c];
	if (!glyph || h === 1) return leaf(c);
	return box(Array.from({ length: h }, (_, i) => {
		if (i === 0) return glyph[0];
		if (i === h - 1) return glyph[2];
		if (c === "{" || c === "}") return i === top ? glyph[1] : "⎪";
		return glyph[1];
	}), top);
}
const elements = (el: Element) => Array.from(el.children).filter(c => c.tagName !== "annotation");
const literal = (el: Element) => (el.textContent ?? "")
	.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, "")
	.replace(/\u2061/g, " ").replace(/\u2062/g, "·").replace(/\u2063/g, ",")
	.replace(/[\u00a0\u2000-\u200a\u202f\u205f]/g, " ");

function layout(root: Element, mode: Mode): MathBox {
	let nodes = 0;
	const inline = mode === "inline";
	const render = (el: Element, depth = 0): MathBox => {
		if (++nodes > MAX_NODES || depth > 64) throw new Error("Math nesting limit");
		const kids = elements(el);
		const child = (i: number) => {
			if (!kids[i]) throw new Error("Missing math operand");
			return render(kids[i]!, depth + 1);
		};
		const all = () => kids.map(c => render(c, depth + 1));
		const asText = (b: MathBox) => b.rows[0]!.trim();
		if (["mi", "mn", "mo", "mtext", "ms"].includes(el.tagName)) {
			const raw = literal(el);
			const text = variant(raw, el.getAttribute("mathvariant"));
			// A refused trust-only command can be emitted as an error-colored mtext.
			if (text.includes("\\") && el.tagName === "mtext") throw new Error("Unrendered TeX");
			return leaf(el.tagName === "mo" && operatorSpaces.test(text) &&
				el.getAttribute("fence") !== "true" ? " " + text + " " : text);
		}
		switch (el.tagName) {
			case "span": case "math": case "semantics": case "mrow": case "mstyle": case "mtd": {
				const parts = all();
				if (!inline && parts.length) {
					const top = Math.max(...parts.map(p => p.baseline));
					const bottom = Math.max(...parts.map(p => p.rows.length - p.baseline - 1));
					for (const [i, k] of kids.entries()) {
						if (k.tagName === "mo" && k.getAttribute("fence") === "true")
							parts[i] = stretchFence(literal(k), top, bottom);
					}
				}
				return join(parts);
			}
			case "mspace": {
				const w = parseFloat(el.getAttribute("width") ?? "0");
				return leaf(" ".repeat(Number.isFinite(w) ? Math.min(8, Math.max(0, Math.ceil(w))) : 0));
			}
			case "mfrac": {
				const a = child(0), b = child(1);
				const bar = !/^0(?:\.0+)?(?:px|em|ex)?$/.test(el.getAttribute("linethickness") ?? "");
				return inline ? leaf(bar ? "(" + asText(a) + ")/(" + asText(b) + ")" :
					"binom(" + asText(a) + ", " + asText(b) + ")") : fraction(a, b, bar);
			}
			case "msub": case "msup": case "msubsup": {
				const base = child(0);
				const sub = el.tagName !== "msup" ? child(1) : undefined;
				const sup = el.tagName === "msup" ? child(1) : el.tagName === "msubsup" ? child(2) : undefined;
				const baseText = asText(base);
				const atom = kids[0]!;
				const grouped = ["mi", "mn", "mo"].includes(atom.tagName) ? baseText : "(" + baseText + ")";
				return inline ? leaf(grouped + (sub ? inlineScript(asText(sub), "sub") : "") +
					(sup ? inlineScript(asText(sup), "sup") : "")) : script(base, sup, sub);
			}
			case "munder": case "mover": case "munderover": {
				const base = child(0);
				const under = el.tagName !== "mover" ? child(1) : undefined;
				let over = el.tagName === "mover" ? child(1) : el.tagName === "munderover" ? child(2) : undefined;
				const accent = el.getAttribute("accent") === "true";
				if (accent && over) {
					const symbol = asText(over);
					const accents: Record<string,string> = {"^":"hat", "ˆ":"hat", "~":"tilde", "˜":"tilde", "⃗":"vec", "→":"vec", "‾":"overline", "¯":"overline", "˙":"dot", "¨":"ddot"};
					if (inline) return leaf((accents[symbol] ?? "accent[" + symbol + "]") + "(" + asText(base) + ")");
					if (symbol === "‾" || symbol === "¯") over = leaf("─".repeat(base.width));
					else if (symbol === "⃗") over = leaf("→");
				}
				// For non-accent over/under annotations, avoid implying exponentiation.
				if (inline) {
					const operator = asText(base);
					if (/^(∑|∏|∫|⋃|⋂|lim|max|min|sup|inf)$/.test(operator))
						return leaf(operator + (under ? inlineScript(asText(under), "sub") : "") +
							(over ? inlineScript(asText(over), "sup") : ""));
					return leaf((over ? "over(" + asText(over) + ", " : "") +
						(under ? "under(" + asText(under) + ", " : "") + operator +
						(under ? ")" : "") + (over ? ")" : ""));
				}
				return stack(base, over, under);
			}
			case "msqrt": case "mroot": {
				const body = el.tagName === "mroot" ? child(0) : join(all());
				const index = el.tagName === "mroot" ? child(1) : undefined;
				if (inline) return leaf((index ? inlineScript(asText(index), "sup") : "") + "√(" + asText(body) + ")");
				const rootBox = box([" " + "─".repeat(body.width), ...body.rows.map((row, i) =>
					(i === body.rows.length - 1 ? "√" : "│") + row)], body.baseline + 1);
				return index ? join([stack(leaf(""), index), rootBox]) : rootBox;
			}
			case "mtable": {
				const rows = kids.map(row => {
					if (row.tagName !== "mtr") throw new Error("Unsupported matrix row");
					return elements(row).map(cell => render(cell, depth + 1));
				});
				if (!rows.length) return leaf("");
				if (inline) return leaf(rows.map(row => "(" + row.map(asText).join(", ") + ")").join("; "));
				const n = Math.max(...rows.map(row => row.length));
				const widths = Array.from({length: n}, (_, i) => Math.max(...rows.map(row => row[i]?.width ?? 0)));
				const align = (el.getAttribute("columnalign") ?? "center").split(/\s+/);
				const padded = rows.map(row => join(widths.map((w, i) => {
					const p = row[i] ?? leaf("");
					const a = align[i] ?? align.at(-1);
					return box(p.rows.map(s => pad(s, w, a === "left" || a === "right" ? a : "center")), p.baseline);
				}), "  "));
				const lines = padded.flatMap(p => p.rows);
				return box(lines, Math.floor((lines.length - 1) / 2));
			}
			case "mphantom": {
				const body = join(all());
				return box(body.rows.map(() => " ".repeat(body.width)), body.baseline);
			}
			default: throw new Error("Unsupported MathML: " + el.tagName);
		}
	};
	return render(root);
}

/** Returns one line for inline math and a two-dimensional layout for display math. */
export function renderMathInTerminal(source: string, mode: Mode): string | undefined {
	if (!source.trim() || source.length > MAX_SOURCE || /[\x00-\x08\x0b-\x1f\x7f-\x9f]/.test(source.replace(/[\r\n\t]/g, ""))) return undefined;
	const key = mode + "\0" + source;
	const hit = cache.get(key);
	if (hit) {
		cache.delete(key);
		cache.set(key, hit);
		return hit.value;
	}
	let value: string | undefined;
	try {
		// Lazy loading keeps normal coding sessions off the math parser's startup path.
		const katex = require("katex") as typeof import("katex");
		const { DOMParser } = require("@xmldom/xmldom") as typeof import("@xmldom/xmldom");
		const xml = katex.renderToString(source, {
			output: "mathml", displayMode: mode === "display", throwOnError: true, strict: "error",
			trust: () => { throw new Error("Trust-only TeX command"); },
			maxExpand: 100, maxSize: 10, macros: {},
		});
		if (xml.length > 100_000) throw new Error("Math parse limit");
		const doc = new DOMParser({ onError: () => { throw new Error("Invalid MathML"); } })
			.parseFromString(xml, "application/xml");
		if (!doc.documentElement) throw new Error("Empty MathML");
		const rendered = layout(doc.documentElement, mode);
		value = rendered.rows.map(s => s.trimEnd()).join("\n");
		if (!value.trim()) value = undefined;
	} catch {
		value = undefined;
	}
	const bytes = Buffer.byteLength(key) + Buffer.byteLength(value ?? "") + 64;
	if (bytes <= CACHE_BYTES) {
		while (cache.size >= CACHE_ENTRIES || cacheBytes + bytes > CACHE_BYTES) {
			const oldest = cache.keys().next().value;
			if (oldest === undefined) break;
			cacheBytes -= cache.get(oldest)!.bytes;
			cache.delete(oldest);
		}
		cache.set(key, { value, bytes });
		cacheBytes += bytes;
	}
	return value;
}
