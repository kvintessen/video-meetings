import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { hasAccessToken } from '@/lib/access-token';
import { AuthLayout } from '../../auth-layout';
import { LoginForm } from './login-form';

export const metadata: Metadata = {
  title: 'Вход — Video Meetings',
  description: 'Войдите в аккаунт Video Meetings по e-mail и паролю',
};

export default async function LoginPage() {
  // Вошедшему пользователю форма входа не нужна — у него уже есть сессия.
  if (await hasAccessToken()) {
    redirect('/');
  }

  return (
    <AuthLayout>
      <LoginForm />
    </AuthLayout>
  );
}
