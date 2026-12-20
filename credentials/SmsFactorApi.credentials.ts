import type {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	Icon,
	INodeProperties,
} from 'n8n-workflow';

export class SmsFactorApi implements ICredentialType {
	name = 'smsFactorApi';

	displayName = 'SMSFactor API';

	icon: Icon = { light: 'file:smsFactor.svg', dark: 'file:smsFactor.dark.svg' };

	documentationUrl = 'https://dev.smsfactor.com/en/api/sms/getting-started';

	properties: INodeProperties[] = [
		{
			displayName: 'API Token',
			name: 'apiToken',
			type: 'string',
			typeOptions: {
				password: true,
			},
			default: '',
			required: true,
			description:
				'API token created in the SMSFactor dashboard at https://my.smsfactor.com/developers/api-tokens',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiToken}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.smsfactor.com',
			url: '/credits',
			method: 'GET',
			headers: {
				Accept: 'application/json',
			},
		},
		rules: [
			{
				type: 'responseSuccessBody',
				properties: {
					key: 'status',
					value: 1,
					message: 'The SMSFactor API token is invalid or inactive',
				},
			},
		],
	};
}
