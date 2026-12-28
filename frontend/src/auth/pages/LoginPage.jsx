import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BRAND } from '../../config/brand';
import { useAuth } from '../AuthContext';
import { AuthLayout } from '../components/AuthLayout';
import { PasswordInput } from '../components/PasswordInput';
import { Spinner } from '../components/Spinner';
import { getDefaultRouteForRole } from '../roles';
import { validateLogin } from '../validation';

export function LoginPage() {
  const { login, sessionError } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [noticeMessage, setNoticeMessage] = useState(location.state?.passwordResetMessage || '');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    document.title = `Log in — ${BRAND.name}`;
  }, []);

  useEffect(() => {
    if (location.state?.passwordResetMessage) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');
    setNoticeMessage('');

    const errors = validateLogin({ email, password });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      const loggedInUser = await login({ email: email.trim(), password });
      navigate(getDefaultRouteForRole(loggedInUser?.role), { replace: true });
    } catch (err) {
      setFormError(err?.message || 'Unable to log in. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle={BRAND.tagline}
      error={formError || sessionError}
      success={!formError && !sessionError ? noticeMessage : ''}
      footer={
        <>
          New here?{' '}
          <Link className="auth-link" to="/signup">
            Create new account
          </Link>
        </>
      }
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label className="field-label" htmlFor="login-email">
            Email
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            className={`input${fieldErrors.email ? ' input-invalid' : ''}`}
            placeholder="you@example.com"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) {
                setFieldErrors((prev) => ({ ...prev, email: '' }));
              }
            }}
            disabled={isSubmitting}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
          />
          {fieldErrors.email ? (
            <p id="login-email-error" className="field-error" role="alert">
              {fieldErrors.email}
            </p>
          ) : null}
        </div>

        <PasswordInput
          id="login-password"
          label="Password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (fieldErrors.password) {
              setFieldErrors((prev) => ({ ...prev, password: '' }));
            }
          }}
          placeholder="Enter your password"
          autoComplete="current-password"
          error={fieldErrors.password}
          disabled={isSubmitting}
        />

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '-10px' }}>
          <Link className="field-inline-link" to="/forgot-password">
            Forgot password?
          </Link>
        </div>

        <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Spinner />
              <span>Logging in...</span>
            </>
          ) : (
            'Login'
          )}
        </button>
      </form>
    </AuthLayout>
  );
}
