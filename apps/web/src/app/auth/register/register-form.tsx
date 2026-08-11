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
import { useRouter } from 'next/navigation';
import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  PASSWORD_MIN_LENGTH,
  validateEmail,
  validatePassword,
  validatePasswordConfirmation,
} from '@/lib/auth-credentials';
import { registerAction, type RegisterState } from './actions';
import {
  CheckIcon,
  EnvelopeIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
} from '../../icons';

interface FieldErrors {
  email?: string;
  password?: string;
  confirmPassword?: string;
}

const INITIAL_STATE: RegisterState = { status: 'idle' };
const NO_ERRORS: FieldErrors = {};

export function RegisterForm() {
  const [state, formAction, isSubmitting] = useActionState(
    registerAction,
    INITIAL_STATE,
  );
  // Поля контролируемые: после server action React сбрасывает форму, и
  // введённое иначе пропадает вместе с ошибкой — например, верный пароль
  // при ответе «e-mail уже занят».
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  // Ошибки полей — одно состояние на клиентскую проверку и на ответ сервера,
  // чтобы правка поля гасила ошибку независимо от того, кто её выставил.
  const [errors, setErrors] = useState<FieldErrors>(NO_ERRORS);
  const [handledState, setHandledState] = useState<RegisterState>(state);
  const [isPasswordVisible, setPasswordVisible] = useState(false);
  const [isConfirmPasswordVisible, setConfirmPasswordVisible] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);

  // Пришёл новый ответ сервера — пересобираем ошибки прямо в рендере
  // (React рекомендует это вместо useEffect + setState).
  if (handledState !== state) {
    setHandledState(state);
    setErrors(state.fieldErrors ?? NO_ERRORS);
  }

  // Ошибка от сервера: уводим фокус туда, где её нужно исправлять. Без этого
  // он остаётся на кнопке, а сообщение под полем скринридеру не зачитывается.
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

  if (state.status === 'success') {
    return <RegistrationSuccess email={state.email} />;
  }

  // Форма с validationBehavior="aria" не проверяется браузером (react-aria
  // ставит noValidate), поэтому проверяем сами: иначе заведомо невалидные
  // данные ушли бы на сервер.
  //
  // Действие вызываем вручную, а не через `action={formAction}`: в этом случае
  // React после ответа сбрасывает форму, react-aria следом обнуляет
  // контролируемые поля — и набранный пароль пропадал бы вместе с ошибкой
  // «e-mail уже занят». Цена — форма перестаёт работать без JS.
  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nextErrors: FieldErrors = {
      email: validateEmail(email) ?? undefined,
      password: validatePassword(password) ?? undefined,
      confirmPassword:
        validatePasswordConfirmation(password, confirmPassword) ?? undefined,
    };

    setErrors(nextErrors);

    if (nextErrors.email || nextErrors.password || nextErrors.confirmPassword) {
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
          Создать аккаунт
        </h1>
        <p className="text-sm text-muted">
          Введите e-mail и пароль — этого достаточно, чтобы начать.
        </p>
      </header>

      <Form
        ref={formRef}
        className="flex flex-col gap-5"
        validationBehavior="aria"
        onSubmit={handleSubmit}
      >
        {/* Контейнер живёт в разметке постоянно и прячется пустым: role="alert"
            срабатывает на появление текста внутри уже существующего узла.
            Фокус сюда переводится программно, Tab'ом контейнер недостижим —
            кольцо фокуса ему не нужно, о проблеме говорит само сообщение. */}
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
                <Alert.Title>Не удалось зарегистрироваться</Alert.Title>
                <Alert.Description>{state.message}</Alert.Description>
              </Alert.Content>
            </Alert>
          ) : null}
        </div>

        {/* Подпись под полем есть всегда: при ошибке HeroUI прячет Description
            и показывает FieldError на его месте, поэтому строка сообщения
            занимает высоту постоянно и форма не дёргается. */}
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
          <Description>Понадобится для входа в аккаунт</Description>
          <FieldError>{errors.email}</FieldError>
        </TextField>

        <TextField
          isRequired
          fullWidth
          autoComplete="new-password"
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
            <InputGroup.Input placeholder="Придумайте пароль" />
            {/* Кнопка занимает суффикс целиком: сама по себе она 36×36 и не
                дотягивает до тач-таргета в 44px. */}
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
          <Description>Не короче {PASSWORD_MIN_LENGTH} символов</Description>
          <FieldError>{errors.password}</FieldError>
        </TextField>

        <TextField
          isRequired
          fullWidth
          autoComplete="new-password"
          isInvalid={Boolean(errors.confirmPassword)}
          name="confirmPassword"
          type={isConfirmPasswordVisible ? 'text' : 'password'}
          value={confirmPassword}
          onChange={(value) => {
            setConfirmPassword(value);
            setErrors((current) => ({
              ...current,
              confirmPassword: undefined,
            }));
          }}
        >
          <Label>Подтвердите пароль</Label>
          <InputGroup>
            <InputGroup.Prefix>
              <LockIcon className="size-4 text-muted" />
            </InputGroup.Prefix>
            <InputGroup.Input placeholder="Повторите пароль" />
            <InputGroup.Suffix className="p-0">
              <Button
                isIconOnly
                aria-label={
                  isConfirmPasswordVisible ? 'Скрыть пароль' : 'Показать пароль'
                }
                className="h-full w-11 rounded-s-none md:w-10"
                size="sm"
                variant="ghost"
                onPress={() => setConfirmPasswordVisible((visible) => !visible)}
              >
                {isConfirmPasswordVisible ? <EyeOffIcon /> : <EyeIcon />}
              </Button>
            </InputGroup.Suffix>
          </InputGroup>
          <Description>Введите тот же пароль ещё раз</Description>
          <FieldError>{errors.confirmPassword}</FieldError>
        </TextField>

        <Button fullWidth isPending={isSubmitting} size="lg" type="submit">
          {({ isPending }) => (
            <>
              {isPending ? <Spinner color="current" size="sm" /> : null}
              {isPending ? 'Создаём аккаунт…' : 'Создать аккаунт'}
            </>
          )}
        </Button>

        <p className="text-center text-sm text-muted">
          Уже есть аккаунт? <Link href="/auth/login">Войти</Link>
        </p>

        <p className="text-center text-xs text-muted">
          Регистрируясь, вы соглашаетесь с условиями использования сервиса.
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
  const name = errors.email
    ? 'email'
    : errors.password
      ? 'password'
      : errors.confirmPassword
        ? 'confirmPassword'
        : null;

  if (name) {
    form?.querySelector<HTMLInputElement>(`[name="${name}"]`)?.focus();
    return;
  }

  alert?.focus();
}

function RegistrationSuccess({ email }: { email?: string }) {
  const router = useRouter();
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Форма исчезла, а фокус остался бы на body — переносим его на заголовок
  // нового состояния, иначе о смене экрана узнают только зрячие.
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <div className="flex flex-col items-center gap-5 py-4 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-success-soft text-success">
        <CheckIcon className="size-7" />
      </span>
      <div className="flex flex-col gap-1.5">
        <h1
          ref={headingRef}
          className="text-2xl font-semibold tracking-tight sm:text-3xl"
          tabIndex={-1}
        >
          Аккаунт создан
        </h1>
        <p className="text-sm text-muted">
          {email ? (
            <>
              Вы вошли как{' '}
              <span className="font-medium text-foreground">{email}</span>.
            </>
          ) : (
            'Вы вошли в систему.'
          )}
        </p>
      </div>
      <Button fullWidth onPress={() => router.push('/')}>
        Перейти на главную
      </Button>
    </div>
  );
}
