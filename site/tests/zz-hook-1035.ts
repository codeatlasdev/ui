// repro/1035 only (never merged): when a test times out, dump every Chromium process on the runner: process and
// thread states, kernel stacks and gdb user stacks of all threads, to /tmp/stacks/<test>.txt (uploaded).
import { execSync } from "node:child_process";
import { appendFileSync, mkdirSync } from "node:fs";
import { test } from "./fixtures";

test.afterEach(async ({ page }, info) => {
	if (info.status !== "timedOut") return;
	info.setTimeout(info.timeout + 600_000);
	mkdirSync("/tmp/stacks", { recursive: true });
	const file = `/tmp/stacks/${info.project.name}-${info.repeatEachIndex}-${info.title.replace(/\W+/g, "_").slice(0, 60)}.txt`;
	const out = (s: string) => appendFileSync(file, `${s}\n`);
	const sh = (c: string) => {
		try {
			return execSync(c, {
				encoding: "utf8",
				timeout: 180_000,
				maxBuffer: 1 << 28,
				stdio: ["ignore", "pipe", "pipe"],
			});
		} catch (e) {
			const x = e as { stdout?: string; stderr?: string };
			return `${x.stdout ?? ""}${x.stderr ?? ""}`;
		}
	};
	out(`==== ${info.title} [${info.project.name}] ${page.url()} ${new Date().toISOString()}`);
	out(
		sh(
			"uptime; ps -eo pid,ppid,stat,pcpu,etime,wchan:30,args --sort=-pcpu | grep -E 'chrom|headless' | grep -v grep | cut -c1-300"
		)
	);
	for (const pid of sh("pgrep -f 'headless_shell|chrome-linux|chromium' || true")
		.split(/\s+/)
		.filter(Boolean)) {
		out(`\n######## pid ${pid}: ${sh(`tr '\\0' ' ' < /proc/${pid}/cmdline | cut -c1-260`).trim()}`);
		out(sh(`ps -L -o tid,stat,pcpu,wchan:30,comm -p ${pid}`));
		out(
			sh(
				`for t in /proc/${pid}/task/*; do echo "-- kstack $(basename $t) $(cat $t/comm)"; sudo cat $t/stack; done`
			)
		);
		out(
			sh(
				`sudo gdb -p ${pid} -batch -nx -ex 'set pagination off' -ex 'thread apply all bt 50' 2>&1 | grep -vE '^\\[New LWP|^warning:|^Downloading'`
			)
		);
		if (sh(`tr '\\0' ' ' < /proc/${pid}/cmdline`).includes("--type=renderer"))
			out(
				sh(
					`sudo gdb -p ${pid} -batch -nx -ex 'set pagination off' -x ${import.meta.dirname}/zz-walk-1035.py 2>&1 | grep -E '^WALK|Error|Traceback|line [0-9]'`
				)
			);
	}
});
