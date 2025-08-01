import express, { Request, Response } from 'express';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamablehttp.js';
import { server } from './mcp-server.js';
import { fetchETA, fetchRoutes, fetchStops, fetchRouteStops } from './bus-api.js';

const app = express();
app.use(express.json());

// Expose the MCP server over HTTP
app.post('/mcp', async (req: Request, res: Response) => {
  try {
    const transport: StreamableHTTPServerTransport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);

    res.on('close', () => {
      console.log('Request closed');
      transport.close();
    });
  } catch (error) {
    console.error('Error handling MCP request:', error);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: '2.0',
        error: {
          code: -32603,
          message: 'Internal server error',
        },
        id: null,
      });
    }
  }
});

// Start the server
const PORT = 4000;
app.listen(PORT, () => {
  console.log(`Hong Kong Bus ETA MCP API Wrapper listening on port ${PORT}`);
  console.log(`MCP endpoint: http://localhost:4000/mcp`);
  console.log(`\nTo connect Claude Desktop to this MCP server, add this to claude_desktop_config.json:`);
  console.log(`{
  "mcpServers": {
    "hk-bus-eta": {
      "command": "npx",
      "args": [
        "mcp-remote",
        "http://localhost:4000/mcp"
      ]
    }
  }
}`);
  console.log(`\nAvailable MCP tools:`);
  console.log(`  - search_bus_routes: Search for bus routes by number or destination`);
  console.log(`  - search_bus_stops: Search for bus stops by name`);
  console.log(`  - get_bus_eta: Get real-time bus arrival times for a stop`);
  console.log(`  - get_route_stops: Get all stops for a specific route`);
});