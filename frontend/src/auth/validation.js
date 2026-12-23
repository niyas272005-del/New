const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateLogin({ email, password }) {
  const fieldErrors = {};
  const trimmedEmail = email.trim();

  if (!trimmedEmail) {
    fieldErrors.email = 'Please enter your email address.';
  } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
    fieldErrors.email = 'Please enter a valid email address.';
  }

  if (!password) {
    fieldErrors.password = 'Please enter your password.';
  }

  return fieldErrors;
}

export function validateSignup({ name, email, password, confirmPassword }) {
  const fieldErrors = {};
  const trimmedName = name.trim();
  const trimmedEmail = email.trim();

  if (!trimmedName) {
    fieldErrors.name = 'Please enter your name.';
  } else if (trimmedName.length > 80) {
    fieldErrors.name = 'Name must be 80 characters or fewer.';
  }

  if (!trimmedEmail) {
    fieldErrors.email = 'Please enter your email address.';
  } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
    fieldErrors.email = 'Please enter a valid email address.';
  }

  if (!password) {
    fieldErrors.password = 'Please create a password.';
  } else if (password.length < 8) {
    fieldErrors.password = 'Password must be at least 8 characters long.';
  }

  if (!confirmPassword) {
    fieldErrors.confirmPassword = 'Please confirm your password.';
  } else if (password !== confirmPassword) {
    fieldErrors.confirmPassword = 'Passwords do not match.';
  }

  return fieldErrors;
}

export function validateForgotPassword({ email }) {
  const fieldErrors = {};
  const trimmedEmail = email.trim();

  if (!trimmedEmail) {
    fieldErrors.email = 'Please enter your email address.';
  } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
    fieldErrors.email = 'Please enter a valid email address.';
  }

  return fieldErrors;
}

export function validateResetPassword({ password, confirmPassword }) {
  const fieldErrors = {};

  if (!password) {
    fieldErrors.password = 'Please enter a new password.';
  } else if (password.length < 8) {
    fieldErrors.password = 'Password must be at least 8 characters long.';
  }

  if (!confirmPassword) {
    fieldErrors.confirmPassword = 'Please confirm your new password.';
  } else if (password !== confirmPassword) {
    fieldErrors.confirmPassword = 'Passwords do not match.';
  }

  return fieldErrors;
}
