export interface ClaudeExecutorOptions {
	prompt: string;
	outputFormat?: string;
	print?: boolean;
	verbose?: boolean;
	stream?: boolean;
}

export interface ClaudeResponse {
	content?: string;
	error?: string;
	stream?: boolean;
}

/**
 * Execute Claude CLI command and return response
 */
export async function execute(
	options: ClaudeExecutorOptions,
): Promise<ClaudeResponse> {
	const {
		prompt,
		outputFormat = "text",
		print = true,
		verbose = false,
	} = options;

	try {
		const args = ["claude"];

		if (print) args.push("--print");
		if (verbose) args.push("--verbose");
		if (outputFormat) {
			args.push("--output-format", outputFormat);
		}

		args.push(prompt);

		const proc = Bun.spawn(args, {
			stdout: "pipe",
			stderr: "pipe",
		});

		// Wait for the process to complete
		await proc.exited;

		if (proc.exitCode !== 0) {
			const errorText = await proc.stderr.text();
			return { error: `Claude CLI error: ${errorText}` };
		}

		const output = await proc.stdout.text();

		if (!output.trim()) {
			return { error: "No response from Claude CLI" };
		}

		// Parse JSON output if using json format, otherwise return content directly
		if (outputFormat === "json" || outputFormat === "stream-json") {
			try {
				const jsonData = JSON.parse(output);

				// Extract the final assistant message from the conversation
				const finalMessage = extractFinalAssistantMessage(jsonData);
				if (finalMessage) {
					return { content: finalMessage };
				} else {
					return { error: "No assistant message found in Claude CLI response" };
				}
			} catch (_e) {
				// If JSON parsing fails, return the raw output
				return { content: output.trim() };
			}
		} else {
			// For text output format, just return the content directly
			return { content: output.trim() };
		}
	} catch (error) {
		return { error: `Failed to execute Claude CLI: ${error}` };
	}
}

/**
 * Extract the final assistant message from Claude CLI JSON response
 */
function extractFinalAssistantMessage(jsonData: any): string | null {
	// Handle simple result object (non-verbose mode)
	if (jsonData?.result) {
		return jsonData.result;
	}

	// Handle verbose mode: array of conversation objects
	if (Array.isArray(jsonData)) {
		// Find the last object with type: "result"
		for (let i = jsonData.length - 1; i >= 0; i--) {
			const item = jsonData[i];
			if (item?.type === "result" && item?.result) {
				return item.result;
			}
		}

		// Fallback: look for the last assistant message
		for (let i = jsonData.length - 1; i >= 0; i--) {
			const item = jsonData[i];
			if (item?.type === "assistant" && item?.message?.content) {
				// Handle array of content blocks
				if (Array.isArray(item.message.content)) {
					// Find text content blocks and concatenate them
					return item.message.content
						.filter((block: any) => block.type === "text")
						.map((block: any) => block.text)
						.join(" ");
				} else if (typeof item.message.content === "string") {
					// Handle string content
					return item.message.content;
				}
			}
		}
	}

	// Handle other possible structures (legacy support)
	let messages: any[] = [];
	if (jsonData.messages && Array.isArray(jsonData.messages)) {
		messages = jsonData.messages;
	} else if (jsonData.conversation && Array.isArray(jsonData.conversation)) {
		messages = jsonData.conversation;
	}

	if (messages.length > 0) {
		// Find the last assistant message
		for (let i = messages.length - 1; i >= 0; i--) {
			const msg = messages[i];
			if (msg?.role === "assistant" && msg?.content) {
				if (Array.isArray(msg.content)) {
					return msg.content
						.filter((block: any) => block.type === "text")
						.map((block: any) => block.text)
						.join(" ");
				} else {
					return msg.content;
				}
			}
		}
	}

	return null;
}

/**
 * Execute Claude CLI command with streaming support (simplified version)
 * Gets the complete response and breaks it into chunks for streaming
 */
export async function* executeStreaming(
	prompt: string,
): AsyncGenerator<ClaudeResponse, void, unknown> {
	try {
		// Get the complete response first
		const response = await execute({ prompt, stream: false });

		if (response.error) {
			yield response;
			return;
		}

		// Break the response into words and yield them as chunks
		const content = response.content || "";
		const words = content.split(" ");

		for (let i = 0; i < words.length; i++) {
			// Add a small delay to simulate streaming
			await new Promise((resolve) => setTimeout(resolve, 50));

			yield { content: words[i] + (i < words.length - 1 ? " " : "") };
		}
	} catch (error) {
		yield { error: `Failed to execute streaming Claude CLI: ${error}` };
	}
}
