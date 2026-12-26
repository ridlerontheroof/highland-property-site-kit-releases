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
// These tests run on real sites too. They must never reach a real database, mail server or AppFolio stand-in.
for (const name of ["DATABASE_URL", "REPLIT_DEPLOYMENT", "APPFOLIO_STANDIN", "MAIL_STANDIN_SMTP", "KIT_ACCEPTANCE_MODE", "AVAILABILITY_FIXTURE_PATH", "WEB_SERVER_KEY", "KIT_TEST_RUN", "SITE_MODE", "PUBLIC_PROSPECT_DAILY_MAX", "PUBLIC_BOOKING_DAILY_MAX"]) delete process.env[name];
export {};
