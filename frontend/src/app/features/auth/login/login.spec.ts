import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Login } from './login';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '../service/auth-service';
import { UserService } from '../../../core/services/user-service/user.service';
import { ToastService } from '../../../core/services/toast-service/toast.service';

describe('Login', () => {
  let component: Login;
  let fixture: ComponentFixture<Login>;
  let authService: { loginRequest: ReturnType<typeof vi.fn> };
  let userService: { SetCurrentUser: ReturnType<typeof vi.fn>; setlocalStorage: ReturnType<typeof vi.fn> };
  let router: Router;
  let toast: { show: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    authService = { loginRequest: vi.fn() };
    userService = { SetCurrentUser: vi.fn(), setlocalStorage: vi.fn() };
    toast = { show: vi.fn() };
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authService },
        { provide: UserService, useValue: userService },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('toggles password visibility', () => {
    expect(component.showPassword()).toBe(false);
    component.togglePassword();
    expect(component.showPassword()).toBe(true);
  });

  it('does not submit invalid credentials', () => {
    component.onSubmit();

    expect(authService.loginRequest).not.toHaveBeenCalled();
  });

  it('logs in and stores the returned user', () => {
    authService.loginRequest.mockReturnValue(of({ token: 'token-1' }));
    component.loginForm.setValue({ email: 'seller@example.com', password: 'password' });

    component.onSubmit();

    expect(userService.SetCurrentUser).toHaveBeenCalledWith({ token: 'token-1' });
    expect(userService.setlocalStorage).toHaveBeenCalledWith('token', 'token-1');
    expect(router.navigate).toHaveBeenCalledWith(['/']);
  });

  it('shows backend credentials error', () => {
    authService.loginRequest.mockReturnValue(throwError(() => ({ status: 400, error: {} })));
    component.loginForm.setValue({ email: 'seller@example.com', password: 'password' });

    component.onSubmit();

    expect(component.backendError()).toBe('The identifications are incorrect.');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent)
      .toContain('The identifications are incorrect.');
  });

  it('renders required validation messages', () => {
    component.onSubmit();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#email').classList.contains('border-red-500')).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Email is required.');
    expect(fixture.nativeElement.textContent).toContain('Password is required.');
  });

  it('toggles the password input type', () => {
    expect(fixture.nativeElement.querySelector('#password').type).toBe('password');

    component.togglePassword();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#password').type).toBe('text');
  });

  it('shows a toast for unexpected login failures', () => {
    authService.loginRequest.mockReturnValue(
      throwError(() => ({ status: 500, error: { message: 'server down' } })),
    );
    component.loginForm.setValue({ email: 'seller@example.com', password: 'password' });

    component.onSubmit();

    expect(userService.SetCurrentUser).toHaveBeenCalledWith(null);
    expect(toast.show).toHaveBeenCalledWith('server down', 'error', 3500);
  });

  it('submits through the rendered form', () => {
    authService.loginRequest.mockReturnValue(of({ token: 'token-1' }));
    component.loginForm.setValue({ email: 'seller@example.com', password: 'password' });
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('form') as HTMLFormElement)
      .dispatchEvent(new Event('submit'));

    expect(authService.loginRequest).toHaveBeenCalledWith({
      email: 'seller@example.com',
      password: 'password',
    });
  });
});
