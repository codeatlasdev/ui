/** The hook input an agent pipes in; nothing when run by hand in a terminal, and never longer than a second. */
export function readStdin(): Promise<string> {
	if (process.stdin.isTTY) return Promise.resolve("");
	return new Promise((done) => {
		let data = "";
		const finish = () => done(data);
		setTimeout(finish, 1000).unref();
		process.stdin.setEncoding("utf8");
		process.stdin.on("data", (c) => {
			data += c;
		});
		process.stdin.on("end", finish);
	});
}
