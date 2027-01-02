import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

const auth = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock('../src/components/FirebaseAuthContext', () => ({
  useFirebaseAuth: () => auth.value,
  evaluatePasswordStrength: () => ({ score: 0, label: '' }),
}));

import { AuthFormPanel } from '../src/components/AuthFormPanel';

const render = (mode: 'signin' | 'signup', state = {}) => {
  auth.value = { authBusy: false, authError: null, authInfoMessage: null, activeAuthProvider: null, ...state };
  return renderToStaticMarkup(<AuthFormPanel initialMode={mode} idPrefix="t" />);
};

describe('sign-in form', () => {
  it('offers Google and email only', () => {
    for (const mode of ['signin', 'signup'] as const) {
      const html = render(mode);
      expect(html).toContain('Continue with Google');
      expect(html).toContain('id="t-email"');
      expect(html).toContain('id="t-password"');
      expect(html).not.toMatch(/apple|phone|otp|sms/i);
    }
  });

  it('asks for a name only when creating an account, and offers a reset only when signing in', () => {
    expect(render('signup')).toContain('id="t-name"');
    expect(render('signup')).not.toContain('Forgot password?');
    expect(render('signin')).not.toContain('id="t-name"');
    expect(render('signin')).toContain('Forgot password?');
  });

  it('shows visitors the error without Firebase setup steps', () => {
    const html = render('signin', { authError: 'Wrong email or password.' });
    expect(html).toContain('role="alert"');
    expect(html).toContain('Wrong email or password.');
    expect(html).not.toMatch(/firebase/i);
  });
});
