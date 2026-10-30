/**
 * CARTO MCP (Model Context Protocol) Client & Integration Service
 * Connects to the user's dedicated CARTO MCP Server:
 * Endpoint: https://gcp-asia-northeast1.api.carto.com/mcp/ac_pf1u5m20
 */

export const CARTO_MCP_ENDPOINT = "https://gcp-asia-northeast1.api.carto.com/mcp/ac_pf1u5m20";

export interface CartoMCPTool {
  name: string;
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
  error?: string;
  tools?: CartoMCPTool[];
}

/**
 * Checks connection and initializes session with CARTO MCP Server
 */
export async function testCartoMCPConnection(token?: string): Promise<CartoMCPStatus> {
  const accountId = "ac_pf1u5m20";
  const region = "gcp-asia-northeast1";

  if (!token || !token.trim()) {
    return {
      endpoint: CARTO_MCP_ENDPOINT,
      accountId,
      region,
      authenticated: false,
      error: "Authentication token required. Generate an API Access Token in CARTO Workspace (Developers > Credentials) with MCP Server scope."
    };
  }

  try {
    const res = await fetch(CARTO_MCP_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token.trim()}`
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2024-11-05",
          capabilities: {},
          clientInfo: {
            name: "Bengaluru3DDigitalTwin",
            version: "1.0.0"
          }
        }
      })
    });

    if (res.status === 401 || res.status === 403) {
      return {
        endpoint: CARTO_MCP_ENDPOINT,
        accountId,
        region,
        authenticated: false,
        error: "Invalid or expired CARTO token. Ensure the token has 'MCP Server' and 'read:workflows' scope."
      };
    }

    if (!res.ok) {
      const errText = await res.text();
      return {
        endpoint: CARTO_MCP_ENDPOINT,
        accountId,
        region,
        authenticated: false,
        error: `CARTO MCP Server returned ${res.status}: ${errText}`
      };
    }

    // Now query available tools
    const toolsRes = await fetch(CARTO_MCP_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token.trim()}`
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
      const toolsData = await toolsRes.json();
      tools = toolsData?.result?.tools || [];
    }

    return {
      endpoint: CARTO_MCP_ENDPOINT,
      accountId,
      region,
      authenticated: true,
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
  try {
    const res = await fetch(CARTO_MCP_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token.trim()}`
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

    const data = await res.json();
    if (data.error) {
      return { success: false, error: data.error.message || "MCP execution error" };
    }

    return { success: true, result: data.result };
  } catch (err: any) {
    return { success: false, error: err.message || "Network error contacting CARTO MCP" };
  }
}
