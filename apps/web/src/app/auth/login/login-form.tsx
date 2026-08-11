'use client';

import {
  Alert,
  Button,
  Description,
  FieldError,
  Form,
  InputGroup,
  Label,
  Link,
  Spinner,
  TextField,
} from '@heroui/react';
import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
} from 'react';
import { validateEmail, validatePassword } from '@/lib/auth-credentials';
import { EnvelopeIcon, EyeIcon, EyeOffIcon, LockIcon } from '../../icons';
import { loginAction, type LoginState } from './actions';

interface FieldErrors {
  email?: string;
  password?: string;
}

const INITIAL_STATE: LoginState = { status: 'idle' };
const NO_ERRORS: FieldErrors = {};

export function LoginForm() {
  const [state, formAction, isSubmitting] = useActionState(
    loginAction,
    INITIAL_STATE,
  );
  // Поля контролируемые по той же причине, что и в форме регистрации: после
  // ответа сервера с ошибкой React иначе сбросил бы введённые значения.
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>(NO_ERRORS);
  const [handledState, setHandledState] = useState<LoginState>(state);
  const [isPasswordVisible, setPasswordVisible] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);

  if (handledState !== state) {
    setHandledState(state);
    setErrors(state.fieldErrors ?? NO_ERRORS);
  }

  useEffect(() => {
    if (state.status !== 'error') {
      return;
    }

    focusFirstError(
      formRef.current,
      state.fieldErrors ?? NO_ERRORS,
      alertRef.current,
    );
  }, [state]);

  // Форма с validationBehavior="aria" не проверяется браузером (react-aria
  // ставит noValidate), поэтому проверяем сами перед отправкой.
  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nextErrors: FieldErrors = {
      email: validateEmail(email) ?? undefined,
      password: validatePassword(password, 'Введите пароль') ?? undefined,
    };

    setErrors(nextErrors);

    if (nextErrors.email || nextErrors.password) {
      focusFirstError(event.currentTarget, nextErrors, null);
      return;
    }

    const formData = new FormData(event.currentTarget);

    startTransition(() => formAction(formData));
  };

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Войти в аккаунт
        </h1>
        <p className="text-sm text-muted">
          Введите e-mail и пароль от вашего аккаунта Video Meetings.
        </p>
      </header>

      <Form
        ref={formRef}
        className="flex flex-col gap-5"
        validationBehavior="aria"
        onSubmit={handleSubmit}
      >
        {/* Тот же паттерн постоянного контейнера, что и в форме регистрации:
            role="alert" срабатывает на появление текста внутри уже
            существующего узла, фокус переводится сюда программно. */}
        <div
          ref={alertRef}
          className="empty:hidden focus:outline-none"
          role="alert"
          tabIndex={-1}
        >
          {!isSubmitting && state.message ? (
            <Alert status="danger">
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Title>Не удалось войти</Alert.Title>
                <Alert.Description>{state.message}</Alert.Description>
              </Alert.Content>
            </Alert>
          ) : null}
        </div>

        <TextField
          autoFocus
          isRequired
          fullWidth
          autoComplete="email"
          isInvalid={Boolean(errors.email)}
          name="email"
          type="email"
          value={email}
          onChange={(value) => {
            setEmail(value);
            setErrors((current) => ({ ...current, email: undefined }));
          }}
        >
          <Label>E-mail</Label>
          <InputGroup>
            <InputGroup.Prefix>
              <EnvelopeIcon className="size-4 text-muted" />
            </InputGroup.Prefix>
            <InputGroup.Input placeholder="you@example.com" />
          </InputGroup>
          <Description>Тот же e-mail, что при регистрации</Description>
          <FieldError>{errors.email}</FieldError>
        </TextField>

        <TextField
          isRequired
          fullWidth
          autoComplete="current-password"
          isInvalid={Boolean(errors.password)}
          name="password"
          type={isPasswordVisible ? 'text' : 'password'}
          value={password}
          onChange={(value) => {
            setPassword(value);
            setErrors((current) => ({ ...current, password: undefined }));
          }}
        >
          <Label>Пароль</Label>
          <InputGroup>
            <InputGroup.Prefix>
              <LockIcon className="size-4 text-muted" />
            </InputGroup.Prefix>
            <InputGroup.Input placeholder="Введите пароль" />
            <InputGroup.Suffix className="p-0">
              <Button
                isIconOnly
                aria-label={
                  isPasswordVisible ? 'Скрыть пароль' : 'Показать пароль'
                }
                className="h-full w-11 rounded-s-none md:w-10"
                size="sm"
                variant="ghost"
                onPress={() => setPasswordVisible((visible) => !visible)}
              >
                {isPasswordVisible ? <EyeOffIcon /> : <EyeIcon />}
              </Button>
            </InputGroup.Suffix>
          </InputGroup>
          <Description>Регистр важен</Description>
          <FieldError>{errors.password}</FieldError>
        </TextField>

        <Button fullWidth isPending={isSubmitting} size="lg" type="submit">
          {({ isPending }) => (
            <>
              {isPending ? <Spinner color="current" size="sm" /> : null}
              {isPending ? 'Входим…' : 'Войти'}
            </>
          )}
        </Button>

        <p className="text-center text-sm text-muted">
          Нет аккаунта? <Link href="/auth/register">Зарегистрируйтесь</Link>
        </p>
      </Form>
    </div>
  );
}

/** Фокус на первом поле с ошибкой, а для ошибки всей формы — на сообщении. */
function focusFirstError(
  form: HTMLFormElement | null,
  errors: FieldErrors,
  alert: HTMLElement | null,
) {
  const name = errors.email ? 'email' : errors.password ? 'password' : null;

  if (name) {
    form?.querySelector<HTMLInputElement>(`[name="${name}"]`)?.focus();
    return;
  }

  alert?.focus();
}
