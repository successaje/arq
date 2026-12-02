/**
 * The preview people review before witnessing, and that a checker sees next to
 * the verdict. For HTML-only mail it must read like the message, not like markup.
 */
import { describe, expect, it } from "vitest";
import { summarizeEmail } from "../src/email.js";

const htmlOnly = (body: string) =>
  new TextEncoder().encode(
    [
      "From: HR <hr@acme-demo.test>",
      "To: you@example.test",
      "Subject: Your offer letter",
      "MIME-Version: 1.0",
      "Content-Type: text/html; charset=utf-8",
      "",
      body,
    ].join("\r\n"),
  );

const preview = async (body: string) => (await summarizeEmail(htmlOnly(body))).preview;

describe("summarizeEmail on HTML-only mail", () => {
  it("decodes character references once, so escaped markup stays text", async () => {
    expect(await preview("<p>Write &amp;lt;b&amp;gt; for bold. Tom &amp; Jerry</p>")).toBe("Write &lt;b&gt; for bold. Tom & Jerry");
  });

  it("decodes numeric and common named references", async () => {
    expect(await preview("<p>We&rsquo;re glad you&#39;re joining &#x2014; &pound;140,000 &quot;base&quot; &copy; 2026</p>")).toBe(
      "We’re glad you're joining — £140,000 \"base\" © 2026",
    );
  });

  it("puts block elements on their own lines and drops head, style, script and comments", async () => {
    const body = [
      "<html><head><title>Offer</title><style>p { color: red }</style></head><body>",
      "  <div>Dear Sam,</div>",
      "  <div>Remote work is",
      "    approved.</div><script>track()</script><!-- tracking pixel -->",
      "  <p>Salary: 140,000.</p><p>HR</p>",
      "</body></html>",
    ].join("\r\n");
    expect(await preview(body)).toBe("Dear Sam,\nRemote work is approved.\nSalary: 140,000.\n\nHR");
  });

  it("leaves unknown or invalid references as written", async () => {
    expect(await preview("<p>&notanentity; &#0; AT&T &bogus;</p>")).toBe("&notanentity; &#0; AT&T &bogus;");
  });

  it("keeps the subject and sender", async () => {
    const s = await summarizeEmail(htmlOnly("<p>Hello</p>"));
    expect(s.subject).toBe("Your offer letter");
    expect(s.from).toEqual({ name: "HR", address: "hr@acme-demo.test" });
  });
});
