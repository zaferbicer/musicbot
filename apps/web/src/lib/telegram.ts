export function bootTelegramMiniApp() {
  const app = window.Telegram?.WebApp;
  if (!app) return null;
  app.ready();
  app.expand();
  return app;
}
