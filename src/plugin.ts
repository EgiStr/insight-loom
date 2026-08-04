import { createPlugin } from "./index.js";
import { registerPlugin } from "./opencode-adapter.js";
export default registerPlugin(
  createPlugin({
    enabled: process.env.OPENCODE_TECH_BLOG_ENABLED === "1",
    dryRun: process.env.OPENCODE_TECH_BLOG_DRY_RUN === "1",
    env: process.env,
  }),
);
