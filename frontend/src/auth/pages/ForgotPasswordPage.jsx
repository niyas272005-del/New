import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BRAND } from '../../config/brand';
import { authApi } from '../authApi';
import { AuthLayout } from '../components/AuthLayout';
import { Spinner } from '../components/Spinner';
import { validateForgotPassword } from '../validation';

const DEFAULT_SUCCESS_MESSAGE = 'If this email is registered, a reset link has been sent.';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    document.title = `Forgot password — ${BRAND.name}`;
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');
    setSuccessMessage('');

    const errors = validateForgotPassword({ email });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      const data = await authApi.forgotPassword({ email: email.trim() });
      setSuccessMessage(data?.message || DEFAULT_SUCCESS_MESSAGE);
    } catch (err) {
      setFormError(err?.message || 'Unable to process your request. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Forgot password"
      subtitle="Enter your email address and we'll send you a link to reset your password."
      error={formError}
      success={successMessage}
      footer={
        <>
          Remember your password?{' '}
          <Link className="auth-link" to="/login">
            Back to login
          </Link>
        </>
      }
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label className="field-label" htmlFor="forgot-email">
            Email
          </label>
          <input
            id="forgot-email"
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
            aria-describedby={fieldErrors.email ? 'forgot-email-error' : undefined}
          />
          {fieldErrors.email ? (
            <p id="forgot-email-error" className="field-error" role="alert">
              {fieldErrors.email}
            </p>
          ) : null}
        </div>

        <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Spinner />
              <span>Sending reset link...</span>
            </>
          ) : (
            'Send reset link'
          )}
        </button>
      </form>
    </AuthLayout>
  );
}
