import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, CanActivateFn, Router, RouterStateSnapshot } from '@angular/router';
import { signal } from '@angular/core';
import { vi } from 'vitest';
import { sellerGuard } from './seller-guard';
import { UserService } from '../../services/user-service/user.service';
import { ToastService } from '../../services/toast-service/toast.service';

describe('sellerGuard', () => {
  const executeGuard: CanActivateFn = (...guardParameters) =>
    TestBed.runInInjectionContext(() => sellerGuard(...guardParameters));

  let currentUser: ReturnType<typeof signal>;
  let router: { navigateByUrl: ReturnType<typeof vi.fn> };
  let toast: { show: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    currentUser = signal<any>(null);
    router = { navigateByUrl: vi.fn() };
    toast = { show: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        { provide: UserService, useValue: { currentUser } },
        { provide: Router, useValue: router },
        { provide: ToastService, useValue: toast },
      ],
    });
  });

  it('allows sellers', () => {
    currentUser.set({ role: 'SELLER' });

    expect(executeGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)).toBe(true);
  });

  it('denies unauthenticated users and redirects', () => {
    const result = executeGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot);

    expect(result).toBe(false);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/');
    expect(toast.show).toHaveBeenCalledWith('Access denied', 'info', 3500);
  });

  it('denies non-sellers', () => {
    currentUser.set({ role: 'CLIENT' });

    expect(executeGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)).toBe(false);
  });
});
