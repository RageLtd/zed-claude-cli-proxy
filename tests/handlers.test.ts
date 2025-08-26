import { test, expect, spyOn } from "bun:test";
import { handleModels } from "../src/handlers/models.ts";
import { handleChatCompletions } from "../src/handlers/chat-completions.ts";
import * as ClaudeExecutor from "../src/claude/executor.ts";

test("handleModels returns LM Studio native format", async () => {
	const response = await handleModels();

	expect(response.status).toBe(200);

	const body = (await response.json()) as any;
	expect(body.object).toBe("list");
	expect(body.data).toBeDefined();
	expect(body.data.length).toBe(1);
	expect(body.data[0].id).toBe("claude-opus-plan-mode");
	expect(body.data[0].object).toBe("model");
	expect(body.data[0].type).toBe("llm");
	expect(body.data[0].publisher).toBe("anthropic");
	expect(body.data[0].arch).toBe("claude");
	expect(body.data[0].compatibility_type).toBe("gguf");
	expect(body.data[0].state).toBe("loaded");
});

test("handleChatCompletions processes chat messages", async () => {
	const mockExecute = spyOn(
		ClaudeExecutor,
		"execute",
	).mockResolvedValue({
		content: "Hello! How can I help you today?",
		error: undefined,
		stream: false,
	});

	const requestBody = {
		model: "claude-opus-plan-mode",
		messages: [{ role: "user", content: "Hello, world!" }],
	};

	const request = new Request("http://localhost:1234/api/v0/chat/completions", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(requestBody),
	});

	const response = await handleChatCompletions(request);

	expect(response.status).toBe(200);
	const body = (await response.json()) as any;
	expect(body.id).toMatch(/^lms-/);
	expect(body.object).toBe("chat.completion");
	expect(body.model).toBe("claude-opus-plan-mode");
	expect(body.choices[0].message.content).toBe(
		"Hello! How can I help you today?",
	);
	expect(body.model_info.id).toBe("claude");
	expect(body.runtime_info).toBeDefined();

	mockExecute.mockRestore();
});

test("handleChatCompletions processes completions", async () => {
	const mockExecute = spyOn(
		ClaudeExecutor,
		"execute",
	).mockResolvedValue({
		content: "sunny and warm",
		error: undefined,
		stream: false,
	});

	const requestBody = {
		model: "claude-opus-plan-mode",
		prompt: "Complete this sentence: The weather today is",
	};

	const request = new Request("http://localhost:1234/api/v0/completions", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(requestBody),
	});

	const response = await handleChatCompletions(request);

	expect(response.status).toBe(200);
	const body = (await response.json()) as any;
	expect(body.id).toMatch(/^lms-/);
	expect(body.object).toBe("chat.completion");
	expect(body.choices[0].message.content).toBe("sunny and warm");

	mockExecute.mockRestore();
});

test("handleChatCompletions handles streaming request", async () => {
	const mockExecute = spyOn(
		ClaudeExecutor,
		"execute",
	).mockResolvedValue({
		content: "Hello there friend",
		error: undefined,
		stream: true,
	});

	const requestBody = {
		model: "claude-opus-plan-mode",
		messages: [{ role: "user", content: "Say hello" }],
		stream: true,
	};

	const request = new Request("http://localhost:1234/api/v0/chat/completions", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(requestBody),
	});

	const response = await handleChatCompletions(request);

	expect(response.status).toBe(200);
	expect(response.headers.get("Content-Type")).toBe(
		"text/event-stream",
	);

	mockExecute.mockRestore();
});

test("handleChatCompletions handles executor error", async () => {
	const mockExecute = spyOn(
		ClaudeExecutor,
		"execute",
	).mockResolvedValue({
		content: undefined,
		error: "Claude CLI failed to execute",
		stream: false,
	});

	const requestBody = {
		model: "claude-opus-plan-mode",
		messages: [{ role: "user", content: "Hello" }],
	};

	const request = new Request("http://localhost:1234/api/v0/chat/completions", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(requestBody),
	});

	const response = await handleChatCompletions(request);

	expect(response.status).toBe(500);
	const body = (await response.json()) as any;
	expect(body.error.message).toBe("Claude CLI failed to execute");

	mockExecute.mockRestore();
});

test("handleChatCompletions handles malformed request", async () => {
	const request = new Request("http://localhost:1234/api/v0/chat/completions", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: "invalid json",
	});

	const response = await handleChatCompletions(request);
	expect(response.status).toBe(400);

	const body = (await response.json()) as any;
	expect(body.error).toBeDefined();
});
