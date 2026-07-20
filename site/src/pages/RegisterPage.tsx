import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

interface FieldErrors {
  email?: string;
  password?: string;
  name?: string;
  gender?: string;
  birth_date?: string;
}

function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [gender, setGender] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [apiError, setApiError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);

  function validate(): boolean {
    const errors: FieldErrors = {};

    if (!name.trim()) {
      errors.name = 'Name is required';
    }
    if (!email.trim()) {
      errors.email = 'Email is required';
    } else if (!validateEmail(email.trim())) {
      errors.email = 'Invalid email format';
    }
    if (!password) {
      errors.password = 'Password is required';
    } else if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters';
    }
    if (!gender) {
      errors.gender = 'Please select a gender';
    }
    if (!birthDate) {
      errors.birth_date = 'Birth date is required';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setApiError('');

    if (!validate()) return;

    setSubmitting(true);
    try {
      await register({
        email: email.trim(),
        password,
        name: name.trim(),
        gender,
        birth_date: birthDate,
      });
      navigate('/discover', { replace: true });
    } catch (err: any) {
      setApiError(err.message || 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-bg-light p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-lg">
        {/* Brand */}
        <div className="mb-6 text-center">
          <h1 className="text-5xl font-script font-bold text-fb-blue">Streak</h1>
          <p className="mt-1 text-sm text-text-medium">Create your account</p>
        </div>

        {apiError && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">
            {apiError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-text-dark">
              Name
            </label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 text-text-dark placeholder-gray-400 focus:border-fb-blue focus:outline-none focus:ring-1 focus:ring-fb-blue"
              placeholder="Your name"
              autoComplete="name"
            />
            {fieldErrors.name && (
              <p className="mt-1 text-sm text-danger">{fieldErrors.name}</p>
            )}
          </div>

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-text-dark">
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 text-text-dark placeholder-gray-400 focus:border-fb-blue focus:outline-none focus:ring-1 focus:ring-fb-blue"
              placeholder="you@example.com"
              autoComplete="email"
              inputMode="email"
            />
            {fieldErrors.email && (
              <p className="mt-1 text-sm text-danger">{fieldErrors.email}</p>
            )}
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-text-dark">
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 text-text-dark placeholder-gray-400 focus:border-fb-blue focus:outline-none focus:ring-1 focus:ring-fb-blue"
              placeholder="At least 8 characters"
              autoComplete="new-password"
            />
            {fieldErrors.password && (
              <p className="mt-1 text-sm text-danger">{fieldErrors.password}</p>
            )}
          </div>

          <div>
            <label htmlFor="gender" className="block text-sm font-medium text-text-dark">
              Gender
            </label>
            <select
              id="gender"
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 text-text-dark focus:border-fb-blue focus:outline-none focus:ring-1 focus:ring-fb-blue"
            >
              <option value="">Select...</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="non-binary">Non-binary</option>
              <option value="other">Other</option>
            </select>
            {fieldErrors.gender && (
              <p className="mt-1 text-sm text-danger">{fieldErrors.gender}</p>
            )}
          </div>

          <div>
            <label htmlFor="birth_date" className="block text-sm font-medium text-text-dark">
              Birth Date
            </label>
            <input
              id="birth_date"
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 text-text-dark focus:border-fb-blue focus:outline-none focus:ring-1 focus:ring-fb-blue"
            />
            {fieldErrors.birth_date && (
              <p className="mt-1 text-sm text-danger">{fieldErrors.birth_date}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-full bg-fb-blue py-3 font-semibold text-white shadow-md transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {submitting ? 'Creating account...' : 'Sign Up'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-text-medium">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-fb-blue hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
