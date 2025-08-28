import type {
	InitializeParams,
	InitializeResult,
	AuthenticateParams,
	SendUserMessageParams,
	StreamAssistantMessageChunkParams,
	AcpSession,
} from "../types/acp.ts";
import { execute as executeClaudeCLI, type ClaudeExecutorOptions } from "../claude/executor.ts";

export interface MethodResult {
	result: unknown;
	sessionUpdates?: Partial<AcpSession>;
}

export class AcpMethodHandler {
	/**
	 * Handle JSON-RPC method calls
	 */
	async handleMethod(
		method: string,
		params: unknown,
		session: AcpSession,
	): Promise<MethodResult> {
		switch (method) {
			case "initialize":
				return this.handleInitialize(params as InitializeParams, session);
			
			case "authenticate":
				return this.handleAuthenticate(params as AuthenticateParams, session);
			
			case "sendUserMessage":
				return await this.handleSendUserMessage(params as SendUserMessageParams, session);
			
			default:
				throw new Error(`Unknown method: ${method}`);
		}
	}

	/**
	 * Handle JSON-RPC notifications (no response expected)
	 */
	async handleNotification(
		method: string,
		params: unknown,
		session: AcpSession,
	): Promise<void> {
		switch (method) {
			case "streamAssistantMessageChunk":
				await this.handleStreamAssistantMessageChunk(params as StreamAssistantMessageChunkParams, session);
				break;
			
			default:
				console.error(`Unknown notification method: ${method}`);
		}
	}

	/**
	 * Handle initialize method
	 */
	private handleInitialize(params: InitializeParams, session: AcpSession): MethodResult {
		const result: InitializeResult = {
			capabilities: {
				textDocumentSync: {
					openClose: true,
					change: 1, // Full document sync
				},
			},
			serverInfo: {
				name: "claude-acp-server",
				version: "1.0.0",
			},
		};

		const sessionUpdates: Partial<AcpSession> = {
			initialized: true,
			workingDirectory: process.cwd(),
		};

		console.error(`🔧 Initialized ACP session ${session.id}`);
		console.error(`📂 Working directory: ${process.cwd()}`);

		return { result, sessionUpdates };
	}

	/**
	 * Handle authenticate method
	 */
	private handleAuthenticate(params: AuthenticateParams, session: AcpSession): MethodResult {
		// For Claude CLI, authentication is typically handled externally
		// We'll mark as authenticated assuming Claude CLI is properly configured
		
		const sessionUpdates: Partial<AcpSession> = {
			authenticated: true,
		};

		console.error(`🔐 Authentication completed for session ${session.id}`);

		return { 
			result: { 
				status: "authenticated",
				message: "Claude CLI authentication assumed valid" 
			}, 
			sessionUpdates 
		};
	}

	/**
	 * Handle sendUserMessage method - the main method for processing user input
	 */
	private async handleSendUserMessage(params: SendUserMessageParams, session: AcpSession): Promise<MethodResult> {
		if (!session.initialized) {
			throw new Error("Session not initialized. Call initialize first.");
		}

		console.error(`💬 Processing user message: ${params.content.substring(0, 50)}...`);

		// Build Claude CLI options
		const options: ClaudeExecutorOptions = {
			prompt: params.content,
			outputFormat: "json",
			print: true,
			verbose: true,
		};

		try {
			const response = await executeClaudeCLI(options);

			if (response.error) {
				throw new Error(response.error);
			}

			// For ACP, we return the response content directly
			// The client will handle streaming if needed
			const result = {
				content: response.content || "",
				metadata: {
					model: "claude-opus-plan-mode",
					timestamp: new Date().toISOString(),
					workingDirectory: session.workingDirectory,
				},
			};

			console.error(`✅ Response generated: ${response.content?.substring(0, 50)}...`);

			return { result };
		} catch (error) {
			console.error(`❌ Error processing user message: ${error}`);
			throw error;
		}
	}

	/**
	 * Handle streamAssistantMessageChunk notification
	 * This is typically sent FROM the agent TO the client, but we handle it for completeness
	 */
	private async handleStreamAssistantMessageChunk(
		params: StreamAssistantMessageChunkParams,
		session: AcpSession,
	): Promise<void> {
		console.error(`📡 Received assistant message chunk: ${params.content.substring(0, 50)}...`);
		
		// In a real implementation, this might update UI or handle streaming state
		// For now, we just log it
		if (params.isComplete) {
			console.error("📝 Assistant message streaming completed");
		}
	}

	/**
	 * Send a streaming chunk to the client (notification)
	 */
	sendStreamChunk(content: string, isComplete: boolean = false): void {
		const params: StreamAssistantMessageChunkParams = {
			content,
			isComplete,
			metadata: {
				timestamp: new Date().toISOString(),
			},
		};

		// This would be called by the server to send notifications
		// We'll implement this when we add streaming support
		console.error(`📤 Sending stream chunk: ${content.substring(0, 50)}...`);
	}
}