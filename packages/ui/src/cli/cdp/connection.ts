// One WebSocket to a Chromium's DevTools protocol, with flat sessions: a session per page over the same socket (#2216).

type Params = Record<string, unknown>;
// oxlint-disable-next-line typescript/no-explicit-any -- the protocol's payloads are read field by field where used
type Payload = any;
type Listener = (params: Payload) => void;

export interface CdpSession {
	send(method: string, params?: Params): Promise<Payload>;
	on(event: string, listener: Listener): void;
}

export class CdpConnection implements CdpSession {
	#socket: WebSocket;
	#next = 1;
	#waiting = new Map<number, { resolve(v: Payload): void; reject(e: Error): void }>();
	#listeners = new Map<string, Listener[]>();

	private constructor(socket: WebSocket) {
		this.#socket = socket;
		socket.addEventListener("message", (e) => this.#receive(JSON.parse(String(e.data))));
		socket.addEventListener("close", () => {
			for (const w of this.#waiting.values()) w.reject(new Error("the browser closed"));
			this.#waiting.clear();
		});
	}

	static open(url: string, timeoutMs = 10_000): Promise<CdpConnection> {
		return new Promise((resolve, reject) => {
			const socket = new WebSocket(url);
			const timer = setTimeout(() => {
				socket.close();
				reject(new Error(`${url} did not answer in ${timeoutMs / 1000} s`));
			}, timeoutMs);
			socket.addEventListener("open", () => {
				clearTimeout(timer);
				resolve(new CdpConnection(socket));
			});
			socket.addEventListener("error", () => {
				clearTimeout(timer);
				reject(new Error(`could not connect to ${url}`));
			});
		});
	}

	#receive(m: {
		id?: number;
		sessionId?: string;
		method?: string;
		error?: { message: string };
		result?: Payload;
		params?: Payload;
	}) {
		if (m.id === undefined) {
			for (const l of this.#listeners.get(`${m.sessionId ?? ""}|${m.method}`) ?? []) l(m.params);
			return;
		}
		const w = this.#waiting.get(m.id);
		this.#waiting.delete(m.id);
		if (m.error) w?.reject(new Error(m.error.message));
		else w?.resolve(m.result);
	}

	send(method: string, params: Params = {}, sessionId?: string): Promise<Payload> {
		const id = this.#next++;
		return new Promise((resolve, reject) => {
			if (this.#socket.readyState !== WebSocket.OPEN)
				return reject(new Error("the browser closed"));
			this.#waiting.set(id, { resolve, reject });
			this.#socket.send(
				JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })
			);
		});
	}

	on(event: string, listener: Listener, sessionId = "") {
		const key = `${sessionId}|${event}`;
		this.#listeners.set(key, [...(this.#listeners.get(key) ?? []), listener]);
	}

	session(sessionId: string): CdpSession {
		return {
			send: (method, params) => this.send(method, params, sessionId),
			on: (event, listener) => this.on(event, listener, sessionId),
		};
	}

	close() {
		this.#socket.close();
	}
}
