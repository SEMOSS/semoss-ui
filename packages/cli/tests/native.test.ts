import assert from "node:assert/strict";
import childProcess from "node:child_process";
import { test } from "node:test";
import { CSRF } from "@semoss/sdk";
import { macSession } from "../src/auth/macos.ts";
import { nativeServer, verifyNativeLogin } from "../src/auth/native.ts";

const server = "http://localhost:9090/Monolith";

test("Keychain operations use one profile selector and keep session data off argv", (t) => {
	const data = JSON.stringify({ cookie: "synthetic", account: "Demo" });
	const encoded = Buffer.from(data).toString("base64");
	const calls: string[][] = [];
	t.mock.method(
		childProcess,
		"spawnSync",
		(file: string, args: string[], options: { input?: string }) => {
			assert.equal(file, "/usr/bin/security");
			assert.ok(!args.join(" ").includes(encoded));
			calls.push(args);
			if (args[0] === "-i") {
				assert.match(
					options.input ?? "",
					/^add-generic-password -U -s org\.semoss\.cli\.native -a [0-9a-f]{64} -T "" -w [\w+/=]+\n$/,
				);
				assert.ok(options.input?.endsWith(`${encoded}\n`));
			}
			return {
				status: 0,
				stdout:
					args[0] === "find-generic-password" ? `${encoded}\n` : "",
			};
		},
	);
	const item = macSession('profile with spaces\nand quotes"');
	item.save(data);
	assert.equal(item.read(), data);
	item.remove();
	assert.deepEqual(calls[2], [
		"delete-generic-password",
		...calls[1].slice(1, -1),
	]);
	macSession("other profile").read();
	assert.notDeepEqual(calls[1], calls[3]);
	assert.throws(() => item.save("x".repeat(4096)), /too large/);
});

test("Keychain failures do not expose the tool output or save plaintext", (t) => {
	t.mock.method(childProcess, "spawnSync", () => ({
		status: 1,
		stderr: "sensitive data",
	}));
	assert.throws(
		() => macSession("test").save("synthetic"),
		/^Error: macOS Keychain operation failed\. Check Keychain access and try again\.$/,
	);
});

test("requires a secure destination except for local development", () => {
	assert.equal(nativeServer(`${server}/`), server);
	assert.throws(() => nativeServer("http://example.org/Monolith"), /HTTPS/);
	assert.throws(() => nativeServer(undefined), /--server/);
});

for (const authenticated of [true, false]) {
	test(`checks the native account and signs out (authenticated: ${authenticated})`, async (t) => {
		t.after(() => {
			CSRF.cookie = "";
			CSRF.isEnabled = false;
			CSRF.token = "";
		});
		let signedOut = false;
		t.mock.method(
			globalThis,
			"fetch",
			async (url: string, options: RequestInit) => {
				const headers = new Headers(options.headers);
				switch (url) {
					case `${server}/api/config`:
						return Response.json({
							availableProviders: [{ provider: "native" }],
							csrf: true,
							"X-CSRF-Token": "test-token",
						});
					case `${server}/api/auth/login`:
						assert.equal(headers.get("X-CSRF-Token"), "test-token");
						assert.equal(
							new URLSearchParams(String(options.body)).get(
								"password",
							),
							" example ",
						);
						return Response.json(true, {
							headers: { "Set-Cookie": "session=test; HttpOnly" },
						});
					case `${server}/api/auth/logins`:
						assert.equal(headers.get("cookie"), "session=test");
						return Response.json(
							authenticated ? { native: "Ada" } : {},
						);
					case `${server}/api/auth/logout/all?disableRedirect=true`:
						signedOut = true;
						return Response.json(true);
					default:
						throw new Error(`Unexpected call to ${url}`);
				}
			},
		);
		const check = verifyNativeLogin(server, "ada", " example ");
		if (authenticated) {
			assert.equal(await check, "Ada");
		} else {
			await assert.rejects(check, /did not confirm/);
		}
		assert.ok(signedOut);
	});
}
