# Telegram Public Channel URL Reference

- **Base URL**: `https://t.me/s/<channel_name>`
- **DOM Structure**:
  - Each message container: `.tgme_widget_message`
  - Message ID / URL: `.tgme_widget_message[data-post]` (e.g. `CuCodersJobs/1234`) -> permanent link: `https://t.me/<data-post>`
  - Message text: `.tgme_widget_message_text`
  - Publication date: `.tgme_widget_message_date time[datetime]` (ISO 8601 format string)
  - Author / Sender (if group/channel signature): `.tgme_widget_message_from_author`
