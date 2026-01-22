import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'standalone',
  experimental: {
    externalDir: true
  },
  devIndicators: false
}

export default nextConfig
