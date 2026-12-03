import { createLiveSethu } from "./live.ts";
import { createMockSethu } from "./mock.ts";
import type { SethuAdapter } from "./types.ts";

export * from "./types.ts";

export function createSethu(env: NodeJS.ProcessEnv = process.env): SethuAdapter {
  if (env.MOCK_MODE !== "false") return createMockSethu();
  if (!env.SETHU_API || !env.SETHU_API_KEY) throw new Error("Set SETHU_API and SETHU_API_KEY in .env");
  return createLiveSethu(env.SETHU_API, env.SETHU_API_KEY);
}
