import * as path from "node:path";

function bundledPiExtensionsRoot(
	appRoot: string | undefined,
	importMetaDir: string,
): string {
	const sourceRoot = appRoot ? path.join(appRoot, "src") : importMetaDir;
	return path.join(sourceRoot, "pi-extensions");
}

export function resolveBundledPiExtensionPath(appRoot: string | undefined, importMetaDir: string): string {
	return path.join(bundledPiExtensionsRoot(appRoot, importMetaDir), "compaction-observer.mjs");
}

export function resolveBundledMcpObserverPath(appRoot: string | undefined, importMetaDir: string): string {
	return path.join(bundledPiExtensionsRoot(appRoot, importMetaDir), "mcp-observer.mjs");
}

export function resolveBundledBackgroundObserverPath(appRoot: string | undefined, importMetaDir: string): string {
	return path.join(bundledPiExtensionsRoot(appRoot, importMetaDir), "bg-observer.mjs");
}

export function resolveBundledBackgroundInputPromotionPath(appRoot: string | undefined, importMetaDir: string): string {
	return path.join(bundledPiExtensionsRoot(appRoot, importMetaDir), "bg-input-promotion.mjs");
}

export function resolveBundledGoQuotaPath(appRoot: string | undefined, importMetaDir: string): string {
	return path.join(bundledPiExtensionsRoot(appRoot, importMetaDir), "opencode-go-quota.mjs");
}
