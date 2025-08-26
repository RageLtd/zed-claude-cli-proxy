import {
	type ClaudeExecutorOptions,
	execute as executeClaudeCLI,
} from "../claude/executor.ts";
import type {
	LMStudioChatCompletionRequest,
	LMStudioChatCompletionResponse,
	LMStudioCompletionRequest,
	LMStudioMessage,
	LMStudioTool,
	LMStudioToolCall,
} from "../types/lmstudio.ts";

export async function handleChatCompletions(
	request: Request,
): Promise<Response> {
	try {
		const url = new URL(request.url);
		const isCompletion =
			url.pathname.includes("/completions") && !url.pathname.includes("/chat");

		const body = (await request.json()) as LMStudioChatCompletionRequest | LMStudioCompletionRequest;
		let prompt: string;
		let stream = false;
		let tools: LMStudioTool[] | undefined;
		let _tool_choice: LMStudioChatCompletionRequest["tool_choice"];

		if (isCompletion) {
			const completionBody = body as LMStudioCompletionRequest;
			prompt = completionBody.prompt;
			stream = completionBody.stream || false;
		} else {
			const chatBody = body as LMStudioChatCompletionRequest;
			const { messages } = chatBody;
			stream = chatBody.stream || false;
			tools = chatBody.tools;
			_tool_choice = chatBody.tool_choice;
			prompt = formatMessagesForClaude(messages, tools);
		}

		// Build Claude CLI options
		const options: ClaudeExecutorOptions = {
			prompt,
			outputFormat: stream ? "stream-json" : "json",
			print: true,
			verbose: true,
		};

		const response = await executeClaudeCLI(options);

		if (response.error) {
			return Response.json(
				{
					error: {
						message: response.error,
						type: "api_error",
						code: "execution_failed",
					},
				},
				{ status: 500 },
			);
		}

		if (stream) {
			return new Response(
				new ReadableStream({
					async start(controller) {
						try {
							const encoder = new TextEncoder();
							const content = response.content || "";

							// Split into characters for more granular streaming
							const chars = content.split("");
							let buffer = "";

							for (let i = 0; i < chars.length; i++) {
								buffer += chars[i];

								// Send chunk every few characters or at word boundaries
								if (
									buffer.length >= 5 ||
									chars[i] === " " ||
									i === chars.length - 1
								) {
									const chunk = {
										id: `lms-${Date.now()}-${i}`,
										object: isCompletion
											? "text_completion.chunk"
											: "chat.completion.chunk",
										created: Math.floor(Date.now() / 1000),
										model: (body as any).model || "claude-opus-plan-mode",
										choices: [
											{
												index: 0,
												...(isCompletion
													? { text: buffer }
													: { delta: { content: buffer } }),
												finish_reason: null,
											},
										],
									};

									controller.enqueue(
										encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`),
									);
									buffer = "";

									// Small delay to simulate streaming
									if (i < chars.length - 1) {
										await new Promise((resolve) => setTimeout(resolve, 20));
									}
								}
							}

							// Send final chunk
							const finalChunk = {
								id: `lms-${Date.now()}-final`,
								object: isCompletion
									? "text_completion.chunk"
									: "chat.completion.chunk",
								created: Math.floor(Date.now() / 1000),
								model: (body as any).model || "claude-opus-plan-mode",
								choices: [
									{
										index: 0,
										...(isCompletion ? { text: "" } : { delta: {} }),
										finish_reason: "stop",
									},
								],
							};

							controller.enqueue(
								encoder.encode(`data: ${JSON.stringify(finalChunk)}\n\n`),
							);
							controller.enqueue(encoder.encode(`data: [DONE]\n\n`));
							controller.close();
						} catch (error) {
							console.error("Streaming error:", error);
							controller.error(error);
						}
					},
				}),
				{
					headers: {
						"Content-Type": "text/event-stream",
						"Cache-Control": "no-cache",
						Connection: "keep-alive",
						"Access-Control-Allow-Origin": "*",
						"Access-Control-Allow-Headers": "Content-Type",
					},
				},
			);
		}

		// Parse tool calls from Claude's response if present
		const { content, toolCalls } = parseToolCalls(response.content || "");

		// Non-streaming response
		const completion: LMStudioChatCompletionResponse = {
			id: `lms-${Date.now()}`,
			object: "chat.completion",
			created: Math.floor(Date.now() / 1000),
			model: (body as any).model || "claude-opus-plan-mode",
			choices: [
				{
					index: 0,
					message: {
						role: "assistant",
						content: content,
						...(toolCalls.length > 0 && { tool_calls: toolCalls }),
					},
					finish_reason: toolCalls.length > 0 ? "tool_calls" : "stop",
				},
			],
			usage: {
				prompt_tokens: 0,
				completion_tokens: 0,
				total_tokens: 0,
			},
			model_info: {
				id: "claude",
				type: "LLM",
				publisher: "Anthropic",
				architecture: "Claude",
				quantization: "N/A",
				max_context_length: 200000,
			},
			runtime_info: {
				tokens_per_second: 0,
				time_to_first_token: 0,
			},
		};

		return Response.json(completion);
	} catch (error) {
		console.error("Chat completions error:", error);
		return Response.json(
			{
				error: {
					message: `Request processing failed: ${error}`,
					type: "api_error",
					code: "request_failed",
				},
			},
			{ status: 400 },
		);
	}
}

function formatMessagesForClaude(
	messages: LMStudioMessage[],
	tools?: LMStudioTool[],
): string {
	let prompt = "";

	for (const message of messages) {
		switch (message.role) {
			case "system":
				prompt += `System: ${message.content}\n\n`;
				break;
			case "user":
				prompt += `Human: ${message.content}\n\n`;
				break;
			case "assistant":
				prompt += `Assistant: ${message.content}\n\n`;
				break;
			case "tool":
				// LM Studio native API doesn't have tool role
				prompt += `${message.content}\n\n`;
				break;
		}
	}

	// Add tool definitions if provided
	if (tools && tools.length > 0) {
		prompt += "\n\nAvailable tools:\n";
		for (const tool of tools) {
			if (tool.type === "function") {
				prompt += `- ${tool.function.name}: ${tool.function.description}\n`;
				if (tool.function.parameters) {
					prompt += `  Parameters: ${JSON.stringify(tool.function.parameters, null, 2)}\n`;
				}
			}
		}
		prompt +=
			'\nYou can call tools by using [TOOL_REQUEST]{"name": "function_name", "arguments": {"param": "value"}}[END_TOOL_REQUEST] format.\n\n';
	}

	// Ensure we end with Human: if the last message wasn't from the user
	const lastMessage = messages[messages.length - 1];
	if (lastMessage?.role !== "user") {
		prompt += "Human: ";
	}

	return prompt.trim();
}

function parseToolCalls(content: string): {
	content: string;
	toolCalls: LMStudioToolCall[];
} {
	const toolCalls: LMStudioToolCall[] = [];
	let cleanContent = content;

	// Look for [TOOL_REQUEST]....[END_TOOL_REQUEST] patterns
	const toolRegex = /\[TOOL_REQUEST\](.*?)\[END_TOOL_REQUEST\]/gs;
	let match: RegExpExecArray | null;

	match = toolRegex.exec(content);
	while (match !== null) {
		try {
			const matchText = match[1];
			if (!matchText) continue;
			const toolCallData = JSON.parse(matchText.trim());
			toolCalls.push({
				id: `call_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
				type: "function",
				function: {
					name: toolCallData.name,
					arguments: JSON.stringify(toolCallData.arguments || {}),
				},
			});

			// Remove the tool call from the content
			cleanContent = cleanContent.replace(match[0], "").trim();
		} catch (error) {
			console.error("Failed to parse tool call:", error);
		}

		match = toolRegex.exec(content);
	}

	return { content: cleanContent, toolCalls };
}
