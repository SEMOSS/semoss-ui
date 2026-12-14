import { describe, expect, it } from "vitest";
import { MAIL_APPS } from "./mail-apps";

describe("mail pixels", () => {
	it("sends true flags and leaves false ones to the default", () => {
		const pixels = MAIL_APPS.microsoft.pixels;
		expect(
			pixels.listMail({
				folder: "inbox",
				limit: 25,
				search: "   ",
				unreadOnly: false,
			}),
		).toBe(
			'MicrosoftOutlookListMail(folder=["inbox"], limit=[25], includeBody=[false]);',
		);
		expect(
			pixels.listMail({ folder: "inbox", limit: 25, unreadOnly: true }),
		).toContain("unreadOnly=[true]");
	});

	it("sends the sender and the cutoff a list is narrowed to, and leaves them out otherwise", () => {
		expect(
			MAIL_APPS.microsoft.pixels.listMail({
				folder: "inbox",
				limit: 25,
				from: "ada lovelace",
				sinceDays: 30,
			}),
		).toBe(
			'MicrosoftOutlookListMail(folder=["inbox"], limit=[25], from=["<encode>ada lovelace</encode>"], sinceDays=[30], includeBody=[false]);',
		);
		expect(
			MAIL_APPS.google.pixels.listMail({
				folder: "inbox",
				limit: 25,
				from: "",
				sinceDays: undefined,
			}),
		).toBe(
			'GoogleGmailListMail(folder=["inbox"], limit=[25], includeBody=[false]);',
		);
	});

	it("sends a typed search whole, for the backend to read its fields", () => {
		expect(
			MAIL_APPS.google.pixels.listMail({
				folder: "inbox",
				limit: 25,
				search: 'from:ada "q3 plan"',
			}),
		).toContain('search=["<encode>from:ada "q3 plan"</encode>"]');
	});

	it("calls each mailbox's own reactor with the same keys", () => {
		const options = { folder: "inbox", limit: 10 };
		expect(MAIL_APPS.google.pixels.listMail(options)).toBe(
			'GoogleGmailListMail(folder=["inbox"], limit=[10], includeBody=[false]);',
		);
		expect(MAIL_APPS.microsoft.pixels.getMail("m/1")).toBe(
			'MicrosoftOutlookGetMail(id=["m/1"], includeAttachments=[true]);',
		);
		expect(MAIL_APPS.google.pixels.getMail("m/1")).toBe(
			'GoogleGmailGetMail(id=["m/1"], includeAttachments=[true]);',
		);
		expect(
			MAIL_APPS.google.pixels.downloadAttachment({
				messageId: "m",
				attachmentId: "1",
				fileName: "q3.pdf",
			}),
		).toBe(
			'GoogleGmailDownloadAttachment(id=["m"], attachmentId=["1"], fileName=["<encode>q3.pdf</encode>"]);',
		);
		expect(MAIL_APPS.google.pixels.listFolders()).toBe(
			"GoogleGmailListMailFolders(limit=[500]);",
		);
	});

	it("asks for a later batch of folders by how many came before it", () => {
		expect(MAIL_APPS.microsoft.pixels.listFolders(500)).toBe(
			"MicrosoftOutlookListMailFolders(limit=[500], offset=[500]);",
		);
		// the first batch reads as it always has, with or without a zero
		expect(MAIL_APPS.microsoft.pixels.listFolders(0)).toBe(
			MAIL_APPS.microsoft.pixels.listFolders(),
		);
	});

	it("asks for the formatted body only when a view shows it", () => {
		expect(
			MAIL_APPS.microsoft.pixels.getMail("m/1", {
				includeDisplayBody: true,
			}),
		).toBe(
			'MicrosoftOutlookGetMail(id=["m/1"], includeAttachments=[true], includeDisplayBody=[true]);',
		);
		expect(
			MAIL_APPS.google.pixels.getMail("m/1", {
				includeDisplayBody: false,
			}),
		).toBe('GoogleGmailGetMail(id=["m/1"], includeAttachments=[true]);');
	});

	it("asks for embedded pictures only along with the formatted body", () => {
		expect(
			MAIL_APPS.google.pixels.getMail("m/1", {
				includeDisplayBody: true,
				includeInlineImages: true,
			}),
		).toBe(
			'GoogleGmailGetMail(id=["m/1"], includeAttachments=[true], includeDisplayBody=[true], includeInlineImages=[true]);',
		);
		expect(
			MAIL_APPS.microsoft.pixels.getMail("m/1", {
				includeInlineImages: true,
			}),
		).toBe(
			'MicrosoftOutlookGetMail(id=["m/1"], includeAttachments=[true]);',
		);
	});

	it("passes the raw page offset to both providers, including zero", () => {
		for (const app of Object.values(MAIL_APPS)) {
			expect(
				app.pixels.listMail({ folder: "inbox", limit: 25, offset: 0 }),
			).toContain("offset=[0]");
			expect(
				app.pixels.listMail({
					folder: "inbox",
					limit: 25,
					offset: 125,
				}),
			).toContain("offset=[125]");
		}
	});

	it("writes every recipient, and leaves empty lists out", () => {
		expect(
			MAIL_APPS.google.pixels.saveDraft({
				to: ["ada@example.com", "grace@example.com"],
				cc: [],
				bcc: [],
				subject: "Q3",
				body: "See you there; bring notes.",
				attachments: ["notes.pdf"],
			}),
		).toBe(
			'GoogleGmailSaveDraft(to=["ada@example.com", "grace@example.com"], subject=["<encode>Q3</encode>"], body=["<encode>See you there; bring notes.</encode>"], attachments=["notes.pdf"]);',
		);
		expect(
			MAIL_APPS.microsoft.pixels.sendMail({
				to: ["ada@example.com"],
				cc: ["grace@example.com"],
				bcc: [],
				html: true,
				attachments: [],
			}),
		).toBe(
			'MicrosoftOutlookSendMail(to=["ada@example.com"], cc=["grace@example.com"], html=[true]);',
		);
	});

	it("says whether a reply or forward is a draft, and sends replaced recipients only when told to", () => {
		const reply = {
			id: "m",
			body: "Thanks",
			replyAll: false,
			to: ["ada@example.com"],
			cc: [],
			asDraft: true,
			attachments: [],
		};
		expect(MAIL_APPS.microsoft.pixels.replyMail(reply)).toBe(
			'MicrosoftOutlookReplyMail(id=["m"], body=["<encode>Thanks</encode>"], replyAll=[false], asDraft=[true]);',
		);
		expect(
			MAIL_APPS.microsoft.pixels.replyMail({
				...reply,
				overrideRecipients: true,
			}),
		).toContain('overrideRecipients=[true], to=["ada@example.com"]');
		expect(
			MAIL_APPS.google.pixels.forwardMail({
				id: "m",
				to: ["ada@example.com"],
				asDraft: false,
				attachments: [],
			}),
		).toBe(
			'GoogleGmailForwardMail(id=["m"], to=["ada@example.com"], asDraft=[false]);',
		);
	});
});
