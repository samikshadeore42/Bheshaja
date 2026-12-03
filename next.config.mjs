/** @type {import('next').NextConfig} */
const nextConfig = {
  // Type checking runs separately with `npm run typecheck` (TypeScript 7).
  typescript: { ignoreBuildErrors: true },
  poweredByHeader: false,
  // Do not write AGENTS.md into the repo on each dev run.
  agentRules: false,
  experimental: { agentUpgrade: false },
};
export default nextConfig;
