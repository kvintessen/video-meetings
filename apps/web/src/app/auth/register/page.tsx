import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { hasAccessToken } from '@/lib/access-token';
import { AuthLayout } from '../../auth-layout';
import { RegisterForm } from './register-form';

export const metadata: Metadata = {
  title: 'Регистрация — Video Meetings',
  description: 'Создайте аккаунт Video Meetings по e-mail и паролю',
};

export default async function RegisterPage() {
  // Вошедшему пользователю форма регистрации не нужна — она бы предлагала
  // завести второй аккаунт поверх текущей сессии.
  if (await hasAccessToken()) {
    redirect('/');
  }

  return (
    <AuthLayout>
      <RegisterForm />
    </AuthLayout>
  );
}
