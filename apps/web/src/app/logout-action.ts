'use server';

import { redirect } from 'next/navigation';
import { clearAccessToken } from '@/lib/access-token';

export async function logoutAction(): Promise<void> {
  await clearAccessToken();
  redirect('/');
}
