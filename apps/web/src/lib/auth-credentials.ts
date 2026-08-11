/**
 * Правила валидации учётных данных. Повторяют `AuthCredentialsDto` бэкенда
 * (`apps/api/src/auth/dto/auth-credentials.dto.ts`), чтобы пользователь видел
 * ошибку до отправки формы. Сервер всё равно проверяет всё заново — это
 * подсказка в UI, а не замена серверной валидации.
 */

export const PASSWORD_MIN_LENGTH = 8;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Бэкенд приводит e-mail к нижнему регистру и обрезает пробелы — делаем так же. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Возвращает текст ошибки или `null`, если значение валидно.
 *
 * Пустое поле и поле с опечаткой — разные ошибки: «e-mail должен быть
 * валидным» в ответ на пустое поле не говорит, что от пользователя нужно.
 */
export function validateEmail(email: string): string | null {
  const normalized = normalizeEmail(email);

  if (!normalized) {
    return 'Введите e-mail';
  }

  return EMAIL_PATTERN.test(normalized) ? null : 'E-mail должен быть валидным';
}

/**
 * Возвращает текст ошибки или `null`, если значение валидно.
 *
 * `emptyMessage` различается для регистрации («Придумайте пароль» — пароля
 * ещё не существует) и входа («Введите пароль» — он уже есть у пользователя).
 */
export function validatePassword(
  password: string,
  emptyMessage = 'Придумайте пароль',
): string | null {
  if (!password) {
    return emptyMessage;
  }

  return password.length >= PASSWORD_MIN_LENGTH
    ? null
    : `Пароль должен быть не короче ${PASSWORD_MIN_LENGTH} символов`;
}

/**
 * Возвращает текст ошибки или `null`, если подтверждение совпадает с паролем.
 * Повторяет проверку `RegisterCredentialsDto` бэкенда (`confirmPassword`).
 */
export function validatePasswordConfirmation(
  password: string,
  confirmPassword: string,
): string | null {
  if (!confirmPassword) {
    return 'Повторите пароль';
  }

  return confirmPassword === password ? null : 'Пароли должны совпадать';
}
