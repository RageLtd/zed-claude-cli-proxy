// Agent Client Protocol (ACP) Types
// Based on @zed-industries/agentic-coding-protocol

export interface JsonRpcRequest {
	jsonrpc: "2.0";
	id?: string | number | null;
	method: string;
	params?: unknown;
}

export interface JsonRpcResponse {
	jsonrpc: "2.0";
	id: string | number | null;
	result?: unknown;
	error?: JsonRpcError;
}

export interface JsonRpcNotification {
	jsonrpc: "2.0";
	method: string;
	params?: unknown;
}

export interface JsonRpcError {
	code: number;
	message: string;
	data?: unknown;
}

// ACP Method Interfaces
export interface InitializeParams {
	clientInfo?: {
		name: string;
		version: string;
	};
	capabilities?: {
		workspace?: {
			workspaceFolders?: boolean;
		};
	};
}

export interface InitializeResult {
	capabilities: {
		textDocumentSync?: {
			openClose?: boolean;
			change?: number;
		};
	};
	serverInfo?: {
		name: string;
		version: string;
	};
}

export interface AuthenticateParams {
	// Authentication parameters if needed
}

export interface SendUserMessageParams {
	content: string;
	context?: {
		workingDirectory?: string;
		files?: Array<{
			path: string;
			content?: string;
		}>;
	};
}

export interface StreamAssistantMessageChunkParams {
	content: string;
	isComplete?: boolean;
	metadata?: {
		toolCalls?: Array<{
			id: string;
			type: "function";
			function: {
				name: string;
				arguments: string;
			};
		}>;
	};
}

// ACP Message Types
export type AcpMethod = 
	| "initialize"
	| "authenticate" 
	| "sendUserMessage"
	| "streamAssistantMessageChunk";

export type AcpParams<T extends AcpMethod> = 
	T extends "initialize" ? InitializeParams :
	T extends "authenticate" ? AuthenticateParams :
	T extends "sendUserMessage" ? SendUserMessageParams :
	T extends "streamAssistantMessageChunk" ? StreamAssistantMessageChunkParams :
	unknown;

// Session State
export interface AcpSession {
	id: string;
	initialized: boolean;
	authenticated: boolean;
	workingDirectory?: string;
}