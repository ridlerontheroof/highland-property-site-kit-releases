/** Fictional settings for tests. Import this first, before any module that reads the environment. */
Object.assign(process.env, {
  NODE_ENV: "test",
  LOG_LEVEL: "silent",
  APPFOLIO_CLIENT_ID: "fixture-id",
  APPFOLIO_CLIENT_SECRET: "fixture-secret",
  APPFOLIO_DATABASE: "fixture",
  APPFOLIO_PROPERTY_NAME: "Fixture Property",
  APPFOLIO_LEAD_SOURCE_DEFAULT: "Website (FixtureProperty)",
  PROPERTY_NAME: "Fixture Property",
  PROPERTY_TIMEZONE: "America/Chicago",
  SITE_URL: "https://www.example.invalid",
  INDEXNOW_KEY: "fixture",
  GMAIL_SMTP_USER: "sender@example.invalid",
  LEASING_INBOX_EMAIL: "leasing@example.invalid",
  SEED_ALERT_EMAIL: "ops@example.invalid",
});
export {};
