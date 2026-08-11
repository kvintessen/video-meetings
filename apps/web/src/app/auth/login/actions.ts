'use server';

import { redirect } from 'next/navigation';
import { storeAccessToken } from '@/lib/access-token';
import { apiPost } from '@/lib/api';
import {
  normalizeEmail,
  validateEmail,
  validatePassword,
} from '@/lib/auth-credentials';

/** Ответ `POST /auth/login` — см. `AuthResponse` в apps/api. */
interface AuthResponse {
  accessToken: string;
}

export interface LoginState {
  status: 'idle' | 'error';
  /**
   * Бэкенд намеренно не различает неверный пароль и незнакомый e-mail
   * (`401` с одним и тем же текстом) — ошибка всегда общая для формы,
   * не привязана к конкретному полю.
   */
  message?: string;
  fieldErrors?: {
    email?: string;
    password?: string;
  };
  /** Введённый e-mail: подставляем обратно в форму после ошибки. */
  email?: string;
}

export async function loginAction(
  _prevState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = normalizeEmail(String(formData.get('email') ?? ''));
  const password = String(formData.get('password') ?? '');

  const emailError = validateEmail(email);
  const passwordError = validatePassword(password, 'Введите пароль');

  if (emailError || passwordError) {
    return {
      status: 'error',
      email,
      fieldErrors: {
        email: emailError ?? undefined,
        password: passwordError ?? undefined,
      },
    };
  }

  const result = await apiPost<AuthResponse>('/auth/login', {
    email,
    password,
  });

  if (!result.ok) {
    return { status: 'error', email, message: result.message };
  }

  await storeAccessToken(result.data.accessToken);

  redirect('/');
}
