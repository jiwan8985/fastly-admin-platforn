const BASE_URL = "http://localhost:3001/api";

function getHeaders(customToken?: string): HeadersInit {
  const token = customToken || (typeof window !== "undefined" ? localStorage.getItem("fastly_token") : null);
  const headers: HeadersInit = {
    "Content-Type": "application/json",
  };
  if (token) {
    headers["Fastly-Key"] = token;
  }
  return headers;
}

async function request<T = any>(path: string, method = "GET", body?: any, customToken?: string): Promise<T> {
  const headers = getHeaders(customToken);
  const config: RequestInit = {
    method,
    headers,
  };
  if (body) {
    config.body = JSON.stringify(body);
  }

  const res = await fetch(`${BASE_URL}${path}`, config);
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(errorText || `HTTP error! status: ${res.status}`);
  }
  
  try {
    return await res.json() as T;
  } catch {
    return {} as T;
  }
}

export const api = {
  // Auth
  verifyToken: (token: string) => request("/auth/verify", "GET", undefined, token),

  // CDN (VCL Delivery) Product APIs
  listCdnServices: () => request("/cdn/services"),
  createCdnService: (name: string) => request("/cdn/services", "POST", { name }),
  cloneCdnVersion: (serviceId: string, version: number) => 
    request(`/cdn/services/${serviceId}/versions/${version}/clone`, "POST"),
  activateCdnVersion: (serviceId: string, version: number) => 
    request(`/cdn/services/${serviceId}/versions/${version}/activate`, "PUT"),
  listCdnDomains: (serviceId: string, version: number) => 
    request(`/cdn/services/${serviceId}/versions/${version}/domains`),
  addCdnDomain: (serviceId: string, version: number, name: string) => 
    request(`/cdn/services/${serviceId}/versions/${version}/domains`, "POST", { name }),
  deleteCdnDomain: (serviceId: string, version: number, name: string) => 
    request(`/cdn/services/${serviceId}/versions/${version}/domains/${name}`, "DELETE"),
  listCdnBackends: (serviceId: string, version: number) => 
    request(`/cdn/services/${serviceId}/versions/${version}/backends`),
  addCdnBackend: (serviceId: string, version: number, name: string, address: string, port: number) => 
    request(`/cdn/services/${serviceId}/versions/${version}/backends`, "POST", { name, address, port }),
  deleteCdnBackend: (serviceId: string, version: number, name: string) => 
    request(`/cdn/services/${serviceId}/versions/${version}/backends/${name}`, "DELETE"),

  // VCL APIs
  listVclFiles: (serviceId: string, version: number) => 
    request(`/cdn/services/${serviceId}/versions/${version}/vcls`),
  uploadVclFile: (serviceId: string, version: number, name: string, content: string, main: boolean) => 
    request(`/cdn/services/${serviceId}/versions/${version}/vcls`, "POST", { name, content, main }),
  updateVclFile: (serviceId: string, version: number, name: string, content: string, main: boolean) => 
    request(`/cdn/services/${serviceId}/versions/${version}/vcls/${name}`, "PUT", { content, main }),
  deleteVclFile: (serviceId: string, version: number, name: string) => 
    request(`/cdn/services/${serviceId}/versions/${version}/vcls/${name}`, "DELETE"),

  listVclSnippets: (serviceId: string, version: number) => 
    request(`/cdn/services/${serviceId}/versions/${version}/snippets`),
  createVclSnippet: (serviceId: string, version: number, name: string, typeStr: string, content: string, priority: number, dynamic: boolean) => 
    request(`/cdn/services/${serviceId}/versions/${version}/snippets`, "POST", { name, type: typeStr, content, priority, dynamic }),
  deleteVclSnippet: (serviceId: string, version: number, name: string) => 
    request(`/cdn/services/${serviceId}/versions/${version}/snippets/${name}`, "DELETE"),

  listDynamicVclSnippets: (serviceId: string) => 
    request(`/cdn/services/${serviceId}/dynamic-snippets`),
  createDynamicVclSnippet: (serviceId: string, name: string, typeStr: string, content: string, priority: number) => 
    request(`/cdn/services/${serviceId}/dynamic-snippets`, "POST", { name, type: typeStr, content, priority }),
  updateDynamicVclSnippet: (serviceId: string, name: string, content: string) => 
    request(`/cdn/services/${serviceId}/dynamic-snippets/${name}`, "PUT", { content }),
  deleteDynamicVclSnippet: (serviceId: string, name: string) => 
    request(`/cdn/services/${serviceId}/dynamic-snippets/${name}`, "DELETE"),

  // Compute (WASM) Product APIs
  listComputeServices: () => request("/compute/services"),
  createComputeService: (name: string) => request("/compute/services", "POST", { name }),
  uploadWasm: (serviceId: string, version: number, packageBase64: string) => 
    request(`/compute/services/${serviceId}/versions/${version}/wasm`, "PUT", { package_base64: packageBase64 }),
  cloneComputeVersion: (serviceId: string, version: number) => 
    request(`/compute/services/${serviceId}/versions/${version}/clone`, "POST"),
  activateComputeVersion: (serviceId: string, version: number) => 
    request(`/compute/services/${serviceId}/versions/${version}/activate`, "PUT"),
  listComputeDomains: (serviceId: string, version: number) => 
    request(`/compute/services/${serviceId}/versions/${version}/domains`),
  addComputeDomain: (serviceId: string, version: number, name: string) => 
    request(`/compute/services/${serviceId}/versions/${version}/domains`, "POST", { name }),
  deleteComputeDomain: (serviceId: string, version: number, name: string) => 
    request(`/compute/services/${serviceId}/versions/${version}/domains/${name}`, "DELETE"),
  listComputeBackends: (serviceId: string, version: number) => 
    request(`/compute/services/${serviceId}/versions/${version}/backends`),
  addComputeBackend: (serviceId: string, version: number, name: string, address: string, port: number) => 
    request(`/compute/services/${serviceId}/versions/${version}/backends`, "POST", { name, address, port }),
  deleteComputeBackend: (serviceId: string, version: number, name: string) => 
    request(`/compute/services/${serviceId}/versions/${version}/backends/${name}`, "DELETE"),

  // AI Accelerator
  getAiStatus: () => request("/ai-accelerator/status"),
  enableAi: () => request("/ai-accelerator/enable", "PUT"),
  disableAi: () => request("/ai-accelerator/disable", "DELETE"),
  queryAiPlayground: (prompt: string, provider: string, model: string, threshold: number, cacheKey: string) => 
    request("/ai-accelerator/playground/query", "POST", { prompt, provider, model, threshold, cache_key: cacheKey }),

  // Image Optimizer (IO)
  getIoSettings: (serviceId: string, version: number) => 
    request(`/image-optimizer/services/${serviceId}/versions/${version}`),
  updateIoSettings: (serviceId: string, version: number, status: string, quality: number, autoWebp: boolean) => 
    request(`/image-optimizer/services/${serviceId}/versions/${version}`, "POST", { status, quality, auto_webp: autoWebp }),

  // Security (WAF & Rate Limiting)
  getWafSettings: (serviceId: string, version: number) => 
    request(`/security/services/${serviceId}/versions/${version}/waf`),
  enableWaf: (serviceId: string, version: number) => 
    request(`/security/services/${serviceId}/versions/${version}/waf`, "POST"),
  createRateLimiter: (serviceId: string, version: number, name: string, rpsLimit: number, windowSize: number, action: string) => 
    request(`/security/services/${serviceId}/versions/${version}/rate_limiter`, "POST", {
      name, rps_limit: rpsLimit, window_size: windowSize, action
    }),

  // Purge
  purgeKey: (serviceId: string, key: string) => request(`/purge/services/${serviceId}/key/${key}`, "POST"),
  purgeAll: (serviceId: string) => request(`/purge/services/${serviceId}/all`, "POST"),

  // Edge Data (Dictionaries & ACLs)
  listDictionaries: (serviceId: string, version: number) => 
    request(`/edge-data/services/${serviceId}/versions/${version}/dictionaries`),
  createDictionary: (serviceId: string, version: number, name: string) => 
    request(`/edge-data/services/${serviceId}/versions/${version}/dictionaries`, "POST", { name }),
  listDictionaryItems: (serviceId: string, dictId: string) => 
    request(`/edge-data/services/${serviceId}/dictionaries/${dictId}/items`),
  updateDictionaryItem: (serviceId: string, dictId: string, op: "upsert" | "delete", key: string, value?: string) => 
    request(`/edge-data/services/${serviceId}/dictionaries/${dictId}/items`, "PATCH", {
      items: [{ op, item_key: key, item_value: value || "" }]
    }),

  listAcls: (serviceId: string, version: number) => 
    request(`/edge-data/services/${serviceId}/versions/${version}/acls`),
  createAcl: (serviceId: string, version: number, name: string) => 
    request(`/edge-data/services/${serviceId}/versions/${version}/acls`, "POST", { name }),
  listAclEntries: (serviceId: string, aclId: string) => 
    request(`/edge-data/services/${serviceId}/acls/${aclId}/entries`),
  addAclEntry: (serviceId: string, aclId: string, ip: string, subnet: number | null, negated: boolean) => 
    request(`/edge-data/services/${serviceId}/acls/${aclId}/entries`, "POST", { ip, subnet, negated }),
  deleteAclEntry: (serviceId: string, aclId: string, entryId: string) => 
    request(`/edge-data/services/${serviceId}/acls/${aclId}/entries/${entryId}`, "DELETE"),

  // Log Streaming Destinations
  addS3Logging: (serviceId: string, version: number, name: string, bucketName: string, accessKey: string, secretKey: string, period: number) => 
    request(`/logging/services/${serviceId}/versions/${version}/s3`, "POST", {
      name, bucket_name: bucketName, access_key: accessKey, secret_key: secretKey, period
    }),
  addDatadogLogging: (serviceId: string, version: number, name: string, region: string, token: string) => 
    request(`/logging/services/${serviceId}/versions/${version}/datadog`, "POST", {
      name, region, token
    }),

  // Stats
  getStats: (serviceId: string) => request(`/stats/services/${serviceId}`)
};
