import { JsonRpcMessageHandler } from "./message-handler.ts";
import { AcpMethodHandler } from "./method-handler.ts";
import type { JsonRpcRequest, JsonRpcNotification } from "../types/acp.ts";
import { logRequest, logResponse } from "../utils/logger.ts";

export class AcpServer {
	private messageHandler: JsonRpcMessageHandler;
	private methodHandler: AcpMethodHandler;

	constructor() {
		this.messageHandler = new JsonRpcMessageHandler();
		this.methodHandler = new AcpMethodHandler();
	}

	/**
	 * Start the ACP server listening on stdin/stdout
	 */
	start(): void {
		console.error("🚀 Claude ACP Server starting...");
		console.error("📡 Agent Client Protocol ready");
		console.error("💬 Communicating via JSON-RPC over stdio");

		// Set up stdin listener for incoming messages
		process.stdin.setEncoding('utf8');
		process.stdin.on('data', (chunk: string) => {
			this.handleIncomingData(chunk);
		});

		process.stdin.on('end', () => {
			console.error("📡 stdin closed, shutting down ACP server");
			process.exit(0);
		});

		// Handle process termination
		process.on('SIGTERM', () => {
			console.error("📡 SIGTERM received, shutting down ACP server");
			process.exit(0);
		});

		process.on('SIGINT', () => {
			console.error("📡 SIGINT received, shutting down ACP server");
			process.exit(0);
		});

		console.error("✅ Claude ACP Server is running");
	}

	/**
	 * Handle incoming data from stdin
	 */
	private handleIncomingData(chunk: string): void {
		try {
			const messages = this.messageHandler.processIncomingData(chunk);
			
			for (const message of messages) {
				this.handleMessage(message);
			}
		} catch (error) {
			console.error("Error processing incoming data:", error);
			this.messageHandler.sendError(
				null,
				-32603,
				"Internal error",
				`Failed to process message: ${error}`
			);
		}
	}

	/**
	 * Handle individual JSON-RPC message
	 */
	private async handleMessage(message: JsonRpcRequest | JsonRpcNotification): Promise<void> {
		const isRequest = 'id' in message;
		const messageId = isRequest ? (message as JsonRpcRequest).id : null;

		// Log incoming message
		logRequest("JSON-RPC", message.method, new Headers(), JSON.stringify(message));

		try {
			if (isRequest) {
				// Handle request (expects response)
				const request = message as JsonRpcRequest;
				const result = await this.methodHandler.handleMethod(
					request.method,
					request.params,
					this.messageHandler.getSession()
				);

				// Update session state if needed
				if (result.sessionUpdates) {
					this.messageHandler.updateSession(result.sessionUpdates);
				}

				// Send response
				this.messageHandler.sendResponse(request.id, result.result);
				
				// Log response
				logResponse(
					"JSON-RPC",
					message.method,
					200,
					new Headers(),
					JSON.stringify({ result: result.result })
				);
			} else {
				// Handle notification (no response expected)
				const notification = message as JsonRpcNotification;
				await this.methodHandler.handleNotification(
					notification.method,
					notification.params,
					this.messageHandler.getSession()
				);
			}
		} catch (error) {
			console.error(`Error handling ${message.method}:`, error);
			
			if (isRequest) {
				this.messageHandler.sendError(
					messageId,
					-32603,
					"Internal error",
					`Method ${message.method} failed: ${error}`
				);
			}

			// Log error response
			logResponse(
				"JSON-RPC",
				message.method,
				500,
				new Headers(),
				JSON.stringify({ error: { message: String(error) } })
			);
		}
	}

	/**
	 * Send notification to client
	 */
	sendNotification(method: string, params?: unknown): void {
		this.messageHandler.sendNotification(method, params);
	}

	/**
	 * Get current session
	 */
	getSession() {
		return this.messageHandler.getSession();
	}
}