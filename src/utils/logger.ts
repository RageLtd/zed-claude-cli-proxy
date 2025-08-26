import { existsSync, mkdirSync } from "node:fs";

const LOG_DIR = "./logs";

// Create timestamped log file name (YYYY-MM-DD_HH-MM format)
function createLogFileName(): string {
	const now = new Date();
	const year = now.getFullYear();
	const month = String(now.getMonth() + 1).padStart(2, "0");
	const day = String(now.getDate()).padStart(2, "0");
	const hour = String(now.getHours()).padStart(2, "0");
	const minute = String(now.getMinutes()).padStart(2, "0");
	return `proxy_${year}-${month}-${day}_${hour}-${minute}.log`;
}

const LOG_FILE = `${LOG_DIR}/${createLogFileName()}`;

// Ensure log directory exists
if (!existsSync(LOG_DIR)) {
	mkdirSync(LOG_DIR, { recursive: true });
}

// Log server startup
const startupTimestamp = new Date().toISOString();
const startupEntry = {
	timestamp: startupTimestamp,
	type: "STARTUP",
	message: "Claude Proxy Server starting",
	log_file: LOG_FILE,
};

// Fire and forget startup logging
(async () => {
	try {
		await Bun.write(LOG_FILE, `${JSON.stringify(startupEntry)}\n`);
	} catch (error) {
		console.error('Failed to initialize log file:', error);
	}
})();

console.log(`📝 Logging to: ${LOG_FILE}`);

// Helper function to append to log file using Bun (fire and forget)
function appendToLog(content: string): void {
	// Use async but don't await - fire and forget
	(async () => {
		try {
			const file = Bun.file(LOG_FILE);
			const exists = await file.exists();
			if (exists) {
				const existingContent = await file.text();
				await Bun.write(LOG_FILE, existingContent + content);
			} else {
				await Bun.write(LOG_FILE, content);
			}
		} catch (error) {
			// Fallback to console if file operations fail
			console.error('Logging failed:', error);
		}
	})();
}

export function logRequest(
	method: string,
	path: string,
	headers: Headers,
	body?: string | null,
) {
	const timestamp = new Date().toISOString();
	const logEntry = {
		timestamp,
		type: "REQUEST",
		method,
		path,
		headers: Object.fromEntries(headers),
		body: body || null,
	};

	const logLine = `${JSON.stringify(logEntry)}\n`;
	console.log(`${timestamp} [REQUEST] ${method} ${path}`);
	appendToLog(logLine);
}

export function logResponse(
	method: string,
	path: string,
	status: number,
	headers: Headers,
	body?: string | null,
) {
	const timestamp = new Date().toISOString();
	const logEntry = {
		timestamp,
		type: "RESPONSE",
		method,
		path,
		status,
		headers: Object.fromEntries(headers),
		body: body || null,
	};

	const logLine = `${JSON.stringify(logEntry)}\n`;
	console.log(`${timestamp} [RESPONSE] ${method} ${path} - ${status}`);
	appendToLog(logLine);
}

export function logError(method: string, path: string, error: Error | string) {
	const timestamp = new Date().toISOString();
	const logEntry = {
		timestamp,
		type: "ERROR",
		method,
		path,
		error: error instanceof Error ? error.message : String(error),
		stack: error instanceof Error ? error.stack || null : null,
	};

	const logLine = `${JSON.stringify(logEntry)}\n`;
	console.error(`${timestamp} [ERROR] ${method} ${path} - ${error}`);
	appendToLog(logLine);
}

/**
 * Get the current log file path
 */
export function getLogFilePath(): string {
	return LOG_FILE;
}
