import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getPasswordAnalysis,
  validateCity,
  validateConfirmPassword,
  validateCustomerSignupForm,
  validateEmailAddress,
  validateFullName,
  validateHouseNumber,
  validateLoginForm,
  validateMilkQuantity,
  validatePassword,
  validatePhoneNumber,
  validatePinCode,
  validateStaffSignupForm,
  validateStreetArea,
} from '../src/utils/authValidation.js';

function makeValidForm(overrides = {}) {
  return {
    fullName: '  Rajesh   Sharma ',
    phone: '9845099999',
    email: '  Rajesh.Test@Example.com ',
    houseNumber: '#42, Flat 2A',
    streetArea: '3rd Cross, Gokulam Stage 2',
    city: 'Mysuru',
    pinCode: '570002',
    routeName: 'Gokulam North',
    dailyQuantity: '1.5',
    password: 'Dairy@2026User',
    confirmPassword: 'Dairy@2026User',
    acceptedTerms: true,
    ...overrides,
  };
}

test('Valid customer signup form passes and cleans fields', () => {
  const res = validateCustomerSignupForm(makeValidForm());
  assert.equal(res.isValid, true);
  assert.deepEqual(res.errors, {});
  assert.equal(res.cleaned.fullName, 'Rajesh Sharma');
  assert.equal(res.cleaned.email, 'rajesh.test@example.com');
  assert.equal(res.cleaned.phone, '9845099999');
  assert.equal(res.cleaned.pinCode, '570002');
  assert.equal(res.cleaned.dailyQuantity, 1.5);
  assert.equal(res.cleaned.address, '#42, Flat 2A, 3rd Cross, Gokulam Stage 2, Mysuru - 570002');
});

test('Phone validation rejects invalid Indian mobile numbers', () => {
  assert.equal(validatePhoneNumber(''), 'Phone number is required.');
  for (const bad of ['5845012345', '1234567890', '984501234', '98450123456', '98450abc45', '+919845012345']) {
    assert.equal(validatePhoneNumber(bad), 'Please enter a valid 10-digit Indian mobile number.');
  }
  for (const good of ['6845012345', '7845012345', '8845012345', '9845012345']) {
    assert.equal(validatePhoneNumber(good), '');
  }
});

test('Email validation enforces required valid format', () => {
  assert.equal(validateEmailAddress(''), 'Email address is required.');
  assert.equal(validateEmailAddress('bad-email'), 'Please enter a valid email address.');
  assert.equal(validateEmailAddress('user name@example.com'), 'Please enter a valid email address.');
  assert.equal(validateEmailAddress('  Customer@Dairy.in  '), '');
});

test('Password validation enforces 8+ chars, upper, lower, number, and special char', () => {
  assert.ok(validatePassword('Ab1!567').includes('8 characters'));
  assert.ok(validatePassword('lowercase1!').includes('uppercase'));
  assert.ok(validatePassword('UPPERCASE1!').includes('lowercase'));
  assert.ok(validatePassword('NoNumbers!!').includes('number'));
  assert.ok(validatePassword('NoSpecial123').includes('special character'));
  assert.equal(validatePassword('Strong@2026'), '');

  const analysis = getPasswordAnalysis('Strong@2026');
  assert.equal(analysis.isValid, true);
  assert.equal(analysis.score, 5);
  assert.equal(analysis.label, 'Strong');

  assert.equal(validateConfirmPassword('Strong@2026', 'Mismatch@2026'), 'Password and Confirm Password do not match.');
  assert.equal(validateConfirmPassword('Strong@2026', 'Strong@2026'), '');
});

test('Full name validation rejects numbers and invalid lengths', () => {
  assert.equal(validateFullName(''), 'Full name is required.');
  assert.equal(validateFullName('Al'), 'Full name must be at least 3 characters.');
  assert.equal(validateFullName('A'.repeat(61)), 'Full name cannot exceed 60 characters.');
  assert.equal(validateFullName('Sharma 2'), 'Full name cannot contain numbers.');
  assert.equal(validateFullName("R. K. O'Connor-Bhat"), '');
});

test('Structured address and 6-digit PIN code validation', () => {
  assert.equal(validateHouseNumber(''), 'House/Flat Number is required.');
  assert.equal(validateStreetArea(''), 'Street/Area is required.');
  assert.equal(validateCity(''), 'City is required.');
  assert.equal(validateCity('Mysuru 1'), 'City name cannot contain numbers.');
  assert.equal(validatePinCode('57002'), 'PIN Code must contain exactly 6 numeric digits.');
  assert.equal(validatePinCode('5700A2'), 'PIN Code must contain exactly 6 numeric digits.');
  assert.equal(validatePinCode('570002'), '');
});

test('Milk quantity validation allows positive values and rejects <= 0 or non-numeric', () => {
  for (const ok of [0.5, 1, 1.5, 2]) {
    assert.equal(validateMilkQuantity(ok), '');
  }
  for (const bad of ['0', -1, 'abc', '']) {
    assert.notEqual(validateMilkQuantity(bad), '');
  }
});

test('Signup fails cleanly when terms are unchecked or fields are missing', () => {
  const noTerms = validateCustomerSignupForm(makeValidForm({ acceptedTerms: false }));
  assert.equal(noTerms.isValid, false);
  assert.equal(noTerms.errors.acceptedTerms, 'You must accept the Terms and Conditions to sign up.');

  const missing = validateCustomerSignupForm(makeValidForm({ phone: '123', pinCode: 'abc', password: 'weak' }));
  assert.equal(missing.isValid, false);
  assert.ok(missing.errors.phone);
  assert.ok(missing.errors.pinCode);
  assert.ok(missing.errors.password);
});

test('Login validation checks required email/password and format', () => {
  const bad = validateLoginForm({ email: 'notanemail', password: '' });
  assert.equal(bad.isValid, false);
  assert.ok(bad.errors.email);
  assert.ok(bad.errors.password);

  const good = validateLoginForm({ email: '  Admin@Dairy.com ', password: 'Password@1' });
  assert.equal(good.isValid, true);
  assert.equal(good.cleanedEmail, 'admin@dairy.com');
});

test('Delivery Staff signup validation passes valid input and rejects invalid fields', () => {
  const validStaff = validateStaffSignupForm({
    fullName: '  Karthik  Rao ',
    phone: '9900012345',
    email: ' Karthik.Staff@Example.com ',
    routeName: 'Vijayanagar',
    password: 'Staff@2026User',
    confirmPassword: 'Staff@2026User',
  });
  assert.equal(validStaff.isValid, true);
  assert.equal(validStaff.cleaned.fullName, 'Karthik Rao');
  assert.equal(validStaff.cleaned.email, 'karthik.staff@example.com');
  assert.equal(validStaff.cleaned.phone, '9900012345');

  const badStaff = validateStaffSignupForm({
    fullName: 'K1',
    phone: '12345',
    email: 'bad',
    password: 'weak',
    confirmPassword: 'other',
  });
  assert.equal(badStaff.isValid, false);
  assert.ok(badStaff.errors.fullName);
  assert.ok(badStaff.errors.phone);
  assert.ok(badStaff.errors.email);
  assert.ok(badStaff.errors.password);
  assert.ok(badStaff.errors.confirmPassword);
});
