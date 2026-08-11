import { Button, Card, Chip, Link } from '@heroui/react';
import { ThemeSwitch } from './theme-switch';

export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <Card.Header>
          <Card.Title>Video Meetings</Card.Title>
          <Card.Description>
            Фронтенд на Next.js с подключённым HeroUI v3.
          </Card.Description>
        </Card.Header>
        <Card.Content className="flex flex-col items-start gap-3">
          <Chip color="accent">HeroUI v3</Chip>
          <p className="text-sm text-muted">
            Нет аккаунта? <Link href="/register">Зарегистрируйтесь</Link> —
            нужны только e-mail и пароль.
          </p>
        </Card.Content>
        <Card.Footer className="gap-2">
          <Button variant="primary">Создать встречу</Button>
          <ThemeSwitch />
        </Card.Footer>
      </Card>
    </main>
  );
}
