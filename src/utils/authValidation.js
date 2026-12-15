export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const INDIAN_MOBILE_REGEX = /^[6-9][0-9]{9}$/;
export const PIN_CODE_REGEX = /^[0-9]{6}$/;
export const FULL_NAME_ALLOWED_REGEX = /^[A-Za-z\s.'-]+$/;

export function cleanFullName(value = '') {
  return String(value).trim().replace(/\s+/g, ' ');
}

export function cleanEmail(value = '') {
  return String(value).trim().toLowerCase();
}

export function validateFullName(value = '') {
  const cleaned = cleanFullName(value);
  if (!cleaned) return 'Full name is required.';
  if (cleaned.length < 3) return 'Full name must be at least 3 characters.';
  if (cleaned.length > 60) return 'Full name cannot exceed 60 characters.';
  if (/\d/.test(cleaned)) return 'Full name cannot contain numbers.';
  if (!FULL_NAME_ALLOWED_REGEX.test(cleaned)) {
    return "Full name may only contain letters, spaces, '.', '-', and apostrophes.";
  }
  return '';
}

export function validatePhoneNumber(value = '') {
  const trimmed = String(value).trim();
  if (!trimmed) return 'Phone number is required.';
  if (!/^\d+$/.test(trimmed) || !INDIAN_MOBILE_REGEX.test(trimmed)) {
    return 'Please enter a valid 10-digit Indian mobile number.';
  }
  return '';
}

export function validateEmailAddress(value = '') {
  const cleaned = cleanEmail(value);
  if (!cleaned) return 'Email address is required.';
  if (/\s/.test(String(value).trim()) || !EMAIL_REGEX.test(cleaned)) {
    return 'Please enter a valid email address.';
  }
  return '';
}

export function getPasswordAnalysis(password = '') {
  const raw = String(password);
  const checks = {
    length: raw.length >= 8,
    upper: /[A-Z]/.test(raw),
    lower: /[a-z]/.test(raw),
    number: /[0-9]/.test(raw),
    special: /[^A-Za-z0-9\s]/.test(raw),
  };
  const score = Object.values(checks).filter(Boolean).length;
  const labels = ['Very Weak', 'Very Weak', 'Weak', 'Fair', 'Good', 'Strong'];
  return {
    checks,
    score,
    label: labels[score] || 'Very Weak',
    isValid: score === 5,
  };
}

export function validatePassword(password = '') {
  if (!password) return 'Password is required.';
  const { checks } = getPasswordAnalysis(password);
  if (!checks.length) return 'Password must be at least 8 characters long.';
  if (!checks.upper) return 'Password must include at least one uppercase letter.';
  if (!checks.lower) return 'Password must include at least one lowercase letter.';
  if (!checks.number) return 'Password must include at least one number.';
  if (!checks.special) return 'Password must include at least one special character.';
  return '';
}

export function validateConfirmPassword(password = '', confirmPassword = '') {
  if (!confirmPassword) return 'Please confirm your password.';
  if (password !== confirmPassword) return 'Password and Confirm Password do not match.';
  return '';
}

export function validateHouseNumber(value = '') {
  const cleaned = String(value).trim();
  if (!cleaned) return 'House/Flat Number is required.';
  return '';
}

export function validateStreetArea(value = '') {
  const cleaned = String(value).trim();
  if (!cleaned) return 'Street/Area is required.';
  return '';
}

export function validateCity(value = '') {
  const cleaned = String(value).trim();
  if (!cleaned) return 'City is required.';
  if (/\d/.test(cleaned)) return 'City name cannot contain numbers.';
  return '';
}

export function validatePinCode(value = '') {
  const trimmed = String(value).trim();
  if (!trimmed) return 'PIN Code is required.';
  if (!PIN_CODE_REGEX.test(trimmed)) {
    return 'PIN Code must contain exactly 6 numeric digits.';
  }
  return '';
}

export function validateMilkQuantity(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return 'Daily milk quantity is required.';
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) {
    return 'Daily milk quantity must be greater than 0 litres.';
  }
  return '';
}

export function validateCustomerSignupForm(form = {}) {
  const errors = {};

  const fullNameErr = validateFullName(form.fullName);
  if (fullNameErr) errors.fullName = fullNameErr;

  const phoneErr = validatePhoneNumber(form.phone);
  if (phoneErr) errors.phone = phoneErr;

  const emailErr = validateEmailAddress(form.email);
  if (emailErr) errors.email = emailErr;

  const passwordErr = validatePassword(form.password);
  if (passwordErr) errors.password = passwordErr;

  const confirmErr = validateConfirmPassword(form.password, form.confirmPassword);
  if (confirmErr) errors.confirmPassword = confirmErr;

  const houseErr = validateHouseNumber(form.houseNumber);
  if (houseErr) errors.houseNumber = houseErr;

  const streetErr = validateStreetArea(form.streetArea);
  if (streetErr) errors.streetArea = streetErr;

  const cityErr = validateCity(form.city);
  if (cityErr) errors.city = cityErr;

  const pinErr = validatePinCode(form.pinCode);
  if (pinErr) errors.pinCode = pinErr;

  const qtyErr = validateMilkQuantity(form.dailyQuantity);
  if (qtyErr) errors.dailyQuantity = qtyErr;

  if (!form.acceptedTerms) {
    errors.acceptedTerms = 'You must accept the Terms and Conditions to sign up.';
  }

  const cleaned = {
    fullName: cleanFullName(form.fullName),
    phone: String(form.phone || '').trim(),
    email: cleanEmail(form.email),
    houseNumber: String(form.houseNumber || '').trim(),
    streetArea: String(form.streetArea || '').trim(),
    city: cleanFullName(form.city || ''),
    pinCode: String(form.pinCode || '').trim(),
    routeName: String(form.routeName || 'Gokulam North').trim() || 'Gokulam North',
    dailyQuantity: Number(form.dailyQuantity),
    acceptedTerms: Boolean(form.acceptedTerms),
    address: [
      String(form.houseNumber || '').trim(),
      String(form.streetArea || '').trim(),
      cleanFullName(form.city || ''),
    ]
      .filter(Boolean)
      .join(', ') + (String(form.pinCode || '').trim() ? ` - ${String(form.pinCode || '').trim()}` : ''),
  };

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    cleaned,
  };
}

export function validateStaffSignupForm(form = {}) {
  const errors = {};

  const fullNameErr = validateFullName(form.fullName);
  if (fullNameErr) errors.fullName = fullNameErr;

  const phoneErr = validatePhoneNumber(form.phone);
  if (phoneErr) errors.phone = phoneErr;

  const emailErr = validateEmailAddress(form.email);
  if (emailErr) errors.email = emailErr;

  const passwordErr = validatePassword(form.password);
  if (passwordErr) errors.password = passwordErr;

  const confirmErr = validateConfirmPassword(form.password, form.confirmPassword);
  if (confirmErr) errors.confirmPassword = confirmErr;

  const cleaned = {
    fullName: cleanFullName(form.fullName),
    phone: String(form.phone || '').trim(),
    email: cleanEmail(form.email),
    routeName: String(form.routeName || 'Gokulam North').trim() || 'Gokulam North',
  };

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    cleaned,
  };
}

export function validateLoginForm({ email = '', password = '' }) {
  const errors = {};
  const emailErr = validateEmailAddress(email);
  if (emailErr) errors.email = emailErr;
  if (!String(password)) errors.password = 'Password is required.';

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    cleanedEmail: cleanEmail(email),
  };
}
