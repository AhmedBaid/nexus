import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, CanActivateFn, Router, RouterStateSnapshot } from '@angular/router';
import { vi } from 'vitest';
import { ToastService } from '../../services/toast-service/toast.service';
import { UserService } from '../../services/user-service/user.service';
import { authGuard } from './auth-guard';

describe('authGuard', () => {
  const executeGuard: CanActivateFn = (...parameters) =>
    TestBed.runInInjectionContext(() => authGuard(...parameters));

  let currentUser: ReturnType<typeof signal<any>>;
  let getlocalStorage: ReturnType<typeof vi.fn>;
  let router: { navigateByUrl: ReturnType<typeof vi.fn> };
  let toast: { show: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    currentUser = signal<any>({ id: 'user-1' });
    getlocalStorage = vi.fn().mockReturnValue('token');
    router = { navigateByUrl: vi.fn() };
    toast = { show: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        { provide: UserService, useValue: { currentUser, getlocalStorage } },
        { provide: Router, useValue: router },
        { provide: ToastService, useValue: toast },
      ],
    });
  });

  it('allows authenticated users', () => {
    expect(execute()).toBe(true);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('redirects when the token is empty', () => {
    getlocalStorage.mockReturnValue('');

    expect(execute()).toBe(false);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/auth/login');
    expect(toast.show).toHaveBeenCalledWith(
      'Login required to access this feature.', 'info', 3500,
    );
  });

  it('redirects when the user profile is unavailable', () => {
    currentUser.set(null);

    expect(execute()).toBe(false);
  });

  function execute() {
    return executeGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot);
  }
});
