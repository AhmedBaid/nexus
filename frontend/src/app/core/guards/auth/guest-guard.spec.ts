import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, CanActivateFn, Router, RouterStateSnapshot } from '@angular/router';
import { vi } from 'vitest';
import { UserService } from '../../services/user-service/user.service';
import { guestGuard } from './guest-guard';

describe('guestGuard', () => {
  const executeGuard: CanActivateFn = (...parameters) =>
    TestBed.runInInjectionContext(() => guestGuard(...parameters));

  let currentUser: ReturnType<typeof signal<any>>;
  let getlocalStorage: ReturnType<typeof vi.fn>;
  let router: { navigateByUrl: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    currentUser = signal<any>(null);
    getlocalStorage = vi.fn().mockReturnValue('');
    router = { navigateByUrl: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        { provide: UserService, useValue: { currentUser, getlocalStorage } },
        { provide: Router, useValue: router },
      ],
    });
  });

  it('allows signed-out visitors', () => {
    expect(execute()).toBe(true);
  });

  it('also allows a visitor whose saved token has no loaded user', () => {
    getlocalStorage.mockReturnValue('token');

    expect(execute()).toBe(true);
  });

  it('redirects authenticated users home', () => {
    getlocalStorage.mockReturnValue('token');
    currentUser.set({ id: 'user-1' });

    expect(execute()).toBe(false);
    expect(router.navigateByUrl).toHaveBeenCalledWith('');
  });

  function execute() {
    return executeGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot);
  }
});
