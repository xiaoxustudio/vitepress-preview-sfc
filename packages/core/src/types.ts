import type { DefineComponent } from "vue";

export interface IConfig {
	alias: string | string[];
	resolveAlias?: string | Record<string, string>;
	codeViewUseSlot?: boolean;
	clientHighlight?: boolean;
}

export interface SFCMeta {
	absoluteSrc: string;
	code: string;
	componentName: string;
	htmlCode: string;
	sfc?: DefineComponent;
	sfcSlot?: DefineComponent;
	src: string;
	suffixName: string;
}

export interface SFCPrototype {
	code: string;
	description: string;
	extension: string;
	file: string;
	markdownFile: string;
	markdownTitle: string;
	sfcs: SFCMeta[];
	src: string;
	title: string;
	CompName?: string;
	refName?: string;
}

export interface Options {
	highlight?: ((str: string, lang: string, attrs: string) => string) | null;
}

export interface Token {
	type: string;
	tag: string;
	attrs: [string, string][] | null;
	map: [number, number] | null;
	nesting: number;
	level: number;
	children: Token[] | null;
	content: string;
	markup: string;
	info: string;
	meta: any;
	block: boolean;
	hidden: boolean;
}

export interface Renderer {
	rules: Record<string, any>;
}

export interface StateBlock {
	src: string;
	bMarks: number[];
	eMarks: number[];
	tShift: number[];
	sCount: number[];
	blkIndent: number;
	line: number;
	tokens: Token[];
	getLines(
		begin: number,
		end: number,
		indent: number,
		keepLastLF: boolean
	): string;
}

/**
 * Minimal structural MarkdownIt surface used by the plugin.
 *
 * Keeping this structural instead of re-exporting markdown-it's full
 * MarkdownIt type keeps the plugin compatible with different bundled
 * markdown-it type versions (e.g. VitePress's own declarations).
 */
export interface MarkdownIt {
	renderer: Renderer;
	block: {
		ruler: {
			before: (...args: any[]) => any;
		};
	};
	options: Options;
	renderInline(src: string, env?: any): string;
}
