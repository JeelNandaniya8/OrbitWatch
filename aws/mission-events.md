# Optional event-driven mission validation

**Status: repository reference only; not deployed or verified in AWS.** It extends the existing Mumbai demonstration without changing the public HTTP API, archive Lambda, mission Lambda, or DynamoDB table. No Ground Station contact is requested.

The stack creates a classic custom EventBridge bus, a narrowly filtered rule, a Standard Step Functions state machine, an SNS topic, an optional confirmed email subscription, and two scoped service roles. The workflow reads the actual existing mission from DynamoDB and checks its ID, source, simulation/prediction type, and disconnected Ground Station status. It rejects missing records. No scheduled events, archive, discovery, or workflow logging are enabled. The email parameter defaults to blank; when supplied, the recipient must confirm the subscription. AWS requests and state transitions may consume credits; this is not a hard cost cap. Event delivery can be duplicated; this workflow reads and validates, then publishes a notification for each successful execution. Duplicate deliveries can produce duplicate notifications.

## Deployment (authorized operator only)

Use CloudFormation in the Mumbai console (upload mission-events.json, stack name orbitwatch-event-workflow, acknowledge IAM resource creation) or an authenticated AWS CLI. Leave NotificationEmail blank unless you want email delivery. Never add credentials to this repository or chat. Check account and service eligibility. If the bus or workflow already exists outside this stack, stop; do not delete or overwrite those resources. The existing DynamoDB table must exist. Review the template before deployment.

```sh
aws sts get-caller-identity
aws dynamodb describe-table --table-name orbitwatch-missions --region ap-south-1 --query 'Table.TableStatus'
curl -fsSL https://raw.githubusercontent.com/JeelNandaniya8/OrbitWatch/main/aws/mission-events.json -o mission-events.json
aws cloudformation validate-template --template-body file://mission-events.json --region ap-south-1
aws cloudformation deploy --template-file mission-events.json --stack-name orbitwatch-event-workflow --region ap-south-1 --capabilities CAPABILITY_IAM --no-fail-on-empty-changeset
```

Verify stack status CREATE_COMPLETE or UPDATE_COMPLETE. Do not enable paid-only services or upgrade the account to bypass an access restriction.

## Controlled test

After successful deployment, publish exactly one event referring to the known pre-saved demonstration record. This is an operator-triggered replay of a mission-created event, not automatic publishing from Lambda.

```sh
curl -fsSL https://raw.githubusercontent.com/JeelNandaniya8/OrbitWatch/main/aws/mission-event-demo.json -o mission-event-demo.json
aws events describe-event-bus --name orbitwatch-events --region ap-south-1
aws events put-events --entries file://mission-event-demo.json --region ap-south-1
```

Alternatively use EventBridge > Event buses > orbitwatch-events > Send events: source orbitwatch.missions, detail type MissionCreated, event detail {"schemaVersion":1,"missionId":"db183953-ada8-4291-9e7e-3f4e1b5d5484"}. Check FailedEntryCount is zero; this alone does not prove delivery. In Step Functions > orbitwatch-mission-validation > Executions, inspect the execution for the matching event and confirm SUCCEEDED, with output status verified and notification.MessageId present. If an email subscription was confirmed, check delivery separately. If the workflow fails, inspect the execution rather than repeatedly sending events. An invalid/missing record should be rejected. The original mission API still works independently.

## Remaining integration

Automatic publication after a successful Lambda save is not enabled. A later authorized change must add narrowly scoped events:PutEvents on the bus to the mission Lambda, handle partial failures, and avoid claiming that a successful DynamoDB write guarantees event delivery. For strong delivery guarantees use a transactional outbox or DynamoDB Streams with idempotent consumers. SNS publishing is part of this stack; website workflow status and automatic Lambda publishing are not.

## Cleanup

Delete only the new stack if no longer needed; it does not own the existing DynamoDB table or API. Review existing executions and billing. Do not delete other resources.

```sh
aws cloudformation delete-stack --stack-name orbitwatch-event-workflow --region ap-south-1
```
