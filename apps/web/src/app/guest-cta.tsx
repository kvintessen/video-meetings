'use client';

import { Button } from '@heroui/react';
import { useRouter } from 'next/navigation';

/**
 * HeroUI `Button` рендерит `<button>` и не умеет `href` (в отличие от `Link`),
 * поэтому переход по кнопке делаем через роутер — тот же приём, что и в
 * `RegistrationSuccess` (`register/register-form.tsx`).
 */
export function GuestCallToActions() {
  const router = useRouter();

  return (
    <>
      <Button variant="primary" onPress={() => router.push('/auth/login')}>
        Войти
      </Button>
      <Button variant="outline" onPress={() => router.push('/auth/register')}>
        Зарегистрироваться
      </Button>
    </>
  );
}
