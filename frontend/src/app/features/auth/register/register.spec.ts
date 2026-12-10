import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Register } from './register';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '../service/auth-service';
import { UserService } from '../../../core/services/user-service/user.service';
import { ToastService } from '../../../core/services/toast-service/toast.service';

describe('Register', () => {
  let component: Register;
  let fixture: ComponentFixture<Register>;
  let authService: { registerRequest: ReturnType<typeof vi.fn> };
  let userService: { SetCurrentUser: ReturnType<typeof vi.fn>; setlocalStorage: ReturnType<typeof vi.fn> };
  let router: Router;
  let toast: { show: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    authService = { registerRequest: vi.fn() };
    userService = { SetCurrentUser: vi.fn(), setlocalStorage: vi.fn() };
    toast = { show: vi.fn() };
    await TestBed.configureTestingModule({
      imports: [Register],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authService },
        { provide: UserService, useValue: userService },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Register);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('toggles password and selects role', () => {
    component.togglePassword();
    component.selectRole('CLIENT');

    expect(component.showPassword()).toBe(true);
    expect(component.selectedRole()).toBe('CLIENT');
    expect(component.registerForm.get('role')?.value).toBe('CLIENT');
  });

  it('does not submit invalid registration', () => {
    component.onSubmit();

    expect(authService.registerRequest).not.toHaveBeenCalled();
  });

  it('registers and stores the returned user', () => {
    authService.registerRequest.mockReturnValue(of({ token: 'token-2' }));
    component.registerForm.setValue({
      name: 'Seller One', email: 'seller@example.com', role: 'SELLER', password: 'password123',
    });

    component.onSubmit();

    expect(userService.SetCurrentUser).toHaveBeenCalledWith({ token: 'token-2' });
    expect(userService.setlocalStorage).toHaveBeenCalledWith('token', 'token-2');
    expect(router.navigate).toHaveBeenCalledWith(['/']);
  });

  it('shows duplicate-email backend error', () => {
    authService.registerRequest.mockReturnValue(throwError(() => ({
      status: 409,
      error: { detail: 'Email already exists' },
    })));
    component.registerForm.setValue({
      name: 'Seller One', email: 'seller@example.com', role: 'SELLER', password: 'password123',
    });

    component.onSubmit();

    expect(component.backendError()).toBe('Email already exists');
  });

  it('maps backend field errors onto matching form controls', () => {
    authService.registerRequest.mockReturnValue(throwError(() => ({
      status: 400,
      error: { name: 'Name is already used', email: 'Email is invalid', unknown: 'ignored' },
    })));
    component.registerForm.setValue({
      name: 'Seller One', email: 'seller@example.com', role: 'SELLER', password: 'password123',
    });

    component.onSubmit();

    expect(component.registerForm.get('name')?.errors).toEqual({
      serverError: 'Name is already used',
    });
    expect(component.registerForm.get('email')?.errors).toEqual({
      serverError: 'Email is invalid',
    });
    expect(component.registerForm.get('name')?.touched).toBe(true);
  });

  it('shows a generic message for unexpected registration failures', () => {
    authService.registerRequest.mockReturnValue(throwError(() => ({ status: 500 })));
    component.backendError.set('old error');
    component.registerForm.setValue({
      name: 'Seller One', email: 'seller@example.com', role: 'SELLER', password: 'password123',
    });

    component.onSubmit();

    expect(component.backendError()).toBeNull();
    expect(toast.show).toHaveBeenCalledWith('Something went wrong', 'error', 3500);
  });

  it('renders required and length validation messages', () => {
    component.registerForm.setValue({ name: 'A', email: 'bad', role: 'SELLER', password: '123' });
    component.onSubmit();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Full name must be at least 2 characters long.');
    expect(fixture.nativeElement.textContent).toContain('Please enter a valid email address.');
    expect(fixture.nativeElement.textContent).toContain('Password must be at least 6 characters long.');
  });

  it('renders server-side field errors', () => {
    authService.registerRequest.mockReturnValue(throwError(() => ({
      status: 400,
      error: { name: 'Name is already used', email: 'Email is invalid', password: 'Password is weak' },
    })));
    component.registerForm.setValue({
      name: 'Seller One', email: 'seller@example.com', role: 'SELLER', password: 'password123',
    });

    component.onSubmit();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Name is already used');
    expect(fixture.nativeElement.textContent).toContain('Email is invalid');
    expect(fixture.nativeElement.textContent).toContain('Password is weak');
  });

  it('renders the duplicate-email backend error', () => {
    authService.registerRequest.mockReturnValue(throwError(() => ({
      status: 409,
      error: { detail: 'Email already exists' },
    })));
    component.registerForm.setValue({
      name: 'Seller One', email: 'seller@example.com', role: 'SELLER', password: 'password123',
    });

    component.onSubmit();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Email already exists');
  });

  it('toggles the password input and selects roles from the rendered buttons', () => {
    expect(fixture.nativeElement.querySelector('#password').type).toBe('password');

    (fixture.nativeElement.querySelector('[aria-label="Show password"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#password').type).toBe('text');
    expect(fixture.nativeElement.querySelector('[aria-label="Hide password"]')).not.toBeNull();

    const buttons = fixture.nativeElement.querySelectorAll('button[type="button"]');
    (buttons[1] as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(component.selectedRole()).toBe('CLIENT');
    expect((buttons[1] as HTMLButtonElement).classList.contains('bg-orange-500')).toBe(true);
    expect((buttons[0] as HTMLButtonElement).classList.contains('bg-white')).toBe(true);
  });

  it('submits through the rendered form', () => {
    authService.registerRequest.mockReturnValue(of({ token: 'token-2' }));
    component.registerForm.setValue({
      name: 'Seller One', email: 'seller@example.com', role: 'SELLER', password: 'password123',
    });
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('form') as HTMLFormElement)
      .dispatchEvent(new Event('submit'));

    expect(authService.registerRequest).toHaveBeenCalledWith({
      name: 'Seller One',
      email: 'seller@example.com',
      role: 'SELLER',
      password: 'password123',
    });
  });
});
