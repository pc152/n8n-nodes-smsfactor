import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import {
	assertSmsFactorSuccess,
	formatParisDateTime,
	normalizePhoneNumber,
	optionalString,
	smsFactorApiRequest,
	type SmsFactorResponse,
} from './GenericFunctions';

export class SmsFactor implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'SMSFactor',
		name: 'smsFactor',
		icon: { light: 'file:smsFactor.svg', dark: 'file:smsFactor.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Send SMS messages with SMSFactor',
		defaults: {
			name: 'SMSFactor',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'smsFactorApi',
				required: true,
			},
		],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Account',
						value: 'account',
					},
					{
						name: 'SMS',
						value: 'sms',
					},
				],
				default: 'sms',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: {
					show: {
						resource: ['sms'],
					},
				},
				options: [
					{
						name: 'Send',
						value: 'send',
						description: 'Send an SMS to one recipient',
						action: 'Send an SMS',
					},
					{
						name: 'Simulate',
						value: 'simulate',
						description: 'Estimate cost and filtering without sending the SMS',
						action: 'Simulate an SMS',
					},
				],
				default: 'send',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: {
					show: {
						resource: ['account'],
					},
				},
				options: [
					{
						name: 'Get Credits',
						value: 'getCredits',
						description: 'Retrieve the remaining SMS credits',
						action: 'Get account credits',
					},
				],
				default: 'getCredits',
			},
			{
				displayName: 'To',
				name: 'to',
				type: 'string',
				required: true,
				default: '',
				placeholder: 'e.g. 33612345678',
				description:
					'Recipient phone number. International format is preferred. French national numbers such as 0612345678 are converted automatically.',
				displayOptions: {
					show: {
						resource: ['sms'],
						operation: ['send', 'simulate'],
					},
				},
			},
			{
				displayName: 'Message',
				name: 'message',
				type: 'string',
				required: true,
				default: '',
				typeOptions: {
					rows: 4,
				},
				description: 'Text content of the SMS',
				displayOptions: {
					show: {
						resource: ['sms'],
						operation: ['send', 'simulate'],
					},
				},
			},
			{
				displayName: 'Additional Fields',
				name: 'additionalFields',
				type: 'collection',
				placeholder: 'Add Field',
				default: {},
				displayOptions: {
					show: {
						resource: ['sms'],
						operation: ['send'],
					},
				},
				options: [
					{
						displayName: 'Delay',
						name: 'delay',
						type: 'dateTime',
						default: '',
						description: 'Sending date and time. SMSFactor interprets this value in Europe/Paris.',
					},
					{
						displayName: 'GSM SMS ID',
						name: 'gsmSmsId',
						type: 'string',
						default: '',
						description: 'Custom ID used to match the SMS with its delivery report',
					},
					{
						displayName: 'Push Type',
						name: 'pushType',
						type: 'options',
						options: [
							{
								name: 'Alert',
								value: 'alert',
							},
							{
								name: 'Marketing',
								value: 'marketing',
							},
						],
						default: 'alert',
						description: 'SMSFactor push type. Alert is the default for transactional messages.',
					},
					{
						displayName: 'Sender',
						name: 'sender',
						type: 'string',
						default: '',
						placeholder: 'e.g. MYBRAND',
						description: 'Custom sender name, if it is allowed on the SMSFactor account',
					},
					{
						displayName: 'Unicode',
						name: 'unicode',
						type: 'boolean',
						default: false,
						description:
							'Whether to enable Unicode. This allows special characters and reduces a single SMS to 70 characters.',
					},
				],
			},
			{
				displayName: 'Additional Fields',
				name: 'additionalFields',
				type: 'collection',
				placeholder: 'Add Field',
				default: {},
				displayOptions: {
					show: {
						resource: ['sms'],
						operation: ['simulate'],
					},
				},
				options: [
					{
						displayName: 'Delay',
						name: 'delay',
						type: 'dateTime',
						default: '',
						description: 'Sending date and time. SMSFactor interprets this value in Europe/Paris.',
					},
					{
						displayName: 'GSM SMS ID',
						name: 'gsmSmsId',
						type: 'string',
						default: '',
						description: 'Custom ID used to match the SMS with its delivery report',
					},
					{
						displayName: 'Sender',
						name: 'sender',
						type: 'string',
						default: '',
						placeholder: 'e.g. MYBRAND',
						description: 'Custom sender name, if it is allowed on the SMSFactor account',
					},
				],
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let itemIndex = 0; itemIndex < items.length; itemIndex++) {
			try {
				const resource = this.getNodeParameter('resource', itemIndex) as string;
				const operation = this.getNodeParameter('operation', itemIndex) as string;
				let response: SmsFactorResponse;

				if (resource === 'account' && operation === 'getCredits') {
					response = await smsFactorApiRequest.call(this, 'GET', '/credits');
				} else if (resource === 'sms' && (operation === 'send' || operation === 'simulate')) {
					response = await sendOrSimulateSms.call(this, operation, itemIndex);
				} else {
					throw new NodeOperationError(
						this.getNode(),
						`The operation "${operation}" is not supported for resource "${resource}"`,
						{ itemIndex },
					);
				}

				assertSmsFactorSuccess.call(this, response, itemIndex);

				returnData.push({
					json: response,
					pairedItem: { item: itemIndex },
				});
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({
						json: {
							error: error instanceof Error ? error.message : String(error),
						},
						pairedItem: { item: itemIndex },
					});
					continue;
				}

				if (error instanceof NodeOperationError) {
					throw new NodeOperationError(this.getNode(), error.message, {
						description: error.description ?? undefined,
						itemIndex,
					});
				}

				throw new NodeApiError(this.getNode(), error as JsonObject, { itemIndex });
			}
		}

		return [returnData];
	}
}

async function sendOrSimulateSms(
	this: IExecuteFunctions,
	operation: string,
	itemIndex: number,
): Promise<SmsFactorResponse> {
	const to = normalizePhoneNumber.call(
		this,
		this.getNodeParameter('to', itemIndex) as string,
		itemIndex,
	);
	const message = (this.getNodeParameter('message', itemIndex) as string).trim();

	if (message.length === 0) {
		throw new NodeOperationError(this.getNode(), 'The Message field is empty', {
			description: 'Enter the SMS text to send.',
			itemIndex,
		});
	}

	const additionalFields = this.getNodeParameter('additionalFields', itemIndex, {}) as IDataObject;
	const sender = optionalString(additionalFields.sender);
	const gsmSmsId = optionalString(additionalFields.gsmSmsId);
	const delayValue = optionalString(additionalFields.delay);
	const delay =
		delayValue !== undefined ? formatParisDateTime.call(this, delayValue, itemIndex) : undefined;

	if (operation === 'simulate') {
		const qs: IDataObject = {
			text: message,
			to,
		};

		if (sender !== undefined) {
			qs.sender = sender;
		}
		if (gsmSmsId !== undefined) {
			qs.gsmsmsid = gsmSmsId;
		}
		if (delay !== undefined) {
			qs.delay = delay;
		}

		return await smsFactorApiRequest.call(this, 'GET', '/send/simulate', undefined, qs);
	}

	const messagePayload: IDataObject = {
		text: message,
	};
	const recipient: IDataObject = {
		value: to,
	};

	const pushType = optionalString(additionalFields.pushType);
	if (pushType !== undefined) {
		messagePayload.pushtype = pushType;
	}
	if (sender !== undefined) {
		messagePayload.sender = sender;
	}
	if (delay !== undefined) {
		messagePayload.delay = delay;
	}
	if (additionalFields.unicode === true) {
		messagePayload.unicode = 1;
	}
	if (gsmSmsId !== undefined) {
		recipient.gsmsmsid = gsmSmsId;
	}

	return await smsFactorApiRequest.call(this, 'POST', '/send', {
		sms: {
			message: messagePayload,
			recipients: {
				gsm: [recipient],
			},
		},
	});
}
