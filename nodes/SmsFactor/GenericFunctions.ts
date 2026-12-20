import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeOperationError } from 'n8n-workflow';

export const SMSFACTOR_BASE_URL = 'https://api.smsfactor.com';

const STATUS_HINTS: Record<number, string> = {
	[-1]: 'Check that the API token is valid and still active.',
	[-2]: 'The request payload could not be parsed as XML.',
	[-3]: 'Add SMS credits to the SMSFactor account, then retry.',
	[-4]: 'Use a delay in Europe/Paris with the format YYYY-MM-DD HH:mm:ss.',
	[-5]: 'The requested SMSFactor resource was not found.',
	[-6]: 'The request payload could not be parsed as JSON.',
	[-7]: 'Check the recipient number, message text, and optional fields.',
	[-99]: 'SMSFactor returned an unknown error. Retry later or contact SMSFactor support.',
};

export type SmsFactorResponse = IDataObject & {
	status: number;
	message: string;
};

export async function smsFactorApiRequest(
	this: IExecuteFunctions,
	method: IHttpRequestMethods,
	endpoint: string,
	body?: IDataObject,
	qs?: IDataObject,
): Promise<SmsFactorResponse> {
	const options: IHttpRequestOptions = {
		method,
		url: `${SMSFACTOR_BASE_URL}${endpoint}`,
		headers: {
			Accept: 'application/json',
		},
		json: true,
	};

	if (body !== undefined && Object.keys(body).length > 0) {
		options.body = body;
		options.headers = {
			...options.headers,
			'Content-Type': 'application/json',
		};
	}

	if (qs !== undefined && Object.keys(qs).length > 0) {
		options.qs = qs;
	}

	try {
		return (await this.helpers.httpRequestWithAuthentication.call(
			this,
			'smsFactorApi',
			options,
		)) as SmsFactorResponse;
	} catch (error) {
		throw new NodeApiError(this.getNode(), error as JsonObject);
	}
}

export function assertSmsFactorSuccess(
	this: IExecuteFunctions,
	response: SmsFactorResponse,
	itemIndex: number,
): void {
	const status = Number(response.status);

	// Status -8 means the campaign is under moderation and will still be sent.
	if (status === 1 || status === -8) {
		return;
	}

	const apiMessage =
		typeof response.message === 'string' && response.message.length > 0
			? response.message
			: `SMSFactor returned status ${status}`;

	throw new NodeApiError(this.getNode(), response as JsonObject, {
		message: apiMessage,
		description: STATUS_HINTS[status] ?? 'Review the SMSFactor response and retry.',
		itemIndex,
	});
}

export function normalizePhoneNumber(
	this: IExecuteFunctions,
	rawValue: string,
	itemIndex: number,
): string {
	let value = rawValue.trim().replace(/[\s.\-()]/g, '');

	if (value.startsWith('+')) {
		value = value.slice(1);
	}

	if (value.startsWith('00')) {
		value = value.slice(2);
	}

	// Convert French national numbers such as 0612345678 to 33612345678.
	if (/^0[1-9]\d{8}$/.test(value)) {
		value = `33${value.slice(1)}`;
	}

	if (!/^\d{8,15}$/.test(value)) {
		throw new NodeOperationError(
			this.getNode(),
			`The recipient number "${rawValue}" is not a valid phone number`,
			{
				description:
					'Use an international number such as 33612345678, +33612345678, or a French national number such as 0612345678.',
				itemIndex,
			},
		);
	}

	return value;
}

export function formatParisDateTime(
	this: IExecuteFunctions,
	rawValue: string,
	itemIndex: number,
): string {
	const date = new Date(rawValue);

	if (Number.isNaN(date.getTime())) {
		throw new NodeOperationError(this.getNode(), `The delay "${rawValue}" is not a valid date`, {
			description: 'Choose a date and time. SMSFactor expects Europe/Paris.',
			itemIndex,
		});
	}

	return new Intl.DateTimeFormat('sv-SE', {
		timeZone: 'Europe/Paris',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit',
		hour12: false,
	}).format(date);
}

export function optionalString(value: unknown): string | undefined {
	if (typeof value !== 'string') {
		return undefined;
	}

	const trimmed = value.trim();
	return trimmed.length > 0 ? trimmed : undefined;
}
