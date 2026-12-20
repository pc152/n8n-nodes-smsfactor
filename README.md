# n8n-nodes-smsfactor

n8n community node for sending SMS messages with [SMSFactor](https://www.smsfactor.com).

This package adds single-recipient sending, send simulation, and credit lookup.

[n8n](https://n8n.io/) is a [fair-code](https://docs.n8n.io/sustainable-use-license/) workflow automation platform.

## Installation

Follow the [n8n community node installation guide](https://docs.n8n.io/integrations/community-nodes/installation/).

In n8n, go to **Settings > Community nodes** and install:

```text
n8n-nodes-smsfactor
```

## Operations

- **SMS → Send**: send one SMS (`POST /send`)
- **SMS → Simulate**: estimate cost and filtering without sending the SMS (`GET /send/simulate`)
- **Account → Get Credits**: read the remaining credit balance (`GET /credits`)

Send fields:

- **To**: recipient number (`33612345678`, `+33612345678`, or a French national number such as `0612345678`)
- **Message**: SMS text
- **Additional Fields**: sender, `alert` or `marketing` push type, send date, Unicode, and tracking ID

## Credentials

1. Create an [SMSFactor](https://www.smsfactor.com) account.
2. Generate an API token in the [developer area](https://my.smsfactor.com/developers/api-tokens).
3. In n8n, create **SMSFactor API** credentials and paste the token.

The node authenticates with `Authorization: Bearer <token>`.

## Usage

SMSFactor status `-8` means the campaign is under moderation. The node treats it as a success: the SMS will still be sent, so do not send the same message again.

## Compatibility

Built with `@n8n/node-cli` 1.6.5 and Node.js 24.

## Resources

- [n8n community nodes](https://docs.n8n.io/integrations/community-nodes/build-community-nodes/)
- [SMSFactor API getting started](https://dev.smsfactor.com/en/api/sms/getting-started)
- [Send a campaign](https://dev.smsfactor.com/en/api/sms/send/send-campaign)

## Version history

- **0.1.0**: send SMS, simulate SMS, and get remaining credits
