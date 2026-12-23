import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BRAND } from '../../config/brand';
import { authApi } from '../authApi';
import { useAuth } from '../AuthContext';
import { AuthLayout } from '../components/AuthLayout';
import { PasswordInput } from '../components/PasswordInput';
import { Spinner } from '../components/Spinner';
import { validateResetPassword } from '../validation';

const INVALID_LINK_MESSAGE = 'This reset link is invalid, already used, or has expired.';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { clearUser } = useAuth();

  const token = (searchParams.get('token') || '').trim();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isTokenInvalid, setIsTokenInvalid] = useState(!token);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    document.title = `Reset password — ${BRAND.name}`;
  }, []);

  useEffect(() => {
    if (!token) {
      setIsTokenInvalid(true);
    }
  }, [token]);

  useEffect(() => {
    if (!isSuccess) {
      return undefined;
    }

    const timer = setTimeout(() => {
      navigate('/login', {
        replace: true,
        state: {
          passwordResetMessage: 'Password reset successful. Please log in with your new password.',
        },
      });
    }, 1800);

    return () => clearTimeout(timer);
  }, [isSuccess, navigate]);

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');

    const errors = validateResetPassword({ password, confirmPassword });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      await authApi.resetPassword({ token, password, confirmPassword });
      clearUser();
      setIsSuccess(true);
    } catch (err) {
      const message = err?.message || 'Unable to reset your password. Please try again.';
      if (err?.status === 400 && /invalid|used|expired/i.test(message)) {
        setFormError(message);
        setIsTokenInvalid(true);
      } else {
        setFormError(message);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isSuccess) {
    return (
      <AuthLayout
        title="Password updated"
        subtitle="Redirecting you to the login page..."
        success="Your password has been reset and all previous sessions have been signed out."
        footer={
          <Link className="auth-link" to="/login">
            Go to Login
          </Link>
        }
      >
        <div className="auth-state-actions">
          <Link
            className="btn btn-primary btn-link"
            to="/login"
            state={{
              passwordResetMessage:
                'Password reset successful. Please log in with your new password.',
            }}
          >
            Continue to Login
          </Link>
        </div>
      </AuthLayout>
    );
  }

  if (isTokenInvalid) {
    return (
      <AuthLayout
        title="Reset link unavailable"
        subtitle="For your security, reset links expire after 15 minutes and can only be used once."
        error={formError || INVALID_LINK_MESSAGE}
        footer={
          <>
            Remember your password?{' '}
            <Link className="auth-link" to="/login">
              Back to login
            </Link>
          </>
        }
      >
        <div className="auth-state-actions">
          <Link className="btn btn-primary btn-link" to="/forgot-password">
            Send a new reset link
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Reset password"
      subtitle="Choose a new password for your account."
      error={formError}
      footer={
        <>
          Need a different link?{' '}
          <Link className="auth-link" to="/forgot-password">
            Request a new reset link
          </Link>
        </>
      }
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <PasswordInput
          id="reset-password"
          label="New password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (fieldErrors.password) {
              setFieldErrors((prev) => ({ ...prev, password: '' }));
            }
          }}
          placeholder="At least 8 characters"
          autoComplete="new-password"
          hint="Must be at least 8 characters long."
          error={fieldErrors.password}
          disabled={isSubmitting}
        />

        <PasswordInput
          id="reset-confirm-password"
          label="Confirm password"
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            if (fieldErrors.confirmPassword) {
              setFieldErrors((prev) => ({ ...prev, confirmPassword: '' }));
            }
          }}
          placeholder="Re-enter your new password"
          autoComplete="new-password"
          error={fieldErrors.confirmPassword}
          disabled={isSubmitting}
        />

        <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Spinner />
              <span>Resetting password...</span>
            </>
          ) : (
            'Reset password'
          )}
        </button>
      </form>
    </AuthLayout>
  );
}
