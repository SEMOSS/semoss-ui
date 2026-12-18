import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";

test("Native login survives a new CLI process, rejects expiry and logs out", {
	skip: !["win32", "darwin"].includes(process.platform),
}, async (t) => {
	const home = mkdtempSync(join(tmpdir(), "smss-test-"));
	t.after(() => rmSync(home, { recursive: true, force: true }));
	const env: NodeJS.ProcessEnv = {
		...process.env,
		USERPROFILE: home,
		HOME: home,
	};
	for (const key of [
		"SEMOSS_MODULE",
		"SEMOSS_ACCESS_KEY",
		"SEMOSS_SECRET_KEY",
	])
		delete env[key];
	const profile = join(home, ".semoss", "profiles", "native-test.json");
	let expired = false;
	let loggedOut = false;
	const server = createServer((req, res) => {
		res.setHeader("Content-Type", "application/json");
		switch (req.url) {
			case "/api/config":
				res.end(
					JSON.stringify({
						availableProviders: [{ provider: "native" }],
					}),
				);
				break;
			case "/api/auth/login":
				res.setHeader("Set-Cookie", "session=synthetic; HttpOnly");
				res.end("true");
				break;
			case "/api/auth/logins":
				res.end(
					JSON.stringify(
						!expired && req.headers.cookie === "session=synthetic"
							? { NATIVE: "Demo" }
							: {},
					),
				);
				break;
			case "/api/auth/logout/all?disableRedirect=true":
				loggedOut = req.headers.cookie === "session=synthetic";
				res.end("true");
				break;
			default:
				res.writeHead(404).end("{}");
		}
	});
	await new Promise<void>((resolve) =>
		server.listen(0, "127.0.0.1", resolve),
	);
	t.after(() => server.close());
	const address = server.address();
	assert.ok(address && typeof address !== "string");
	const cli = join(import.meta.dirname, "..", "bin", "run.js");
	// Give Ink a terminal without depending on a physical console.
	const terminal = `
		const { PassThrough } = require("node:stream");
		const input = new PassThrough();
		input.isTTY = true;
		input.ref = input.unref = input.setRawMode = () => {};
		Object.defineProperty(process, "stdin", {value: input});
		const write = process.stdout.write.bind(process.stdout);
		const answers = [["Username:", "demo"], ["Password:", "synthetic-password"]];
		process.stdout.write = (chunk, ...args) => {
			if (answers.length && String(chunk).includes(answers[0][0])) {
				const answer = answers.shift()[1];
				setTimeout(() => input.write(answer), 50);
				setTimeout(() => input.write("\\r"), 100);
			}
			return write(chunk, ...args);
		};
		import(require("node:url").pathToFileURL(process.argv[1]));
	`;
	const run = (...args: string[]) =>
		promisify(execFile)(
			process.execPath,
			["-e", terminal, cli, ...args, "--profile", "native-test"],
			{ env, timeout: 90000 },
		);
	const login = await run(
		"login",
		"--native",
		"--persist",
		"--server",
		`http://127.0.0.1:${address.port}`,
	);
	assert.match(login.stdout, /Session saved/);
	assert.doesNotMatch(login.stdout, /synthetic-password/);
	assert.equal(loggedOut, false);
	const saved = readFileSync(profile, "utf8");
	assert.doesNotMatch(saved, /synthetic|Demo|127\.0\.0\.1/);
	assert.match((await run("whoami")).stdout, /Demo/);
	expired = true;
	await assert.rejects(run("whoami"), { code: 1, stdout: /session expired/ });
	await run("logout");
	assert.ok(loggedOut);
	assert.equal(existsSync(profile), false);
});
