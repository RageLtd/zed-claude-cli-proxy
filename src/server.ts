import { handleChatCompletions } from "./handlers/chat-completions.ts";
import { handleModels } from "./handlers/models.ts";
import { getLogFilePath, logError, logRequest, logResponse } from "./utils/logger.ts";

const PORT = 1234; // LM Studio's default port

console.log(`🚀 Claude Proxy Server starting on port ${PORT}`);
console.log(`📡 LM Studio native API endpoints:`);
console.log(`   GET  http://localhost:${PORT}/api/v0/models`);
console.log(`   POST http://localhost:${PORT}/api/v0/chat/completions`);
console.log(`   POST http://localhost:${PORT}/api/v0/completions`);
console.log(`   POST http://localhost:${PORT}/api/v0/embeddings`);

Bun.serve({
	port: PORT,
	async fetch(request) {
		const url = new URL(request.url);
		const path = url.pathname;
		const method = request.method;

		// Log incoming request with full details
		const body =
			method === "POST"
				? await request
						.clone()
						.text()
						.catch(() => null)
				: null;
		logRequest(method, path, request.headers, body);

		try {
			let response: Response;

			// Handle CORS preflight requests
			if (method === "OPTIONS") {
				response = new Response(null, {
					status: 204,
					headers: {
						"Access-Control-Allow-Origin": "*",
						"Access-Control-Allow-Methods": "GET, POST, OPTIONS",
						"Access-Control-Allow-Headers": "Content-Type, Authorization",
						"Access-Control-Max-Age": "86400",
					},
				});
			}
			// LM Studio native API routes (api/v0 only)
			else if (path === "/api/v0/chat/completions" && method === "POST") {
				response = await handleChatCompletions(request);
			} else if (path === "/api/v0/completions" && method === "POST") {
				response = await handleChatCompletions(request); // Same handler, different format
			} else if (path === "/api/v0/models" && method === "GET") {
				response = await handleModels();
			} else if (path === "/api/v0/embeddings" && method === "POST") {
				response = Response.json(
					{
						error: "Embeddings not supported by Claude proxy",
					},
					{ status: 501 },
				);
			} else if (path === "/health" && method === "GET") {
				response = Response.json({
					status: "ok",
					service: "claude-proxy",
					timestamp: new Date().toISOString(),
				});
			} else {
				// 404 for unknown routes
				response = Response.json(
					{
						error: `Route not found: ${method} ${path}`,
					},
					{ status: 404 },
				);
			}

			// Log response
			const responseBody = await response
				.clone()
				.text()
				.catch(() => null);
			logResponse(
				method,
				path,
				response.status,
				response.headers,
				responseBody,
			);

			return response;
		} catch (error) {
			logError(method, path, error instanceof Error ? error : String(error));
			const errorResponse = Response.json(
				{
					error: `Server error: ${error}`,
				},
				{ status: 500 },
			);

			// Log error response
			const responseBody = await errorResponse
				.clone()
				.text()
				.catch(() => null);
			logResponse(method, path, 500, errorResponse.headers, responseBody);

			return errorResponse;
		}
	},

	error(error) {
		console.error("Server error:", error);
		return Response.json(
			{
				error: "Internal server error",
			},
			{ status: 500 },
		);
	},
});

console.log(`✅ Claude Proxy Server is running on http://localhost:${PORT}`);
console.log(`📝 Session logs: ${getLogFilePath()}`);
