'use server';

import { storeAccessToken } from '@/lib/access-token';
import { apiPost } from '@/lib/api';
import {
  normalizeEmail,
  validateEmail,
  validatePassword,
  validatePasswordConfirmation,
} from '@/lib/auth-credentials';

/** `ConflictException` бэкенда при повторной регистрации того же e-mail. */
const HTTP_CONFLICT = 409;

const EMAIL_TAKEN_MESSAGE = 'Этот e-mail уже занят — укажите другой.';

/** Ответ `POST /auth/register` — см. `AuthResponse` в apps/api. */
interface AuthResponse {
  accessToken: string;
}

export interface RegisterState {
  status: 'idle' | 'error' | 'success';
  /** Ошибка, не привязанная к полю: занятый e-mail, недоступный бэкенд. */
  message?: string;
  fieldErrors?: {
    email?: string;
    password?: string;
    confirmPassword?: string;
  };
  /** Введённый e-mail: подставляем обратно в форму и в сообщение об успехе. */
  email?: string;
}

export async function registerAction(
  _prevState: RegisterState,
  formData: FormData,
): Promise<RegisterState> {
  const email = normalizeEmail(String(formData.get('email') ?? ''));
  const password = String(formData.get('password') ?? '');
  const confirmPassword = String(formData.get('confirmPassword') ?? '');

  const emailError = validateEmail(email);
  const passwordError = validatePassword(password);
  const confirmPasswordError = validatePasswordConfirmation(
    password,
    confirmPassword,
  );

  if (emailError || passwordError || confirmPasswordError) {
    return {
      status: 'error',
      email,
      fieldErrors: {
        email: emailError ?? undefined,
        password: passwordError ?? undefined,
        confirmPassword: confirmPasswordError ?? undefined,
      },
    };
  }

  const result = await apiPost<AuthResponse>('/auth/register', {
    email,
    password,
    confirmPassword,
  });

  // Занятый e-mail (409) — проблема конкретного поля, а не всей формы: ошибка
  // должна стоять под ним и подсказывать, что делать дальше, иначе сообщение
  // «пользователь уже существует» наверху формы оставляет пользователя в тупике.
  if (!result.ok && result.status === HTTP_CONFLICT) {
    return {
      status: 'error',
      email,
      fieldErrors: { email: EMAIL_TAKEN_MESSAGE },
    };
  }

  if (!result.ok) {
    return { status: 'error', email, message: result.message };
  }

  await storeAccessToken(result.data.accessToken);

  return { status: 'success', email };
}
