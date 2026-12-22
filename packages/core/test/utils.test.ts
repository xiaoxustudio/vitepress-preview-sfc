import { describe, it, expect } from "vitest";
import {
	checksArr,
	toName,
	composeComponentName,
	getComponentName,
	getComponentRefName,
	hasVueRefImport,
	escapeAttr,
	escapeBraces,
	escapeHtml,
	transformSrc
} from "../src/utils";
import type { IConfig, SFCMeta } from "../src/types";

describe("checksArr", () => {
	it("generates regex patterns for single alias", () => {
		const config: IConfig = { alias: ["ViewSfc"] };
		const regexs = checksArr(config);
		expect(regexs).toHaveLength(2);
		expect(regexs[0]).toBeInstanceOf(RegExp);
	});

	it("matches inline ViewSfc tags", () => {
		const config: IConfig = { alias: ["ViewSfc"] };
		const regexs = checksArr(config);
		const result = regexs[0].exec('<ViewSfc src="./test.vue"></ViewSfc>');
		expect(result).not.toBeNull();
		expect(result![1]).toBe("ViewSfc");
	});

	it("matches self-closing ViewSfc tags", () => {
		const config: IConfig = { alias: ["ViewSfc"] };
		const regexs = checksArr(config);
		const result = regexs[1].exec('<ViewSfc src="./test.vue"/>');
		expect(result).not.toBeNull();
		expect(result![1]).toBe("ViewSfc");
	});

	it("generates patterns for custom alias", () => {
		const config: IConfig = { alias: ["PreView"] };
		const regexs = checksArr(config);
		expect(regexs).toHaveLength(2);
		const result = regexs[0].exec('<PreView src="./test.vue"></PreView>');
		expect(result).not.toBeNull();
		expect(result![1]).toBe("PreView");
	});

	it("generates patterns for multiple aliases", () => {
		const config: IConfig = { alias: ["ViewSfc", "PreView"] };
		const regexs = checksArr(config);
		expect(regexs).toHaveLength(4);
	});

	it("treats regex special characters in alias literally", () => {
		const config: IConfig = { alias: ["View.Sfc"] };
		const regexs = checksArr(config);
		expect(regexs[0].test('<View.Sfc src="./a.vue"></View.Sfc>')).toBe(
			true
		);
		expect(regexs[0].test('<ViewXSfc src="./a.vue"></ViewXSfc>')).toBe(
			false
		);
	});

	it("caches regex patterns", () => {
		const config1: IConfig = { alias: ["ViewSfc"] };
		const config2: IConfig = { alias: ["ViewSfc"] };
		const regexs1 = checksArr(config1);
		const regexs2 = checksArr(config2);
		expect(regexs1).toHaveLength(2);
		expect(regexs2).toHaveLength(2);
	});
});

describe("toName", () => {
	it("converts kebab-case to camelCase", () => {
		expect(toName("my-component")).toBe("myComponent");
	});

	it("converts snake_case to camelCase", () => {
		expect(toName("my_component")).toBe("myComponent");
	});

	it("handles multiple separators", () => {
		expect(toName("my-super-component")).toBe("mySuperComponent");
	});

	it("handles already camelCase", () => {
		expect(toName("myComponent")).toBe("myComponent");
	});
});

describe("composeComponentName", () => {
	it("extracts name from simple path", () => {
		expect(composeComponentName("./test.vue")).toBe("testvue");
	});

	it("handles nested paths", () => {
		expect(composeComponentName("./components/my-button.vue")).toBe(
			"components-my-buttonvue"
		);
	});

	it("removes special characters", () => {
		expect(composeComponentName("./components/my'button.vue")).toBe(
			"components-mybuttonvue"
		);
	});

	it("handles relative paths with parent dir", () => {
		expect(composeComponentName("../src/test.vue")).toBe("src-testvue");
	});
});

describe("getComponentName", () => {
	it("generates component name with default suffix", () => {
		expect(getComponentName("./test.vue")).toBe("testvueSfc");
	});

	it("generates component name with custom suffix", () => {
		expect(getComponentName("./test.vue", "Preview")).toBe(
			"testvuePreview"
		);
	});

	it("handles kebab-case paths", () => {
		expect(getComponentName("./my-component.vue")).toBe(
			"myComponentvueSfc"
		);
	});
});

describe("getComponentRefName", () => {
	it("joins component names with underscore and adds Ref suffix", () => {
		const sfcs = [
			{ componentName: "testSfc" },
			{ componentName: "otherSfc" }
		];
		expect(getComponentRefName(sfcs as SFCMeta[])).toBe(
			"testSfc_otherSfcRef"
		);
	});

	it("handles single component", () => {
		const sfcs = [{ componentName: "testSfc" }];
		expect(getComponentRefName(sfcs as SFCMeta[])).toBe("testSfcRef");
	});
});

describe("hasVueRefImport", () => {
	it("detects ref import from vue", () => {
		expect(hasVueRefImport('import { ref } from "vue"')).toBe(true);
	});

	it("detects ref import without spaces around ref", () => {
		expect(hasVueRefImport("import {ref} from 'vue'")).toBe(true);
		expect(hasVueRefImport("import {ref,computed} from 'vue'")).toBe(true);
		expect(hasVueRefImport("import {computed,ref} from 'vue'")).toBe(true);
	});

	it("detects ref import with other imports", () => {
		expect(hasVueRefImport('import { ref, computed } from "vue"')).toBe(
			true
		);
	});

	it("detects ref import with single quotes", () => {
		expect(hasVueRefImport("import { ref } from 'vue'")).toBe(true);
	});

	it("returns false when ref is not imported", () => {
		expect(hasVueRefImport('import { computed } from "vue"')).toBe(false);
	});

	it("returns false for non-vue imports", () => {
		expect(hasVueRefImport('import { ref } from "other-lib"')).toBe(false);
	});
});

describe("escapeAttr", () => {
	it("escapes attribute special characters without corrupting entities", () => {
		expect(escapeAttr('a "b" <c> & d')).toBe(
			"a &quot;b&quot; &lt;c&gt; &amp; d"
		);
	});
});

describe("escapeBraces", () => {
	it("escapes braces so highlighted HTML is safe in Vue templates", () => {
		expect(escapeBraces("<span>{{ a }}</span>")).toBe(
			"<span>&#123;&#123; a }}</span>"
		);
	});
});

describe("escapeHtml", () => {
	it('escapes & < > "', () => {
		expect(escapeHtml('<div class="test">&</div>')).toBe(
			"&lt;div class=&quot;test&quot;&gt;&amp;&lt;/div&gt;"
		);
	});

	it("returns empty string unchanged", () => {
		expect(escapeHtml("")).toBe("");
	});

	it("returns plain text unchanged", () => {
		expect(escapeHtml("hello world")).toBe("hello world");
	});

	it("escapes curly braces for Vue template safety", () => {
		expect(escapeHtml("{{ message }}")).toBe(
			"&#123;&#123; message &#125;&#125;"
		);
	});
});

describe("transformSrc", () => {
	it("returns empty array for empty input", () => {
		expect(transformSrc("")).toEqual([]);
	});

	it("returns array with single string when no braces", () => {
		expect(transformSrc("./button.vue")).toEqual(["./button.vue"]);
	});

	it("expands single brace pattern", () => {
		const result = transformSrc("./src/{a,b}.vue");
		expect(result).toEqual(["./src/a.vue", "./src/b.vue"]);
	});

	it("expands multiple items in braces", () => {
		const result = transformSrc("./{one,two,three}.vue");
		expect(result).toEqual(["./one.vue", "./two.vue", "./three.vue"]);
	});
});
