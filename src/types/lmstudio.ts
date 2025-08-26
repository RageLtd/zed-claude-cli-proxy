// LM Studio native API types based on documentation

export interface LMStudioMessage {
	role: "system" | "user" | "assistant" | "tool";
	content: string;
	tool_calls?: LMStudioToolCall[];
	tool_call_id?: string;
}

export interface LMStudioToolCall {
	id: string;
	type: "function";
	function: {
		name: string;
		arguments: string;
	};
}

export interface LMStudioChatCompletionRequest {
	model: string;
	messages: LMStudioMessage[];
	temperature?: number;
	max_tokens?: number;
	stream?: boolean;
	stop?: string | string[];
	top_p?: number;
	frequency_penalty?: number;
	presence_penalty?: number;
	tools?: LMStudioTool[];
	tool_choice?:
		| "auto"
		| "none"
		| "required"
		| { type: "function"; function: { name: string } };
}

export interface LMStudioTool {
	type: "function";
	function: {
		name: string;
		description: string;
		parameters?: Record<string, unknown>;
	};
}

export interface LMStudioCompletionRequest {
	model: string;
	prompt: string;
	temperature?: number;
	max_tokens?: number;
	stream?: boolean;
	stop?: string | string[];
	top_p?: number;
	frequency_penalty?: number;
	presence_penalty?: number;
}

export interface LMStudioModel {
	id: string;
	object: string;
	type: string;
	publisher: string;
	arch: string;
	compatibility_type: string;
	quantization: string;
	state: string;
	max_context_length: number;
	capabilities?: string[];
}

export interface LMStudioModelsResponse {
	object: string;
	data: LMStudioModel[];
}

export interface LMStudioChatCompletionResponse {
	id: string;
	object: "chat.completion";
	created: number;
	model: string;
	choices: LMStudioChoice[];
	usage: LMStudioUsage;
	model_info: LMStudioModelInfo;
	runtime_info: LMStudioRuntimeInfo;
}

export interface LMStudioChoice {
	index: number;
	message: LMStudioMessage;
	finish_reason: string;
	delta?: {
		content?: string;
		tool_calls?: LMStudioToolCall[];
	};
	text?: string;
}

export interface LMStudioUsage {
	prompt_tokens: number;
	completion_tokens: number;
	total_tokens: number;
}

export interface LMStudioModelInfo {
	id: string;
	type: string;
	publisher: string;
	architecture: string;
	quantization: string;
	max_context_length: number;
}

export interface LMStudioRuntimeInfo {
	tokens_per_second: number;
	time_to_first_token: number;
}
