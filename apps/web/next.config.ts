import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Produces a minimal, self-contained build in .next/standalone
  // so the production Docker image doesn't need node_modules.
  output: 'standalone',
};

export default nextConfig;
