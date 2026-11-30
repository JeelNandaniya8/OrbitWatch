# OrbitWatch AWS MVP — free-plan-first

No AWS resources are created by committing this code. Do not deploy on a paid account without approval. Check your AWS Free account plan, remaining credits, expiry and eligible services before proceeding. AWS Budgets alerts are not hard spending limits. Public API traffic can consume credits; CORS is not authentication. Do not enable paid-only services.

## Existing Mumbai demonstration (manual console setup)

The team already created a private S3 archive bucket, a Python Lambda with read-only access to the archive object, and an HTTP API with GET /status, default stage auto-deployment, origin-specific CORS and rate/burst settings of 1/2. On 29 November 2026 the operator reported successful browser verification of 350 observations and 303 retained. The deployed console Lambda is the simplified handler, not the stricter repository reference implementation. Verify CloudWatch log retention (seven days), invocations and errors in the console. Monitor free-plan credits and expiry. Do not create a duplicate SAM stack for the existing demo.

## Cloud mission record (manual console extension)

On 30 November 2026 the operator reported successful direct Lambda save/get tests and a successful public GET /missions/demo response from the existing HTTP API. The `orbitwatch-missions` DynamoDB table (string partition key missionId) stores simulation records. The separate `orbitwatch-mission-api` Lambda execution role permits scoped table reads/writes; the public route exposes only a fixed, non-sensitive demo record. Direct writes require authorized Lambda invocation. No public write route, function URL or automatic polling is needed. Remove unused Query permission and unused integrations after confirming they are not needed; restrict invoke permissions to the intended API/route. Set mission Lambda log retention to seven days and check throttling and metrics. The frontend reads on demand only, and CORS must allow the Cloudflare site. This is not authenticated cloud history or a live downlink. The SAM template below remains the separate archive reference, not a deployment of this manual extension.

## Setup for a separate, authorized environment

Use an authorized AWS account and role/SSO. Never share or commit access keys. Install AWS CLI and SAM CLI. Choose an eligible AWS region (example: ap-south-1).

From the repository root:
```sh
aws sts get-caller-identity
sam validate --lint --template-file aws/template.yaml --region ap-south-1
sam build --template-file aws/template.yaml
sam deploy --guided --stack-name orbitwatch-aws --region ap-south-1
```

Review every resource and IAM change; keep the default frontend origin if correct. Retrieve outputs:
```sh
aws cloudformation describe-stacks --stack-name orbitwatch-aws --region ap-south-1 --query 'Stacks[0].Outputs'
aws s3 cp public/data/camp-fire.json s3://YOUR_BUCKET/archive/camp-fire.json --region ap-south-1
curl https://YOUR_API_ID.execute-api.ap-south-1.amazonaws.com/status
```

Replace placeholders using stack outputs. Expect 350 historical observations, 303 retained. Update public/aws-config.json apiUrl to the actual ApiUrl output (not a secret), commit, and redeploy Cloudflare. In Methods > AWS access, click Check AWS services. Review Lambda metrics and seven-day CloudWatch logs. The site continues working without AWS.

## Cleanup

Remove the API URL from the frontend config, then empty only this project bucket and delete the stack when testing ends. Verify billing and resources afterward. Do not remove shared resources.

## Senior team handoff

Ground Station Digital Twin, satellite onboarding, physical contacts, RF licensing, and any billable or paid-only services are explicitly excluded from this stack. Historical archive files are not live satellite downlinks. Contact AWS Ground Station support and confirm access and costs before adding those features.

## Optional event-driven workflow

See [mission event deployment](mission-events.md) for the separate EventBridge and Step Functions reference. It is not deployed by the repository build and does not modify the existing mission API.
