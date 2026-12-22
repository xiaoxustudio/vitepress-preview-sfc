import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "vitepress";
import VueJsx from "@vitejs/plugin-vue-jsx";
import previewSfcCore from "@vitepress-preview-sfc/core";
import Shiki from "@shikijs/markdown-it";
import { transformerTwoslash } from "@shikijs/vitepress-twoslash";

const isDev = process.env.NODE_ENV !== "production";
const HIGHLIGHT_CACHE_VERSION = 1;
const highlightCacheFile = path.resolve(
	__dirname,
	"./cache/preview-highlight.json"
);
let lockfileSalt = "0";
try {
	const lockfile = fs.statSync(
		path.resolve(__dirname, "../../pnpm-lock.yaml")
	);
	lockfileSalt = `${lockfile.size}:${lockfile.mtimeMs}`;
} catch {
	// Lockfile is optional (e.g. when published as a tarball).
}
const previewAlias = {
	"@/": path.resolve(__dirname, "../components"),
	"@@/": path.resolve(__dirname, "./theme")
};

const shikiPromise = Shiki({
	themes: {
		light: "vitesse-light",
		dark: "vitesse-dark"
	},
	transformers: [
		transformerTwoslash({
			twoslashOptions: {
				compilerOptions: {
					types: [],
					jsx: 1,
					jsxImportSource: "vue",
					noImplicitAny: false
				}
			},
			filter(lang: string, code: string) {
				if (!["vue", "tsx"].includes(lang)) return false;
				if (lang === "vue") {
					const scripts = code.match(/<script\b[^>]*>/gi) ?? [];
					// twoslash-vue emits JSDoc type assertions for JS SFCs, but
					// TypeScript ignores them in the generated TSX, causing false errors.
					if (
						scripts.length > 0 &&
						!scripts.some((tag) =>
							/\blang\s*=\s*["']tsx?["']/i.test(tag)
						)
					) {
						return false;
					}
				}
				return true;
			}
		})
	],
	langs: ["vue", "tsx", "bash", "js", "ts", "json", "md"]
});

function expandBraces(input: string): string[] {
	const parts = input.split(/{([^}]+)}/);
	if (parts.length === 1) return [input];
	const choices = parts.map((part, index) =>
		index % 2 === 0 ? [part] : part.split(",").map((s) => s.trim())
	);
	return choices.reduce<string[]>(
		(acc, cur) => acc.flatMap((a) => cur.map((b) => a + b)),
		[""]
	);
}

function resolvePreviewSources(markdownFile: string, src: string): string[] {
	return expandBraces(src).map((item) => {
		for (const [prefix, dir] of Object.entries(previewAlias)) {
			if (item.startsWith(prefix)) {
				return path.resolve(dir, item.slice(prefix.length));
			}
		}
		return path.resolve(path.dirname(markdownFile), item);
	});
}

function collectPreviewSources(): string[] {
	const files = new Set<string>();
	const collectFromMarkdown = (markdownFile: string) => {
		const content = fs
			.readFileSync(markdownFile, "utf8")
			.replace(/^ {0,3}(```|~~~)[^\n]*\n[\s\S]*?^ {0,3}\1[ \t]*$/gm, "")
			.replace(/`[^`\n]*`/g, "");
		const addSrc = (src: string | undefined) => {
			if (!src) return;
			for (const file of resolvePreviewSources(markdownFile, src)) {
				if (fs.existsSync(file) && fs.statSync(file).isFile()) {
					files.add(file);
				}
			}
		};
		for (const match of content.matchAll(
			/<(?:ViewSfc|PreView)\b[^>]*?\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)')/g
		)) {
			addSrc(match[1] ?? match[2]);
		}
		for (const match of content.matchAll(
			/^:::[ \t]*(?:ViewSfc|PreView)\b[\s\S]*?^:::[ \t]*$/gm
		)) {
			const srcMatch = match[0].match(
				/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s]+))/
			);
			addSrc(srcMatch?.[1] ?? srcMatch?.[2] ?? srcMatch?.[3]);
		}
	};
	const visit = (dir: string) => {
		for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
			if (
				entry.name === ".vitepress" ||
				entry.name === "node_modules" ||
				entry.name === "dist"
			) {
				continue;
			}
			const full = path.join(dir, entry.name);
			if (entry.isDirectory()) {
				visit(full);
			} else if (entry.isFile() && entry.name.endsWith(".md")) {
				collectFromMarkdown(full);
			}
		}
	};
	visit(path.resolve(__dirname, ".."));
	return [...files];
}

function getHighlightCacheKey(code: string, lang: string, attrs: string) {
	return createHash("sha1")
		.update(String(HIGHLIGHT_CACHE_VERSION))
		.update("\0")
		.update(lockfileSalt)
		.update("\0")
		.update(lang)
		.update("\0")
		.update(attrs)
		.update("\0")
		.update(code)
		.digest("hex");
}

function loadHighlightCache(): Map<string, string> {
	const cache = new Map<string, string>();
	if (!isDev) return cache;
	try {
		const saved = JSON.parse(
			fs.readFileSync(highlightCacheFile, "utf8")
		) as Record<string, unknown>;
		for (const [key, value] of Object.entries(saved)) {
			if (typeof value === "string") cache.set(key, value);
		}
	} catch {
		// Cache is optional.
	}
	return cache;
}

function saveHighlightCache(cache: Map<string, string>) {
	try {
		fs.mkdirSync(path.dirname(highlightCacheFile), { recursive: true });
		fs.writeFileSync(
			highlightCacheFile,
			JSON.stringify(Object.fromEntries(cache))
		);
	} catch {
		// Cache is best-effort.
	}
}

// https://vitepress.dev/reference/site-config
export default defineConfig({
	title: "vitepress-preview-sfc",
	description: "vitepress-preview-sfc",
	base: "/vitepress-preview-sfc/",
	themeConfig: {
		// https://vitepress.dev/reference/default-theme-config
		nav: [
			{ text: "Home", link: "/" },
			{ text: "Guide", link: "/guide" }
		],

		sidebar: [
			{
				text: "Guide",
				items: [
					{ text: "Getting Started", link: "/guide" },
					{ text: "Examples", link: "/preview" },
					{ text: "API Reference", link: "/api" },
					{ text: "Customization", link: "/customization" }
				]
			},
			{
				text: "Config",
				link: "/config",
				items: [
					{ text: "alias", link: "/config/alias" },
					{ text: "resolveAlias", link: "/config/resolveAlias" },
					{
						text: "codeViewUseSlot",
						link: "/config/codeViewUseSlot"
					},
					{ text: "i18n / Locale", link: "/config/i18n" },
					{ text: "lazy", link: "/config/lazy" },
					{ text: "clientHighlight", link: "/config/clientHighlight" }
				]
			}
		],

		socialLinks: [
			{
				icon: "github",
				link: "https://github.com/xiaoxustudio/vitepress-preview-sfc"
			}
		],
		footer: {
			message: "Released under the MIT License.",
			copyright: "Copyright © 2025-present Xuran "
		}
	},
	vite: {
		/* @TODO Vite8 和 当前的 VitePress 类型不兼容 */
		plugins: [VueJsx()] as any,
		optimizeDeps: {
			include: ["@shikijs/vitepress-twoslash/client"]
		},
		server: {
			warmup: {
				clientFiles: [
					"./preview.md",
					"./zh/preview.md",
					"./.vitepress/theme/index.ts"
				]
			}
		},
		css: {
			preprocessorOptions: {
				scss: { api: "modern-compiler" }
			}
		}
	},
	markdown: {
		config: async (md) => {
			md.use(await shikiPromise);
			const baseHighlight = md.options.highlight;
			if (baseHighlight) {
				const cache = loadHighlightCache();
				const highlight = (
					code: string,
					lang: string,
					attrs: string
				) => {
					if (!isDev) return baseHighlight(code, lang, attrs);
					const key = getHighlightCacheKey(code, lang, attrs ?? "");
					const cached = cache.get(key);
					if (cached !== undefined) return cached;
					const result = baseHighlight(code, lang, attrs);
					cache.set(key, result);
					return result;
				};
				if (isDev) {
					// Pre-compute Twoslash/Shiki output for preview source files
					// during startup so the first page load stays snappy.
					let dirty = false;
					for (const file of collectPreviewSources()) {
						try {
							const code = fs.readFileSync(file, "utf8");
							const lang = file.slice(file.lastIndexOf(".") + 1);
							const key = getHighlightCacheKey(code, lang, "");
							if (cache.has(key)) continue;
							highlight(code, lang, "");
							dirty = true;
						} catch {
							// Warm-up is best-effort.
						}
					}
					if (dirty) saveHighlightCache(cache);
				}
				md.options.highlight = highlight;
			}
			md.use(previewSfcCore, {
				alias: "PreView",
				resolveAlias: {
					"@/": path.resolve(__dirname, "../components"),
					"@@/": path.resolve(__dirname, "./theme")
				},
				codeViewUseSlot: true // 使用插槽展示代码而不是html字符串
			});
		}
	},
	locales: {
		root: {
			label: "English",
			lang: "en"
		},
		zh: {
			label: "简体中文",
			lang: "zh",
			themeConfig: {
				nav: [
					{ text: "首页", link: "/zh/" },
					{ text: "指南", link: "/zh/guide" }
				],
				sidebar: [
					{
						text: "指南",
						items: [
							{ text: "快速开始", link: "/zh/guide" },
							{ text: "示例", link: "/zh/preview" },
							{ text: "API 参考", link: "/zh/api" },
							{ text: "自定义", link: "/zh/customization" }
						]
					},
					{
						text: "配置",
						link: "/zh/config",
						items: [
							{ text: "alias", link: "/zh/config/alias" },
							{
								text: "resolveAlias",
								link: "/zh/config/resolveAlias"
							},
							{
								text: "codeViewUseSlot",
								link: "/zh/config/codeViewUseSlot"
							},
							{
								text: "i18n / 国际化",
								link: "/zh/config/i18n"
							},
							{
								text: "lazy / 懒加载",
								link: "/zh/config/lazy"
							},
							{
								text: "clientHighlight",
								link: "/zh/config/clientHighlight"
							}
						]
					}
				]
			}
		}
	}
});
