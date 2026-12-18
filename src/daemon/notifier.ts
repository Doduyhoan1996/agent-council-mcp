import notifier from "node-notifier";

export function notifyUser(title: string, message: string, enabled = true): void {
  if (!enabled) return;
  try {
    notifier.notify({
      title,
      message,
      sound: true,
    });
  } catch {
    // Non-fatal if OS notification daemon is unavailable
  }
}
