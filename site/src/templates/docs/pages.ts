// The reference of Wren, a sample messaging API. One entry is one page of the sidebar.
export interface Field {
	name: string;
	type: string;
	required: boolean;
	note: string;
}

export interface ApiPage {
	group: "Messages" | "Start here";
	title: string;
	intro: string;
	method?: "GET" | "POST" | "PUT" | "DELETE";
	path?: string;
	fields: Field[];
	body?: string;
	tip: string;
}

const field = (name: string, type: string, note: string, required = true): Field => ({
	name,
	type,
	required,
	note,
});

/** Keyed by the hash of the page; the first one has none. */
export const PAGES: Record<string, ApiPage> = {
	"": {
		group: "Messages",
		title: "Send a message",
		intro: "Sends a text message. It can mention people and reply to an earlier message.",
		method: "POST",
		path: "/v1/messages",
		fields: [
			field("to", "string", "Phone number with country code"),
			field("text", "string", "Up to 4096 characters"),
			field("reply_to", "string", "Id of the message being answered", false),
		],
		body: '{"to":"+5511999990000","text":"Your order left the roastery"}',
		tip: "Send an Idempotency-Key header so that a retry never sends the message twice.",
	},
	"list-messages": {
		group: "Messages",
		title: "List messages",
		intro: "Returns the messages of one conversation, the newest first.",
		method: "GET",
		path: "/v1/messages",
		fields: [
			field("to", "string", "The other side of the conversation"),
			field("limit", "number", "From 1 to 100, 20 when left out", false),
			field("before", "string", "Id to continue from", false),
		],
		tip: "Page with before, not with a page number: new messages do not shift the results.",
	},
	"edit-message": {
		group: "Messages",
		title: "Edit a message",
		intro: "Replaces the text of a message you sent, for 15 minutes after sending it.",
		method: "PUT",
		path: "/v1/messages/{id}",
		fields: [field("text", "string", "The new text")],
		body: '{"text":"Your order leaves tomorrow"}',
		tip: "The other side sees that the message was edited.",
	},
	"delete-message": {
		group: "Messages",
		title: "Delete a message",
		intro: "Takes a message you sent out of the conversation, on both sides.",
		method: "DELETE",
		path: "/v1/messages/{id}",
		fields: [field("id", "string", "Id of the message, in the path")],
		tip: "A deleted message cannot be brought back.",
	},
	authentication: {
		group: "Start here",
		title: "Authentication",
		intro: "Every request carries your key in the Authorization header, as a bearer token.",
		fields: [field("Authorization", "header", "Bearer followed by your secret key")],
		tip: "Use one key for each environment, and keep it on the server.",
	},
	errors: {
		group: "Start here",
		title: "Errors",
		intro: "An error answers with a status code and a JSON body with a code and a message.",
		fields: [
			field("401", "status", "The key is missing or wrong"),
			field("422", "status", "A field is not valid"),
			field("429", "status", "Too many requests: wait for Retry-After seconds"),
		],
		tip: "Retry only 429 and 5xx answers, and wait longer each time.",
	},
};

export const hrefOf = (id: string) => `/templates/docs/${id && `#${id}`}`;

export const curl = (page: ApiPage) =>
	[
		`curl -X ${page.method} https://api.wren.example${page.path}`,
		`  -H "Authorization: Bearer $WREN_KEY"`,
		...(page.body ? [`  -H "Content-Type: application/json"`, `  -d '${page.body}'`] : []),
	].join(" \\\n");

export const node = (page: ApiPage) =>
	[
		`const res = await fetch("https://api.wren.example${page.path}", {`,
		`  method: "${page.method}",`,
		`  headers: { Authorization: \`Bearer \${process.env.WREN_KEY}\` },`,
		...(page.body ? [`  body: JSON.stringify(${page.body}),`] : []),
		`});`,
	].join("\n");
