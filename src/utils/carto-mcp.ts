/**
 * CARTO MCP (Model Context Protocol) Client & Integration Service
 * Connects to the user's dedicated CARTO MCP Server:
 * Endpoint: https://gcp-asia-northeast1.api.carto.com/mcp/ac_pf1u5m20
 */

export const CARTO_MCP_ENDPOINT = "https://gcp-asia-northeast1.api.carto.com/mcp/ac_pf1u5m20";

export interface CartoMCPTool {
  name: string;
  title?: string;
  description?: string;
  inputSchema?: {
    type: string;
    properties?: Record<string, any>;
    required?: string[];
  };
}

export interface CartoMCPStatus {
  endpoint: string;
  accountId: string;
  region: string;
  authenticated: boolean;
  serverInfo?: {
    name: string;
    version: string;
  };
  instructions?: string;
  error?: string;
  tools?: CartoMCPTool[];
}

/**
 * Robust parser for both standard JSON and SSE (Server-Sent Events) JSON-RPC responses
 */
async function parseMCPResponse(res: Response): Promise<any> {
  const text = await res.text();
  // Check if it's SSE data
  if (text.includes("data:")) {
    const lines = text.split("\n");
    for (const line of lines) {
      if (line.startsWith("data:")) {
        const jsonStr = line.slice(5).trim();
        if (jsonStr) {
          try {
            return JSON.parse(jsonStr);
          } catch {
            // continue
          }
        }
      }
    }
  }
  // Standard JSON fallback
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

/**
 * Checks connection and initializes session with CARTO MCP Server
 */
export async function testCartoMCPConnection(token?: string): Promise<CartoMCPStatus> {
  const accountId = "ac_pf1u5m20";
  const region = "gcp-asia-northeast1";

  const activeToken = token?.trim() || process.env.CARTO_API_ACCESS_TOKEN || "";

  if (!activeToken) {
    return {
      endpoint: CARTO_MCP_ENDPOINT,
      accountId,
      region,
      authenticated: false,
      error: "Authentication token required. Provide CARTO API Access Token with MCP Server scope."
    };
  }

  try {
    // 1. Initialize MCP Session
    const initRes = await fetch(CARTO_MCP_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json, text/event-stream",
        "Authorization": `Bearer ${activeToken}`
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2024-11-05",
          capabilities: {},
          clientInfo: {
            name: "Naksha3D-DigitalTwin",
            version: "1.0.0"
          }
        }
      })
    });

    if (initRes.status === 401 || initRes.status === 403) {
      return {
        endpoint: CARTO_MCP_ENDPOINT,
        accountId,
        region,
        authenticated: false,
        error: "Invalid or expired CARTO token. Ensure the token has 'MCP Server' and 'read:workflows' scope."
      };
    }

    if (!initRes.ok) {
      const errText = await initRes.text();
      return {
        endpoint: CARTO_MCP_ENDPOINT,
        accountId,
        region,
        authenticated: false,
        error: `CARTO MCP Server returned ${initRes.status}: ${errText}`
      };
    }

    const initData = await parseMCPResponse(initRes);
    const serverInfo = initData?.result?.serverInfo;
    const instructions = initData?.result?.instructions;

    // 2. Query Available MCP Tools
    const toolsRes = await fetch(CARTO_MCP_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json, text/event-stream",
        "Authorization": `Bearer ${activeToken}`
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/list",
        params: {}
      })
    });

    let tools: CartoMCPTool[] = [];
    if (toolsRes.ok) {
      const toolsData = await parseMCPResponse(toolsRes);
      tools = toolsData?.result?.tools || [];
    }

    return {
      endpoint: CARTO_MCP_ENDPOINT,
      accountId,
      region,
      authenticated: true,
      serverInfo,
      instructions,
      tools
    };
  } catch (err: any) {
    return {
      endpoint: CARTO_MCP_ENDPOINT,
      accountId,
      region,
      authenticated: false,
      error: err.message || "Failed to reach CARTO MCP server"
    };
  }
}

/**
 * Execute an MCP Tool on the CARTO Server
 */
export async function executeCartoMCPTool(
  token: string,
  toolName: string,
  parameters: Record<string, any> = {}
): Promise<{ success: boolean; result?: any; error?: string }> {
  const activeToken = token?.trim() || process.env.CARTO_API_ACCESS_TOKEN || "";
  try {
    const res = await fetch(CARTO_MCP_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json, text/event-stream",
        "Authorization": `Bearer ${activeToken}`
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: Date.now(),
        method: "tools/call",
        params: {
          name: toolName,
          arguments: parameters
        }
      })
    });

    if (!res.ok) {
      const errText = await res.text();
      return { success: false, error: `Tool execution failed (${res.status}): ${errText}` };
    }

    const data = await parseMCPResponse(res);
    if (data.error) {
      return { success: false, error: data.error.message || "MCP execution error" };
    }

    return { success: true, result: data.result };
  } catch (err: any) {
    return { success: false, error: err.message || "Network error contacting CARTO MCP" };
  }
}
