'use client';

import { RouterProvider } from '@heroui/react';
import { ThemeProvider } from 'next-themes';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';

/**
 * HeroUI v3 не требует собственного провайдера. Здесь только:
 * - переключатель темы, вешающий класс `light`/`dark` на <html>
 *   (селекторы темы HeroUI);
 * - `RouterProvider` из react-aria: без него компоненты HeroUI с `href`
 *   (Link и т.п.) делают полную перезагрузку вместо навигации Next.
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
      </RouterProvider>
    </ThemeProvider>
  );
}
