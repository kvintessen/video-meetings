'use client';

import { Button } from '@heroui/react';
import { useTheme } from 'next-themes';

export function ThemeSwitch() {
  const { resolvedTheme, setTheme } = useTheme();

  // Подпись не зависит от текущей темы: на сервере она неизвестна,
  // и любой зависящий от неё текст ломал бы гидрацию.
  return (
    <Button
      variant="outline"
      onPress={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
    >
      Сменить тему
    </Button>
  );
}
