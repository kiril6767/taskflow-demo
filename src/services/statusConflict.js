// Записи з роботи № 12 містять лише текст причини без коду відповіді.
const legacyConflict = 'Статус змінився в іншій вкладці.';

export function isStatusConflict(edit) {
  if (edit.issueStatus === undefined) {
    return edit.issue === legacyConflict;
  }

  return edit.issueStatus === 409;
}
