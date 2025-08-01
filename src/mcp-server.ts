import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { 
  fetchRoutes, 
  fetchStops, 
  fetchRouteStops, 
  fetchETA,
  BusRoute,
  BusStop,
  BusETA 
} from './bus-api.js';

const initialize = () => {
  // Create an MCP server for Hong Kong Bus ETA
  const server = new McpServer({
    name: 'hk-bus-eta',
    version: '1.0.0',
  }, { capabilities: { logging: {} } });

  // Tool to search for bus routes
  server.tool(
    'search_bus_routes',
    'Search for bus routes by route number or destination',
    {
      query: z.string().describe('Route number or destination to search for (e.g., "1", "Central", "尖沙咀")'),
      language: z.enum(['en', 'tc']).optional().describe('Language preference for results (en=English, tc=Traditional Chinese)'),
    },
    async ({ query, language = 'en' }) => {
      try {
        const routes = await fetchRoutes();
        const filteredRoutes = routes.filter(route => {
          const searchTerm = query.toLowerCase();
          const routeMatch = route.route.toLowerCase().includes(searchTerm);
          const destMatch = language === 'tc' 
            ? route.dest_tc.includes(query) || route.orig_tc.includes(query)
            : route.dest_en.toLowerCase().includes(searchTerm) || route.orig_en.toLowerCase().includes(searchTerm);
          return routeMatch || destMatch;
        });

        if (filteredRoutes.length === 0) {
          return {
            content: [{ type: "text", text: `No bus routes found for "${query}"` }],
          };
        }

        const routeList = filteredRoutes.slice(0, 10).map(route => {
          return language === 'tc' 
            ? `路線 ${route.route}: ${route.orig_tc} → ${route.dest_tc} (方向: ${route.bound})`
            : `Route ${route.route}: ${route.orig_en} → ${route.dest_en} (Direction: ${route.bound})`;
        }).join('\n');

        return {
          content: [{ type: "text", text: `Found ${filteredRoutes.length} routes (showing first 10):\n\n${routeList}` }],
        };
      } catch (error) {
        return {
          content: [{ type: "text", text: `Error searching routes: ${error instanceof Error ? error.message : 'Unknown error'}` }],
        };
      }
    }
  );

  // Tool to search for bus stops
  server.tool(
    'search_bus_stops',
    'Search for bus stops by name or location',
    {
      query: z.string().describe('Stop name or location to search for'),
      language: z.enum(['en', 'tc']).optional().describe('Language preference for results'),
    },
    async ({ query, language = 'en' }) => {
      try {
        const stops = await fetchStops();
        const filteredStops = stops.filter(stop => {
          const searchTerm = query.toLowerCase();
          return language === 'tc' 
            ? stop.name_tc.includes(query)
            : stop.name_en.toLowerCase().includes(searchTerm);
        });

        if (filteredStops.length === 0) {
          return {
            content: [{ type: "text", text: `No bus stops found for "${query}"` }],
          };
        }

        const stopList = filteredStops.slice(0, 10).map(stop => {
          return language === 'tc' 
            ? `${stop.name_tc} (${stop.stop})`
            : `${stop.name_en} (${stop.stop})`;
        }).join('\n');

        return {
          content: [{ type: "text", text: `Found ${filteredStops.length} stops (showing first 10):\n\n${stopList}` }],
        };
      } catch (error) {
        return {
          content: [{ type: "text", text: `Error searching stops: ${error instanceof Error ? error.message : 'Unknown error'}` }],
        };
      }
    }
  );

  // Tool to get bus wait times (ETA)
  server.tool(
    'get_bus_eta',
    'Get estimated arrival times for buses at a specific stop',
    {
      stop_id: z.string().describe('Bus stop ID (e.g., "HO06-S-1050-0")'),
      route: z.string().optional().describe('Specific route number to filter by (optional)'),
      language: z.enum(['en', 'tc']).optional().describe('Language preference for results'),
    },
    async ({ stop_id, route, language = 'en' }) => {
      try {
        const etas = await fetchETA(stop_id, route);
        
        if (etas.length === 0) {
          return {
            content: [{ type: "text", text: `No ETA data available for stop ${stop_id}${route ? ` on route ${route}` : ''}` }],
          };
        }

        const etaList = etas.map(eta => {
          const destination = language === 'tc' ? eta.dest_tc : eta.dest_en;
          const remark = language === 'tc' ? eta.rmk_tc : eta.rmk_en;
          const etaTime = eta.eta ? new Date(eta.eta).toLocaleTimeString('en-GB', { 
            hour12: false, 
            hour: '2-digit', 
            minute: '2-digit' 
          }) : 'No ETA';
          
          const minutes = eta.eta ? Math.round((new Date(eta.eta).getTime() - new Date().getTime()) / 60000) : null;
          const waitTime = minutes !== null ? (minutes <= 0 ? 'Arriving' : `${minutes} min`) : 'No ETA';
          
          return `Route ${eta.route} → ${destination}: ${waitTime} (${etaTime})${remark ? ` - ${remark}` : ''}`;
        }).join('\n');

        return {
          content: [{ type: "text", text: `Bus wait times for stop ${stop_id}:\n\n${etaList}\n\nLast updated: ${new Date().toLocaleTimeString()}` }],
        };
      } catch (error) {
        return {
          content: [{ type: "text", text: `Error getting ETA: ${error instanceof Error ? error.message : 'Unknown error'}` }],
        };
      }
    }
  );

  // Tool to get route stops
  server.tool(
    'get_route_stops',
    'Get all stops for a specific bus route and direction',
    {
      route: z.string().describe('Bus route number (e.g., "1", "104")'),
      direction: z.string().describe('Direction (usually "I" for inbound, "O" for outbound)'),
      service_type: z.string().optional().describe('Service type (usually "1")'),
      language: z.enum(['en', 'tc']).optional().describe('Language preference for results'),
    },
    async ({ route, direction, service_type = "1", language = 'en' }) => {
      try {
        const routeStops = await fetchRouteStops(route, direction, service_type);
        
        if (routeStops.length === 0) {
          return {
            content: [{ type: "text", text: `No stops found for route ${route} direction ${direction}` }],
          };
        }

        // Get stop details
        const stops = await fetchStops();
        const stopMap = new Map(stops.map(stop => [stop.stop, stop]));

        const stopList = routeStops.map((routeStop, index) => {
          const stop = stopMap.get(routeStop.stop);
          const stopName = stop ? (language === 'tc' ? stop.name_tc : stop.name_en) : routeStop.stop;
          return `${index + 1}. ${stopName} (${routeStop.stop})`;
        }).join('\n');

        return {
          content: [{ type: "text", text: `Stops for Route ${route} (Direction ${direction}):\n\n${stopList}` }],
        };
      } catch (error) {
        return {
          content: [{ type: "text", text: `Error getting route stops: ${error instanceof Error ? error.message : 'Unknown error'}` }],
        };
      }
    }
  );

  return server;
}

// Export the server instance
export const server = initialize();