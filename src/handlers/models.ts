import type { LMStudioModelsResponse } from "../types/lmstudio.ts";

// LM Studio native API models endpoint
export async function handleModels(): Promise<Response> {
	const models: LMStudioModelsResponse = {
		object: "list",
		data: [
			{
				id: "claude-opus-plan-mode",
				object: "model",
				type: "llm",
				publisher: "anthropic",
				arch: "claude",
				compatibility_type: "gguf",
				quantization: "fp16",
				state: "loaded",
				max_context_length: 200000,
				capabilities: ["tool_use", "structured_output", "plan_mode"],
			},
		],
	};

	return Response.json(models, {
		headers: {
			"Access-Control-Allow-Origin": "*",
			"Access-Control-Allow-Methods": "GET, POST, OPTIONS",
			"Access-Control-Allow-Headers": "Content-Type, Authorization",
			"Content-Type": "application/json",
		},
	});
}
