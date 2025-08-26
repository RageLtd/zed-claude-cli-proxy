# Claude Proxy

An LMStudio-compatible API proxy that translates LMStudio API requests to Claude Code CLI calls.

## Features

- ✅ **Full LMStudio API compatibility** - Drop-in replacement for Ollama server
- ✅ **Chat completions** (`/api/chat`) - Multi-turn conversations
- ✅ **Text generation** (`/api/generate`) - Single prompt completions
- ✅ **Streaming responses** - Real-time streaming of responses
- ✅ **Model listing** (`/api/tags`) - Shows available Claude model
- ✅ **Built with Bun** - Fast TypeScript runtime and HTTP server

## Quick Start

1. **Prerequisites**: 
   - [Bun runtime](https://bun.sh) installed
   - [Claude Code CLI](https://claude.ai/code) installed and configured

2. **Install dependencies**:
   ```bash
   bun install
   ```

3. **Start the server**:
   ```bash
   bun index.ts
   ```

4. **Test the proxy**:
   ```bash
   # Chat endpoint
   curl -X POST http://localhost:11434/api/chat \
     -H "Content-Type: application/json" \
     -d '{"model":"claude","messages":[{"role":"user","content":"Hello!"}]}'
   
   # Generate endpoint
   curl -X POST http://localhost:11434/api/generate \
     -H "Content-Type: application/json" \
     -d '{"model":"claude","prompt":"What is 2+2?"}'
   ```

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/chat` | POST | Chat completions with message history |
| `/api/generate` | POST | Text generation from prompts |
| `/api/tags` | GET | List available models |
| `/api/show` | POST | Show model information |
| `/health` | GET | Health check |

## Configuration

The proxy uses Claude Code's existing configuration:
- No model selection needed (uses your configured Claude model)
- No API keys required (uses Claude Code's authentication)
- No temperature/parameter configuration (uses Claude's defaults)

## Streaming

Both chat and generate endpoints support streaming:

```bash
curl -X POST http://localhost:11434/api/chat \
  -H "Content-Type: application/json" \
  -d '{"model":"claude","messages":[{"role":"user","content":"Write a poem"}],"stream":true}'
```

## Development

- **Run tests**: `bun test`
- **Hot reload**: `bun --hot index.ts`
- **Build**: `bun build index.ts --outdir ./dist`

## Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Ollama Client │───▶│   Claude Proxy  │───▶│  Claude Code CLI │
│                 │    │                 │    │                 │
│ (curl, apps,    │    │ • Bun.serve()   │    │ • claude --print│
│  libraries)     │    │ • API routing   │    │ • Local auth    │
│                 │    │ • Streaming     │    │ • Model access  │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

## Future Enhancements

- [ ] **Session management** - Conversation continuity using Claude's session IDs
- [ ] **WebSocket support** - Real-time bidirectional communication
- [ ] **Response caching** - Cache responses for repeated queries
- [ ] **Multiple model support** - Support different Claude model variants
