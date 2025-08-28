import type {
	JsonRpcRequest,
	JsonRpcResponse,
	JsonRpcNotification,
	JsonRpcError,
	AcpSession,
} from "../types/acp.ts";
import { logError } from "../utils/logger.ts";

export class JsonRpcMessageHandler {
	private session: AcpSession;
	private messageBuffer: string = "";

	constructor() {
		this.session = {
			id: crypto.randomUUID(),
			initialized: false,
			authenticated: false,
		};
	}

	/**
	 * Process incoming newline-delimited JSON messages from stdin
	 */
	processIncomingData(data: string): (JsonRpcRequest | JsonRpcNotification)[] {
		this.messageBuffer += data;
		const messages: (JsonRpcRequest | JsonRpcNotification)[] = [];
		
		// Split on newlines and process complete messages
		const lines = this.messageBuffer.split('\n');
		this.messageBuffer = lines.pop() || ""; // Keep incomplete line in buffer
		
		for (const line of lines) {
			const trimmed = line.trim();
			if (!trimmed) continue;
			
			try {
				const parsed = JSON.parse(trimmed);
				if (this.isValidJsonRpcMessage(parsed)) {
					messages.push(parsed);
				} else {
					this.sendError(null, -32700, "Parse error", "Invalid JSON-RPC message");
				}
			} catch (error) {
				this.sendError(null, -32700, "Parse error", `JSON parse failed: ${error}`);
			}
		}
		
		return messages;
	}

	/**
	 * Send JSON-RPC response
	 */
	sendResponse(id: string | number | null, result: unknown): void {
		const response: JsonRpcResponse = {
			jsonrpc: "2.0",
			id,
			result,
		};
		
		this.writeMessage(response);
	}

	/**
	 * Send JSON-RPC error response
	 */
	sendError(
		id: string | number | null,
		code: number,
		message: string,
		data?: unknown,
	): void {
		const error: JsonRpcError = { code, message, data };
		const response: JsonRpcResponse = {
			jsonrpc: "2.0",
			id,
			error,
		};
		
		this.writeMessage(response);
		logError("JSON-RPC", "error", new Error(`${code}: ${message}`));
	}

	/**
	 * Send JSON-RPC notification
	 */
	sendNotification(method: string, params?: unknown): void {
		const notification: JsonRpcNotification = {
			jsonrpc: "2.0",
			method,
			params,
		};
		
		this.writeMessage(notification);
	}

	/**
	 * Write message to stdout as newline-delimited JSON
	 */
	private writeMessage(message: JsonRpcResponse | JsonRpcNotification): void {
		const json = JSON.stringify(message);
		process.stdout.write(json + '\n');
	}

	/**
	 * Validate JSON-RPC message format
	 */
	private isValidJsonRpcMessage(obj: any): obj is JsonRpcRequest | JsonRpcNotification {
		if (typeof obj !== "object" || obj === null) return false;
		if (obj.jsonrpc !== "2.0") return false;
		if (typeof obj.method !== "string") return false;
		
		// Check if it's a request (has id) or notification (no id)
		const hasId = "id" in obj;
		const idValid = !hasId || 
			typeof obj.id === "string" || 
			typeof obj.id === "number" || 
			obj.id === null;
			
		return idValid;
	}

	/**
	 * Get current session
	 */
	getSession(): AcpSession {
		return this.session;
	}

	/**
	 * Update session state
	 */
	updateSession(updates: Partial<AcpSession>): void {
		this.session = { ...this.session, ...updates };
	}
}