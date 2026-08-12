'use client';

import { RouterProvider, Toast } from '@heroui/react';
import { ThemeProvider } from 'next-themes';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';

/**
 * HeroUI v3 не требует собственного провайдера. Здесь только:
 * - переключатель темы, вешающий класс `light`/`dark` на <html>
 *   (селекторы темы HeroUI);
 * - `RouterProvider` из react-aria: без него компоненты HeroUI с `href`
 *   (Link и т.п.) делают полную перезагрузку вместо навигации Next;
 * - `Toast.Provider`: рендерит очередь тостов, вызываемых через `toast(...)`
 *   из любого клиентского компонента (например, после удаления файла).
 */
export function Providers({ children }: { children: ReactNode }) {
  const router = useRouter();

  return (
    <ThemeProvider
      attribute={['class', 'data-theme']}
      defaultTheme="system"
      enableSystem
    >
      <RouterProvider navigate={(path) => router.push(path)}>
        {children}
        <Toast.Provider />
      </RouterProvider>
    </ThemeProvider>
  );
}
