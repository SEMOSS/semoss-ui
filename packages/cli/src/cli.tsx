import { render } from "ink";
import minimist from "minimist";
import React from "react";

const VERSION = "1.0.0-beta.16";

const argv = minimist(process.argv.slice(2), {
	string: ["name", "template", "profile", "server", "mode", "config"],
	boolean: [
		"dry-run",
		"all",
		"force",
		"help",
		"version",
		"native",
		"persist",
	],
	alias: {
		n: "name",
		t: "template",
		p: "profile",
		h: "help",
		v: "version",
		c: "config",
	},
	default: { profile: "default" },
});

const [command, subarg] = argv._ as string[];

function printHelp() {
	console.log(
		`
smss — SEMOSS CLI v${VERSION}

Usage:
  smss login      Authenticate with a SEMOSS server
  smss login --native --server URL [--persist]
                  Verify native login; --persist saves the session on Windows or macOS
  smss logout     Remove stored credentials
  smss whoami     Show current account
  smss projects   List your apps / projects
  smss models     List model engines you have access to
  smss databases  List database engines you have access to
  smss storage    List storage engines you have access to
  smss vectors    List vector engines you have access to
  smss link       Link this directory to an existing project
  smss init       Create a new app on the server
  smss deploy     Deploy the current directory to the server

Options:
  --profile, -p  Credential profile to use (default: "default")
  --help, -h     Show this help
  --version, -v  Show version

Examples:
  smss login --server https://my-server.com/Monolith
  smss projects
  smss models
  smss link uuid-7162672
  smss init --name "My App" --template hco
  smss deploy
  smss deploy --dry-run
    `.trim(),
	);
}

async function main() {
	if (argv.version) {
		console.log(VERSION);
		process.exit(0);
	}

	if (argv.help || !command) {
		printHelp();
		process.exit(0);
	}

	if (
		argv.persist &&
		(command !== "login" ||
			!argv.native ||
			!["win32", "darwin"].includes(process.platform))
	) {
		throw new Error(
			"--persist requires login --native on Windows or macOS.",
		);
	}
	switch (command) {
		case "login": {
			if (argv.native) {
				const { NativeLogin } = await import(
					"./commands/NativeLogin.js"
				);
				const { nativeServer } = await import("./auth/native.js");
				render(
					React.createElement(NativeLogin, {
						server: nativeServer(argv.server),
						persist: argv.persist,
						profile: argv.profile,
					}),
				);
				break;
			}
			const { Login } = await import("./commands/Login.js");
			render(
				React.createElement(Login, {
					profile: argv.profile as string,
					server: argv.server as string | undefined,
				}),
			);
			break;
		}
		case "logout": {
			const { Logout } = await import("./commands/Logout.js");
			render(
				React.createElement(Logout, {
					profile: argv.profile as string,
					all: argv.all as boolean,
				}),
			);
			break;
		}
		case "whoami": {
			const { Whoami } = await import("./commands/Whoami.js");
			render(
				React.createElement(Whoami, {
					profile: argv.profile as string,
				}),
			);
			break;
		}
		case "init": {
			const { Init } = await import("./commands/Init.js");
			render(
				React.createElement(Init, {
					name: argv.name as string | undefined,
					template: argv.template as string | undefined,
					profile: argv.profile as string,
					config: argv.config as string | undefined,
				}),
			);
			break;
		}
		case "deploy": {
			const { Deploy } = await import("./commands/Deploy.js");
			render(
				React.createElement(Deploy, {
					profile: argv.profile as string,
					config: argv.config as string | undefined,
					dryRun: argv["dry-run"] as boolean,
				}),
			);
			break;
		}
		case "link": {
			const { Link } = await import("./commands/Link.js");
			render(
				React.createElement(Link, {
					projectId: subarg ?? "",
					profile: argv.profile as string,
					config: argv.config as string | undefined,
					force: argv.force as boolean,
				}),
			);
			break;
		}
		case "projects":
		case "models":
		case "databases":
		case "storage":
		case "vectors": {
			const { Resources } = await import("./commands/Resources.js");
			render(
				React.createElement(Resources, {
					resourceType: command as
						| "projects"
						| "models"
						| "databases"
						| "storage"
						| "vectors",
					profile: argv.profile as string,
				}),
			);
			break;
		}
		default: {
			console.error(
				`Unknown command: ${command}\nRun smss --help for usage.`,
			);
			process.exit(1);
		}
	}
}

main().catch((err: unknown) => {
	console.error(err instanceof Error ? err.message : String(err));
	process.exit(1);
});
