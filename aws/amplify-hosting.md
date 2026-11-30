# Amplify Hosting (optional second host)

Repository build specification and security headers are prepared. No Amplify app is created by this commit. Keep the existing Cloudflare deployment as fallback.

1. AWS Amplify console > Create new app > GitHub.
2. Authorize the Amplify GitHub App for only OrbitWatch. Select JeelNandaniya8/OrbitWatch and main. Review build settings (Node 22, npm ci, npm run build, dist).
3. Deploy and check the generated HTTPS origin. Do not add an SSR or provisioned compute backend.
4. API Gateway > orbitwatch-api > CORS: add the exact Amplify HTTPS origin, preserving the Cloudflare origin and GET method. Do not add a wildcard or public write route.
5. Test both on-demand AWS checks from the Amplify site and ensure fallback still works. Inspect actual response headers and confirm the expected CSP. No custom domain is needed.
6. Review costs and account eligibility. No paid-plan upgrade is authorized.

Bedrock is not deployed here. Check available models and account access in Mumbai; prefer a bounded operator-only on-demand test, not provisioned throughput or anonymous inference. Ground Station remains disconnected.
