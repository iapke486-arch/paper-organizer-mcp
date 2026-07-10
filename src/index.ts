#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerPaperOrganizerTools } from "./tools.js";

const server = new McpServer({
  name: "paper-organizer-mcp",
  version: "0.1.0",
});

registerPaperOrganizerTools(server);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Paper Organizer MCP server running on stdio");
}

main().catch((err) => {
  console.error("Fatal error starting Paper Organizer MCP server:", err);
  process.exit(1);
});
