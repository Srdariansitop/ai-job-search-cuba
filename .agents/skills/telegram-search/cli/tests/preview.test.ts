import { describe, test, expect } from "bun:test"
import { hasPublicPreview, parseTelegramPosts } from "../src/helpers"

const preview = `
<div class="tgme_widget_message_wrap"><div class="tgme_widget_message text_not_supported_wrap js-widget_message" data-post="CuCodersJobs/1550">
<div class="tgme_widget_message_bubble"><div class="tgme_widget_message_text js-message_text" dir="auto">💼 Backend Developer<br/>Python, remoto</div>
<div class="tgme_widget_message_footer"><a class="tgme_widget_message_date" href="https://t.me/CuCodersJobs/1550"><time datetime="2026-11-27T10:00:00+00:00" class="time">10:00</time></a></div>
</div></div></div>`

describe("telegram — public preview detection", () => {
  test("recognises a channel preview with messages", () => {
    expect(hasPublicPreview(preview)).toBe(true)
  })
  test("rejects the plain t.me landing page of a group", () => {
    const landing = `<div class="tgme_page"><div class="tgme_page_title">Cuban Jobs</div><div class="tgme_page_extra">15 600 members</div></div>`
    expect(hasPublicPreview(landing)).toBe(false)
    expect(parseTelegramPosts(landing, "cubanjobs")).toHaveLength(0)
  })
})
